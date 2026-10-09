import AppKit
import AuraCore
import Darwin
import Foundation
import ServiceManagement
import UserNotifications

final class NotificationService: NSObject, UNUserNotificationCenterDelegate {
    func prepare() {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
    }

    func show(title: String, body: String, tag: String, url: String, sound: Bool) {
        let content = UNMutableNotificationContent()
        content.title = clip(title, 80)
        content.body = clip(body, 180)
        content.userInfo = ["url": url]
        if sound { content.sound = .default }
        let request = UNNotificationRequest(
            identifier: tag.isEmpty ? UUID().uuidString : tag,
            content: content,
            trigger: nil
        )
        UNUserNotificationCenter.current().add(request)
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse
    ) async {
        let url = response.notification.request.content.userInfo["url"] as? String ?? ""
        await MainActor.run { AppModel.shared.openFromNotification(url) }
    }
}

enum LoginItemService {
    static func sync(_ enabled: Bool) {
        guard Bundle.main.bundleURL.pathExtension == "app" else { return }
        let service = SMAppService.mainApp
        do {
            if enabled, service.status != .enabled {
                try service.register()
            } else if !enabled, service.status == .enabled {
                try service.unregister()
            }
        } catch {
            Log.error("Автозапуск: \(error.localizedDescription)")
        }
    }
}

enum SingleInstance {
    private static var lock: Int32 = -1
    static let name = Notification.Name("space.auraoff.desktop.open")

    static func acquire() -> Bool {
        let url = SettingsStore.defaultDirectory().appendingPathComponent("instance.lock")
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        lock = open(url.path, O_CREAT | O_RDWR, 0o644)
        if lock < 0 { return true }
        return flock(lock, LOCK_EX | LOCK_NB) == 0
    }

    static func send(_ text: String) {
        DistributedNotificationCenter.default().post(name: name, object: text)
    }

    static func listen(_ handler: @escaping (String) -> Void) {
        DistributedNotificationCenter.default().addObserver(forName: name, object: nil, queue: .main) { note in
            handler(note.object as? String ?? "")
        }
    }
}

enum UpdateInstaller {
    struct Status {
        var state: String
        var version: String
        var notes: String
    }

    static func currentPlatform() -> String {
        #if arch(arm64)
        return "darwin-arm64"
        #else
        return "darwin-x64"
        #endif
    }

    static func check(_ settings: Settings) async throws -> Status {
        guard let url = URL(string: settings.updateManifestUrl) else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url)
        request.timeoutInterval = 20
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200 ..< 300).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        if let offer = UpdateCheck.offer(from: data, current: AppVersion.current, platform: currentPlatform()) {
            return Status(state: "available:\(offer.url)", version: offer.version, notes: offer.notes)
        }
        let version = (try? JSONDecoder().decode(UpdateManifest.self, from: data))?.version ?? AppVersion.current
        return Status(state: "current", version: version, notes: "")
    }

    static func downloadAndInstall(from remote: URL) async throws {
        let (file, _) = try await URLSession.shared.download(from: remote)
        let zip = FileManager.default.temporaryDirectory.appendingPathComponent("Aura-\(UUID().uuidString).zip")
        try? FileManager.default.removeItem(at: zip)
        try FileManager.default.moveItem(at: file, to: zip)
        let bundle = Bundle.main.bundleURL
        guard bundle.pathExtension == "app" else {
            NSWorkspace.shared.activateFileViewerSelecting([zip])
            throw UpdateError.notBundled
        }
        let staging = FileManager.default.temporaryDirectory.appendingPathComponent("AuraUpdate-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: staging, withIntermediateDirectories: true)
        let ditto = Process()
        ditto.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
        ditto.arguments = ["-x", "-k", zip.path, staging.path]
        try ditto.run()
        ditto.waitUntilExit()
        guard ditto.terminationStatus == 0, let app = findApp(in: staging) else { throw UpdateError.unpack }
        let script = staging.appendingPathComponent("swap.sh")
        let body = """
        #!/bin/bash
        while kill -0 \(ProcessInfo.processInfo.processIdentifier) 2>/dev/null; do sleep 0.2; done
        rm -rf \(shellQuote(bundle.path))
        ditto \(shellQuote(app.path)) \(shellQuote(bundle.path))
        open \(shellQuote(bundle.path))
        """
        try body.write(to: script, atomically: true, encoding: .utf8)
        let runner = Process()
        runner.executableURL = URL(fileURLWithPath: "/bin/bash")
        runner.arguments = [script.path]
        try runner.run()
        Task { @MainActor in NSApp.terminate(nil) }
    }

    private static func findApp(in directory: URL) -> URL? {
        let direct = directory.appendingPathComponent("Aura.app")
        if FileManager.default.fileExists(atPath: direct.path) { return direct }
        guard let items = try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil) else { return nil }
        return items.first { $0.pathExtension == "app" }
    }
}

enum UpdateError: LocalizedError {
    case notBundled
    case unpack

    var errorDescription: String? {
        switch self {
        case .notBundled: return "Эта копия запущена не из Aura.app. Архив оставлен в Загрузках, чтобы его можно было открыть вручную."
        case .unpack: return "Не удалось распаковать обновление."
        }
    }
}

private func shellQuote(_ path: String) -> String {
    "'" + path.replacingOccurrences(of: "'", with: "'\\''") + "'"
}
