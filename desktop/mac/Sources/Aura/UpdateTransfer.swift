import AppKit
import AuraCore
import Foundation
import MachO
import Security

extension UpdateInstaller {
    private static let maximumDownload: Int64 = 128 * 1024 * 1024
    private static let maximumExpanded: Int64 = 384 * 1024 * 1024

    static func officialArchive(_ offer: UpdateOffer, manifest: String) -> URL? {
        guard let catalog = URL(string: manifest), isOfficial(catalog),
              catalog.path == "/desktop/updates/current",
              let archive = URL(string: offer.url), isOfficial(archive),
              let version = Semver.parse(offer.version), let installed = Semver.parse(AppVersion.current),
              version > installed, offer.platform == currentPlatform() else { return nil }
        let architecture = offer.platform == "darwin-arm64" ? "arm64" : "x64"
        guard archive.path == "/desktop/updates/files/AURA-\(offer.version)-mac-\(architecture).zip" else { return nil }
        return archive
    }

    private static func isOfficial(_ url: URL) -> Bool {
        url.scheme?.lowercased() == "https" && url.host?.lowercased() == "auraoff.space" &&
            (url.port == nil || url.port == 443) && url.user == nil && url.password == nil
    }

    /// Returns the saved ZIP when the app is on a read-only volume or installed by another user.
    static func transfer(
        _ offer: UpdateOffer, from remote: URL, progress: @escaping @Sendable (UpdateProgress) -> Void
    ) async throws -> URL? {
        let files = FileManager.default
        let cache = files.temporaryDirectory.appendingPathComponent("AURA-download-\(UUID().uuidString)", isDirectory: true)
        try files.createDirectory(at: cache, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        defer { try? files.removeItem(at: cache) }

        let archive = cache.appendingPathComponent(remote.lastPathComponent)
        try await DownloadProgress.download(from: remote, to: archive, limit: maximumDownload, publish: progress)
        progress(UpdateProgress(.inspect))
        let contents = try inspect(archive)

        let target = Bundle.main.bundleURL.resolvingSymlinksInPath()
        let parent = target.deletingLastPathComponent()
        let canReplace = target.pathExtension == "app" && files.isWritableFile(atPath: parent.path)
            && !target.path.contains("/AppTranslocation/")
        let destination = canReplace ? parent : cache
        let stage = destination.appendingPathComponent(".aura-update-\(UUID().uuidString)", isDirectory: true)
        try files.createDirectory(at: stage, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        var scheduled = false
        defer { if !scheduled { try? files.removeItem(at: stage) } }
        try await extract(archive, to: stage, total: contents.bytes, progress: progress)
        let replacement = stage.appendingPathComponent(contents.bundle, isDirectory: true)
        try verify(replacement, version: offer.version)
        guard canReplace else {
            let downloads = try files.url(for: .downloadsDirectory, in: .userDomainMask,
                                          appropriateFor: nil, create: true)
            var saved = downloads.appendingPathComponent(remote.lastPathComponent)
            if files.fileExists(atPath: saved.path) {
                saved = downloads.appendingPathComponent("AURA-\(offer.version)-\(UUID().uuidString.prefix(8)).zip")
            }
            try files.copyItem(at: archive, to: saved)
            return saved
        }
        try scheduleSwap(replacement: replacement, target: target, stage: stage)
        scheduled = true
        return nil
    }

    private static func inspect(_ archive: URL) throws -> (bundle: String, bytes: Int64) {
        let summary = try zipInfo("-t", archive)
        guard let marker = summary.range(of: " bytes uncompressed"),
              let rawSize = summary[..<marker.lowerBound].split(separator: " ").last,
              let size = Int64(rawSize), (1...maximumExpanded).contains(size) else {
            throw TransferError.archive
        }
        let entries = try zipInfo("-1", archive).split(whereSeparator: \.isNewline)
        guard !entries.isEmpty, entries.count <= 2_000,
              let bundle = entries[0].split(separator: "/").first, bundle.lowercased() == "aura.app",
              entries.allSatisfy({ entry in
                  let parts = entry.split(separator: "/")
                  return !entry.hasPrefix("/") && !entry.contains("\\") && parts.first == bundle
                      && parts.allSatisfy { $0 != "." && $0 != ".." }
              }) else { throw TransferError.archive }

        // The app has no bundled symlinks. Reject archives with links or device files before extraction.
        let listing = try zipInfo("-l", archive).split(whereSeparator: \.isNewline)
        let permissions = listing.compactMap { line -> Character? in
            guard let word = line.split(separator: " ").first, word.count == 10,
                  word.dropFirst().allSatisfy({ "rwxstST-?".contains($0) }) else { return nil }
            return word.first
        }
        guard permissions.count == entries.count, permissions.allSatisfy({ $0 == "d" || $0 == "-" }) else {
            throw TransferError.archive
        }
        return (String(bundle), size)
    }

    private static func zipInfo(_ option: String, _ archive: URL) throws -> String {
        let process = Process()
        let output = Pipe()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/zipinfo")
        process.arguments = [option, archive.path]
        process.environment = ["LC_ALL": "C"]
        process.standardOutput = output
        process.standardError = FileHandle.nullDevice
        try process.run()
        let data = output.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        guard process.terminationStatus == 0, let text = String(data: data, encoding: .utf8) else {
            throw TransferError.archive
        }
        return text
    }

    private static func extract(
        _ archive: URL, to stage: URL, total: Int64, progress: @escaping @Sendable (UpdateProgress) -> Void
    ) async throws {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
        process.arguments = ["-x", "-k", archive.path, stage.path]
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        let started = ProcessInfo.processInfo.systemUptime
        progress(UpdateProgress(.install, total: total))
        try process.run()
        while process.isRunning {
            let copied = extractedBytes(in: stage)
            progress(UpdateProgress(.install, bytes: min(total - 1, copied), total: total,
                                    elapsed: ProcessInfo.processInfo.systemUptime - started))
            try? await Task.sleep(for: .milliseconds(200))
        }
        guard process.terminationStatus == 0 else { throw TransferError.archive }
        progress(UpdateProgress(.install, bytes: total, total: total))
    }

    private static func extractedBytes(in stage: URL) -> Int64 {
        guard let entries = FileManager.default.enumerator(at: stage, includingPropertiesForKeys: [.fileSizeKey, .isRegularFileKey]) else {
            return 0
        }
        var size: Int64 = 0
        for case let entry as URL in entries {
            if let values = try? entry.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey]), values.isRegularFile == true {
                size += Int64(values.fileSize ?? 0)
            }
        }
        return size
    }

    private static func verify(_ app: URL, version: String) throws {
        guard let candidate = Bundle(url: app),
              candidate.bundleIdentifier == Bundle.main.bundleIdentifier,
              candidate.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String == version,
              let binary = candidate.executableURL,
              FileManager.default.isExecutableFile(atPath: binary.path) else { throw TransferError.bundle }
        var code: SecStaticCode?
        guard SecStaticCodeCreateWithPath(app as CFURL, [], &code) == errSecSuccess, let code,
              SecStaticCodeCheckValidity(code, SecCSFlags(rawValue: kSecCSStrictValidate | kSecCSCheckAllArchitectures),
                                         nil) == errSecSuccess else { throw TransferError.bundle }
        var info: CFDictionary?
        guard SecCodeCopySigningInformation(code, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess,
              let dictionary = info as? [String: Any],
              dictionary[kSecCodeInfoIdentifier as String] as? String == candidate.bundleIdentifier else {
            throw TransferError.bundle
        }
        #if arch(arm64)
        let cpu = CPU_TYPE_ARM64
        #else
        let cpu = CPU_TYPE_X86_64
        #endif
        guard candidate.executableArchitectures?.contains(NSNumber(value: cpu)) == true else { throw TransferError.bundle }
    }

    private static func scheduleSwap(replacement: URL, target: URL, stage: URL) throws {
        let script = """
        set -eu
        backup="$4/previous.app"
        installed=0
        cleanup() {
          if [[ ! -e "$backup" || "$installed" == 1 ]]; then rm -rf "$4"; fi
        }
        trap cleanup EXIT
        count=0
        while kill -0 "$1" 2>/dev/null; do
          if (( count >= 600 )); then exit 1; fi
          sleep 0.2
          count=$((count + 1))
        done
        if ! mv "$3" "$backup"; then
          /usr/bin/open "$3" --args --show
          exit 1
        fi
        if ! mv "$2" "$3"; then
          mv "$backup" "$3" || trap - EXIT
          /usr/bin/open "$3" --args --show
          exit 1
        fi
        if /usr/bin/open "$3" --args --show; then
          installed=1
        else
          mv "$3" "$4/failed.app" && mv "$backup" "$3" || exit 1
          /usr/bin/open "$3" --args --show
        fi
        """
        let helper = Process()
        helper.executableURL = URL(fileURLWithPath: "/bin/bash")
        helper.arguments = ["-c", script, "aura-update", String(ProcessInfo.processInfo.processIdentifier),
                            replacement.path, target.path, stage.path]
        helper.standardOutput = FileHandle.nullDevice
        try helper.run()
    }
}

private final class DownloadProgress: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    private let destination: URL
    private let limit: Int64
    private let publish: @Sendable (UpdateProgress) -> Void
    private let completion: CheckedContinuation<Void, Error>
    private let started = ProcessInfo.processInfo.systemUptime
    // URLSession invokes this delegate on its serial delegate queue.
    private var result: Result<Void, Error>?

    private init(destination: URL, limit: Int64, publish: @escaping @Sendable (UpdateProgress) -> Void,
                 completion: CheckedContinuation<Void, Error>) {
        self.destination = destination
        self.limit = limit
        self.publish = publish
        self.completion = completion
    }

    static func download(from remote: URL, to destination: URL, limit: Int64,
                         publish: @escaping @Sendable (UpdateProgress) -> Void) async throws {
        try await withCheckedThrowingContinuation { completion in
            let delegate = DownloadProgress(destination: destination, limit: limit,
                                            publish: publish, completion: completion)
            let config = URLSessionConfiguration.ephemeral
            config.timeoutIntervalForRequest = 45
            config.timeoutIntervalForResource = 600
            let session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
            var request = URLRequest(url: remote, cachePolicy: .reloadIgnoringLocalCacheData)
            request.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
            session.downloadTask(with: request).resume()
            session.finishTasksAndInvalidate()
        }
    }

    func urlSession(
        _ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64
    ) {
        guard totalBytesWritten <= limit, totalBytesExpectedToWrite <= limit else {
            result = .failure(TransferError.download)
            downloadTask.cancel()
            return
        }
        publish(UpdateProgress(.download, bytes: totalBytesWritten, total: totalBytesExpectedToWrite,
                               elapsed: ProcessInfo.processInfo.systemUptime - started))
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        result = Result {
            guard let http = downloadTask.response as? HTTPURLResponse, http.statusCode == 200,
                  http.url == downloadTask.originalRequest?.url,
                  let length = try location.resourceValues(forKeys: [.fileSizeKey]).fileSize,
                  (1...limit).contains(Int64(length)) else { throw TransferError.download }
            try FileManager.default.moveItem(at: location, to: destination)
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        completion.resume(with: result ?? .failure(error ?? TransferError.download))
    }

    func urlSession(
        _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

private enum TransferError: LocalizedError {
    case download, archive, bundle

    var errorDescription: String? {
        switch self {
        case .download: "Сервер не вернул ZIP-архив обновления."
        case .archive: "Архив обновления повреждён или имеет неподдерживаемый формат."
        case .bundle: "В архиве нет подходящей сборки AURA для этого Mac."
        }
    }
}
