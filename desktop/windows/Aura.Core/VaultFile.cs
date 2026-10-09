using System.Security.Cryptography;

namespace Aura.Core;

public enum VaultErrorKind
{
    Truncated,
    WrongKey,
    BadMagic,
}

public sealed class VaultException : Exception
{
    public VaultErrorKind Kind { get; }
    public VaultException(VaultErrorKind kind) : base(kind.ToString()) => Kind = kind;
}

/// Файл AUR1: AES-GCM кусками. Формат совпадает с macOS-клиентом.
public static class VaultFile
{
    public const int ChunkSize = 64 * 1024;

    public static byte[] RandomKey()
    {
        var key = new byte[32];
        RandomNumberGenerator.Fill(key);
        return key;
    }

    public static byte[] Seal(byte[] plaintext, byte[] key, int chunkSize = ChunkSize)
    {
        using var output = new MemoryStream();
        WriteHeader(output, plaintext.Length, chunkSize);
        for (var offset = 0; offset < plaintext.Length; offset += chunkSize)
        {
            var length = Math.Min(chunkSize, plaintext.Length - offset);
            var chunk = plaintext.AsSpan(offset, length);
            WriteChunk(output, key, chunk);
        }
        return output.ToArray();
    }

    public static byte[] Open(byte[] sealedBytes, byte[] key)
    {
        if (sealedBytes.Length < 32 || sealedBytes[0] != (byte)'A' || sealedBytes[1] != (byte)'U' || sealedBytes[2] != (byte)'R' || sealedBytes[3] != (byte)'1')
            throw new VaultException(VaultErrorKind.BadMagic);
        var size = (int)ReadU64(sealedBytes, 8);
        var chunk = (int)ReadU32(sealedBytes, 16);
        if (chunk <= 0) throw new VaultException(VaultErrorKind.Truncated);
        using var plain = new MemoryStream(size);
        var offset = 32;
        var left = size;
        while (left > 0)
        {
            var length = Math.Min(chunk, left);
            if (offset + 28 + length > sealedBytes.Length) throw new VaultException(VaultErrorKind.Truncated);
            var opened = ReadChunk(sealedBytes.AsSpan(offset, 28 + length), key, length);
            plain.Write(opened);
            offset += 28 + length;
            left -= length;
        }
        return plain.ToArray();
    }

    public static void SealFile(string input, string output, byte[] key, int chunkSize = ChunkSize)
    {
        var size = new FileInfo(input).Length;
        using var reader = File.OpenRead(input);
        using var writer = File.Create(output);
        WriteHeader(writer, size, chunkSize);
        var buffer = new byte[chunkSize];
        var left = size;
        while (left > 0)
        {
            var length = (int)Math.Min(chunkSize, left);
            var read = reader.Read(buffer, 0, length);
            if (read != length) throw new VaultException(VaultErrorKind.Truncated);
            WriteChunk(writer, key, buffer.AsSpan(0, length));
            left -= length;
        }
    }

    public static void OpenFile(string input, string output, byte[] key)
    {
        using var reader = File.OpenRead(input);
        var head = new byte[32];
        if (reader.Read(head, 0, 32) != 32) throw new VaultException(VaultErrorKind.Truncated);
        if (head[0] != (byte)'A' || head[3] != (byte)'1') throw new VaultException(VaultErrorKind.BadMagic);
        var size = (long)ReadU64(head, 8);
        var chunk = (int)ReadU32(head, 16);
        using var writer = File.Create(output);
        var left = size;
        while (left > 0)
        {
            var length = (int)Math.Min(chunk, left);
            var packet = new byte[28 + length];
            if (reader.Read(packet, 0, packet.Length) != packet.Length) throw new VaultException(VaultErrorKind.Truncated);
            writer.Write(ReadChunk(packet, key, length));
            left -= length;
        }
    }

    private static void WriteHeader(Stream output, long size, int chunkSize)
    {
        var head = new byte[32];
        head[0] = (byte)'A';
        head[1] = (byte)'U';
        head[2] = (byte)'R';
        head[3] = (byte)'1';
        head[4] = 1;
        WriteU64(head, 8, (ulong)size);
        WriteU32(head, 16, (uint)chunkSize);
        output.Write(head);
    }

    private static void WriteChunk(Stream output, byte[] key, ReadOnlySpan<byte> plaintext)
    {
        var nonce = new byte[12];
        RandomNumberGenerator.Fill(nonce);
        var cipher = new byte[plaintext.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(key, 16);
        aes.Encrypt(nonce, plaintext, cipher, tag);
        output.Write(nonce);
        output.Write(tag);
        output.Write(cipher);
    }

    private static byte[] ReadChunk(ReadOnlySpan<byte> packet, byte[] key, int length)
    {
        var nonce = packet[..12];
        var tag = packet.Slice(12, 16);
        var cipher = packet.Slice(28, length);
        var plain = new byte[length];
        try
        {
            using var aes = new AesGcm(key, 16);
            aes.Decrypt(nonce, cipher, tag, plain);
        }
        catch (CryptographicException)
        {
            throw new VaultException(VaultErrorKind.WrongKey);
        }
        return plain;
    }

    private static void WriteU64(byte[] data, int offset, ulong value)
    {
        for (var i = 7; i >= 0; i--)
        {
            data[offset + i] = (byte)(value & 0xFF);
            value >>= 8;
        }
    }

    private static void WriteU32(byte[] data, int offset, uint value)
    {
        for (var i = 3; i >= 0; i--)
        {
            data[offset + i] = (byte)(value & 0xFF);
            value >>= 8;
        }
    }

    private static ulong ReadU64(byte[] data, int offset)
    {
        ulong value = 0;
        for (var i = 0; i < 8; i++) value = (value << 8) | data[offset + i];
        return value;
    }

    private static uint ReadU32(byte[] data, int offset)
    {
        uint value = 0;
        for (var i = 0; i < 4; i++) value = (value << 8) | data[offset + i];
        return value;
    }
}

public static class PasscodeSeal
{
    public const int Iterations = 120_000;

    public static byte[] Wrap(byte[] contentKey, string passcode, int iterations = Iterations)
    {
        var salt = VaultFile.RandomKey().AsSpan(0, 16).ToArray();
        var derived = Derive(passcode, salt, iterations);
        var body = VaultFile.Seal(contentKey, derived, 64);
        var wrapped = new byte[salt.Length + body.Length];
        salt.CopyTo(wrapped, 0);
        body.CopyTo(wrapped, salt.Length);
        return wrapped;
    }

    public static byte[] Unwrap(byte[] wrapped, string passcode, int iterations = Iterations)
    {
        if (wrapped.Length <= 16) throw new VaultException(VaultErrorKind.Truncated);
        var salt = wrapped.AsSpan(0, 16).ToArray();
        var derived = Derive(passcode, salt, iterations);
        var body = wrapped.AsSpan(16).ToArray();
        return VaultFile.Open(body, derived);
    }

    public static byte[] Derive(string passcode, byte[] salt, int iterations = Iterations) =>
        Rfc2898DeriveBytes.Pbkdf2(passcode, salt, iterations, HashAlgorithmName.SHA256, 32);
}
