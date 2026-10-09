import CryptoKit
import Foundation
import Security

public enum VaultError: Error, Equatable {
    case truncated
    case wrongKey
    case badMagic
}

/// Файл AUR1: AES-GCM кусками. Ключ 32 байта живёт в связке ключей или в обёртке код-пароля, не рядом с данными.
public enum VaultFile {
    public static let chunkSize = 64 * 1024
    private static let header = 32

    public static func seal(_ plaintext: Data, key: Data, chunkSize: Int = chunkSize) throws -> Data {
        let symmetric = SymmetricKey(data: key)
        var output = Data()
        appendHeader(plaintext.count, chunkSize: chunkSize, to: &output)
        var offset = 0
        while offset < plaintext.count {
            let end = min(offset + chunkSize, plaintext.count)
            let sealed = try AES.GCM.seal(plaintext.subdata(in: offset ..< end), using: symmetric)
            output.append(contentsOf: sealed.nonce)
            output.append(sealed.tag)
            output.append(sealed.ciphertext)
            offset = end
        }
        return output
    }

    public static func open(_ sealed: Data, key: Data) throws -> Data {
        let sealed = Data(sealed)
        guard sealed.count >= header, sealed.prefix(4) == Data("AUR1".utf8) else { throw VaultError.badMagic }
        let size = Int(readU64(sealed, 8))
        let chunk = Int(readU32(sealed, 16))
        guard chunk > 0, size >= 0 else { throw VaultError.truncated }
        let symmetric = SymmetricKey(data: key)
        var plain = Data()
        plain.reserveCapacity(size)
        var offset = header
        var remaining = size
        while remaining > 0 {
            let length = min(chunk, remaining)
            guard offset + 28 + length <= sealed.count else { throw VaultError.truncated }
            let nonceData = Data(sealed[offset ..< offset + 12])
            let tag = Data(sealed[offset + 12 ..< offset + 28])
            let ciphertext = Data(sealed[offset + 28 ..< offset + 28 + length])
            let nonce = try AES.GCM.Nonce(data: nonceData)
            let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
            do {
                plain.append(try AES.GCM.open(box, using: symmetric))
            } catch {
                throw VaultError.wrongKey
            }
            offset += 28 + length
            remaining -= length
        }
        return plain
    }

    public static func sealFile(from input: URL, to output: URL, key: Data, chunkSize: Int = chunkSize) throws {
        let size = (try FileManager.default.attributesOfItem(atPath: input.path)[.size] as? NSNumber)?.intValue ?? 0
        FileManager.default.createFile(atPath: output.path, contents: nil)
        let reader = try FileHandle(forReadingFrom: input)
        let writer = try FileHandle(forWritingTo: output)
        defer {
            try? reader.close()
            try? writer.close()
        }
        var head = Data()
        appendHeader(size, chunkSize: chunkSize, to: &head)
        try writer.write(contentsOf: head)
        let symmetric = SymmetricKey(data: key)
        var left = size
        while left > 0 {
            let length = min(chunkSize, left)
            let chunk = try reader.read(upToCount: length) ?? Data()
            guard chunk.count == length else { throw VaultError.truncated }
            let sealed = try AES.GCM.seal(chunk, using: symmetric)
            var piece = Data()
            piece.append(contentsOf: sealed.nonce)
            piece.append(sealed.tag)
            piece.append(sealed.ciphertext)
            try writer.write(contentsOf: piece)
            left -= length
        }
    }

    public static func openFile(from input: URL, to output: URL, key: Data) throws {
        let reader = try FileHandle(forReadingFrom: input)
        defer { try? reader.close() }
        let head = try reader.read(upToCount: header) ?? Data()
        guard head.count == header, head.prefix(4) == Data("AUR1".utf8) else { throw VaultError.badMagic }
        let size = Int(readU64(head, 8))
        let chunk = Int(readU32(head, 16))
        guard chunk > 0 else { throw VaultError.truncated }
        FileManager.default.createFile(atPath: output.path, contents: nil)
        let writer = try FileHandle(forWritingTo: output)
        defer { try? writer.close() }
        let symmetric = SymmetricKey(data: key)
        var left = size
        while left > 0 {
            let length = min(chunk, left)
            let prefix = try reader.read(upToCount: 28 + length) ?? Data()
            guard prefix.count == 28 + length else { throw VaultError.truncated }
            let nonce = try AES.GCM.Nonce(data: prefix.subdata(in: 0 ..< 12))
            let tag = prefix.subdata(in: 12 ..< 28)
            let ciphertext = prefix.subdata(in: 28 ..< 28 + length)
            let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
            let plain: Data
            do { plain = try AES.GCM.open(box, using: symmetric) } catch { throw VaultError.wrongKey }
            try writer.write(contentsOf: plain)
            left -= length
        }
    }

    public static func randomKey() -> Data {
        var key = Data(count: 32)
        _ = key.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, 32, $0.baseAddress!) }
        return key
    }

    private static func appendHeader(_ size: Int, chunkSize: Int, to data: inout Data) {
        data.append(contentsOf: "AUR1".utf8)
        data.append(1)
        data.append(0)
        data.append(contentsOf: [0, 0])
        var sizeBE = UInt64(size).bigEndian
        withUnsafeBytes(of: &sizeBE) { data.append(contentsOf: $0) }
        var chunkBE = UInt32(chunkSize).bigEndian
        withUnsafeBytes(of: &chunkBE) { data.append(contentsOf: $0) }
        data.append(Data(count: 12))
    }

    private static func readU64(_ data: Data, _ offset: Int) -> UInt64 {
        var value: UInt64 = 0
        for index in 0 ..< 8 { value = (value << 8) | UInt64(data[offset + index]) }
        return value
    }

    private static func readU32(_ data: Data, _ offset: Int) -> UInt32 {
        var value: UInt32 = 0
        for index in 0 ..< 4 { value = (value << 8) | UInt32(data[offset + index]) }
        return value
    }
}

public enum PasscodeSeal {
    public static let iterations = 120_000

    public static func wrap(contentKey: Data, passcode: String, iterations: Int = iterations) throws -> Data {
        let salt = VaultFile.randomKey().prefix(16)
        let derived = derive(passcode: passcode, salt: Data(salt), iterations: iterations)
        var wrapped = Data(salt)
        wrapped.append(try VaultFile.seal(contentKey, key: derived, chunkSize: 64))
        return wrapped
    }

    public static func unwrap(wrapped: Data, passcode: String, iterations: Int = iterations) throws -> Data {
        guard wrapped.count > 16 else { throw VaultError.truncated }
        let salt = wrapped.prefix(16)
        let derived = derive(passcode: passcode, salt: Data(salt), iterations: iterations)
        return try VaultFile.open(Data(wrapped.dropFirst(16)), key: derived)
    }

    /// PBKDF2-HMAC-SHA256, тот же алгоритм, что Rfc2898 на Windows.
    public static func derive(passcode: String, salt: Data, iterations: Int = iterations) -> Data {
        let password = Data(passcode.utf8)
        var blocks = Data()
        var index: UInt32 = 1
        while blocks.count < 32 {
            var message = Data(salt)
            message.append(UInt8((index >> 24) & 0xFF))
            message.append(UInt8((index >> 16) & 0xFF))
            message.append(UInt8((index >> 8) & 0xFF))
            message.append(UInt8(index & 0xFF))
            var u = hmacSHA256(key: password, message: message)
            var mixed = u
            if iterations > 1 {
                for _ in 1 ..< iterations {
                    u = hmacSHA256(key: password, message: u)
                    mixed = xor(mixed, u)
                }
            }
            blocks.append(mixed)
            index += 1
        }
        return Data(blocks.prefix(32))
    }

    private static func xor(_ left: Data, _ right: Data) -> Data {
        var out = Data(count: left.count)
        for index in 0 ..< left.count {
            out[index] = left[index] ^ right[index]
        }
        return out
    }

    private static func hmacSHA256(key: Data, message: Data) -> Data {
        let block = 64
        var normalized = key
        if normalized.count > block {
            normalized = Data(SHA256.hash(data: normalized))
        }
        if normalized.count < block {
            normalized.append(Data(count: block - normalized.count))
        }
        var ipad = Data(count: block)
        var opad = Data(count: block)
        for index in 0 ..< block {
            ipad[index] = normalized[index] ^ 0x36
            opad[index] = normalized[index] ^ 0x5C
        }
        var inner = ipad
        inner.append(message)
        let innerHash = Data(SHA256.hash(data: inner))
        var outer = opad
        outer.append(innerHash)
        return Data(SHA256.hash(data: outer))
    }
}
