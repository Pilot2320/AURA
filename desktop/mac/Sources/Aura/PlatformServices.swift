import AppKit
import AuraCore
import Darwin
import Foundation
import ServiceManagement
import UserNotifications

final class NotificationService: NSObject, UNUserNotificationCenterDelegate {
    private var center: UNUserNotificationCenter? {
        Bundle.main.bundleURL.pathExtension == "app" ? .current() : nil
    }

    func prepare() { center?.delegate = self }

    func requestAuthorization() {
        guard let center else { return }
        Task { @MainActor in
            let settings = await center.notificationSettings()
            if settings.authorizationStatus == .denied {
                if let url = URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension") {
                    NSWorkspace.shared.open(url)
                }
            } else {
                _ = try? await center.requestAuthorization(options: [.alert, .sound, .badge])
            }
        }
    }

    func clear() {
        center?.removeAllPendingNotificationRequests()
        center?.removeAllDeliveredNotifications()
    }

    func show(title: String, body: String, tag: String, url: String, sound: Bool) {
        let safeTitle = clip(title, 80)
        let safeBody = clip(body, 180)
        Task { @MainActor in
            guard AppModel.shared.unlocked, !AppModel.shared.settings.doNotDisturb else { return }
            if let center, await center.notificationSettings().authorizationStatus == .authorized {
                guard AppModel.shared.unlocked, !AppModel.shared.settings.doNotDisturb else { return }
                let content = UNMutableNotificationContent()
                content.title = safeTitle
                content.body = safeBody
                content.threadIdentifier = tag
                content.userInfo = ["path": url]
                if sound { content.sound = .default }
                let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
                if (try? await center.add(request)) != nil { return }
            }
            guard AppModel.shared.unlocked, !AppModel.shared.settings.doNotDisturb else { return }
            ToastCenter.shared.present(title: safeTitle, body: safeBody, url: url, sound: sound)
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
    ) async {
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier else { return }
        let path = response.notification.request.content.userInfo["path"] as? String ?? ""
        await MainActor.run { AppModel.shared.openFromNotification(path) }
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
    static func currentPlatform() -> String {
        #if arch(arm64)
        return "darwin-arm64"
        #else
        return "darwin-x64"
        #endif
    }

    static func check(_ settings: Settings) async throws -> UpdateOffer? {
        let platform = currentPlatform()
        guard let url = UpdateCheck.currentURL(manifestURL: settings.updateManifestUrl, platform: platform) else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData)
        request.timeoutInterval = 20
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200 ..< 300).contains(http.statusCode),
              let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              json["version"] is String || json["current"] is String else {
            throw URLError(.badServerResponse)
        }
        return UpdateCheck.offer(from: json, current: AppVersion.current, platform: platform)
    }

    @MainActor
    static func openDownload(_ offer: UpdateOffer) throws {
        guard let url = URL(string: offer.url), url.scheme == "https",
              url.user == nil, url.password == nil, url.pathExtension == "zip" else {
            throw BridgeFailure("Сервер вернул неподходящий адрес архива AURA.")
        }
        guard NSWorkspace.shared.open(url) else {
            throw BridgeFailure("Не удалось открыть архив обновления AURA в браузере.")
        }
    }
}
