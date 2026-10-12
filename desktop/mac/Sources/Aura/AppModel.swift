import AppKit
import AuraCore
import Foundation
import MediaPlayer
import WebKit

protocol WebHost: AnyObject {
    func load(_ url: URL)
    func reloadFromServer()
    func goBack()
    func goForward()
    func setZoom(_ value: Double)
    func setDeveloperTools(_ enabled: Bool)
    func emit(event: String, payload: [String: Any])
    func showOffline(_ message: String)
    func startDownload(url: URL, filename: String)
    var window: NSWindow? { get }
    func evaluate(_ script: String)
}

final class AppModel: ObservableObject {
    static let shared = AppModel()

    @Published var settings: Settings
    @Published var devices: [ListedDevice] = []
    @Published var webDeviceNames: [String: [String]] = [:]
    @Published var progress: Double = 0
    @Published var isLoading = true
    @Published var findVisible = false
    @Published var findQuery = ""
    @Published var updateLabel = "Обновления ещё не проверялись"
    @Published var updateBusy = false
    @Published var updateOffer: UpdateOffer?
    @Published var inputLevel: Float = 0
    @Published var presence = "online"
    @Published var activity = ""
    @Published var capturingShortcut = false {
        didSet { hotkeys.setCapturing(capturingShortcut) }
    }
    @Published var unlocked = false
    @Published var needsPasscode = false
    @Published var lockError = ""

    weak var host: WebHost?
    let hotkeys = HotkeyService()
    let gamepads = GamepadService()
    let meter = InputMeter()
    let notifications = NotificationService()
    private(set) var openedWithLink = false
    private var pendingURL: URL?
    private var statusItem: NSStatusItem?
    private var mediaTarget: Any?
    private var offeredUpdate: URL?
    private var contentKey: Data?
    private var lastInput = Date()
    private var clipboardStamp = 0
    private var privacyTimersStarted = false
    private var sealed = false
    private var feedTask: Task<Void, Never>?
    private var dismissedUpdate: String?
    private var announcedUpdates = Set<String>()

    private init() {
        settings = Settings()
    }

    func start() {
        notifications.prepare()
        hotkeys.onEvent = { action in
            Task { @MainActor in AppModel.shared.handleHotkey(action) }
        }
        gamepads.onPress = { down in
            Task { @MainActor in
                guard AppModel.shared.unlocked else { return }
                if down, !AppModel.shared.settings.gamepadPushToTalk { return }
                AppModel.shared.handleHotkey(down ? "ptt-down" : "ptt-up")
            }
        }
        gamepads.start()
        refreshDevices()
        installStatusItem()
        openVault()
    }

    var initialURL: URL {
        if let pendingURL {
            let url = pendingURL
            self.pendingURL = nil
            return url
        }
        return settings.serverURL
    }

    func open(url: URL) {
        openedWithLink = true
        guard let resolved = DeepLink.resolve(url, serverBase: settings.serverURL) else {
            if let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
                NSWorkspace.shared.open(url)
            }
            return
        }
        showMain()
        if host == nil { pendingURL = resolved } else { host?.load(resolved) }
    }

    func handleLaunchText(_ text: String) {
        for line in text.split(separator: "\n") {
            let raw = String(line).trimmingCharacters(in: .whitespacesAndNewlines)
            guard !raw.isEmpty, !raw.hasPrefix("-"), let url = URL(string: raw) else { continue }
            open(url: url)
        }
    }

    func showMain() {
        NSApp.activate(ignoringOtherApps: true)
        let window = host?.window ?? NSApp.windows.first { $0.canBecomeMain }
        window?.makeKeyAndOrderFront(nil)
    }

    func submitPasscode(_ value: String) {
        do {
            let wrapped = try Data(contentsOf: ProfileVault.passcodeWrap)
            contentKey = try PasscodeSeal.unwrap(wrapped: wrapped, passcode: value)
            lockError = ""
            reveal()
        } catch {
            lockError = "Неверный код"
        }
    }

    func enablePasscode(_ passcode: String) throws {
        guard passcode.count >= 4 else { throw VaultError.truncated }
        let key = contentKey ?? KeychainVault.loadOrCreate()
        contentKey = key
        let wrapped = try PasscodeSeal.wrap(contentKey: key, passcode: passcode)
        try FileManager.default.createDirectory(at: ProfileVault.support, withIntermediateDirectories: true)
        try wrapped.write(to: ProfileVault.passcodeWrap, options: .atomic)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: ProfileVault.passcodeWrap.path)
        KeychainVault.delete()
        update { settings in
            settings.lockEnabled = true
            if settings.lockAfterMinutes == 0 { settings.lockAfterMinutes = 5 }
        }
    }

    func disablePasscode(_ passcode: String) throws {
        let wrapped = try Data(contentsOf: ProfileVault.passcodeWrap)
        let key = try PasscodeSeal.unwrap(wrapped: wrapped, passcode: passcode)
        contentKey = key
        KeychainVault.write(key)
        try? FileManager.default.removeItem(at: ProfileVault.passcodeWrap)
        update { $0.lockEnabled = false }
    }

    func lockNow() {
        guard unlocked, ProfileVault.passcodeEnabled, let key = contentKey else { return }
        persist()
        unlocked = false
        needsPasscode = true
        contentKey = nil
        feedTask?.cancel()
        applyCapture()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
            ProfileVault.sealProfile(key: key)
        }
    }

    func sealForQuit(_ done: @escaping () -> Void) {
        unlocked = false
        DispatchQueue.global(qos: .userInitiated).async {
            self.sealNow()
            DispatchQueue.main.async(execute: done)
        }
    }

    func sealNow() {
        guard !sealed else { return }
        sealed = true
        persist()
        guard let contentKey else {
            Log.info("Хранилище: ключа нет, профиль не закрыт")
            return
        }
        Log.info("Закрываю хранилище профиля")
        ProfileVault.sealProfile(key: contentKey)
    }

    private func openVault() {
        if ProfileVault.passcodeEnabled {
            needsPasscode = true
            unlocked = false
            applyCapture()
            return
        }
        contentKey = KeychainVault.loadOrCreate()
        reveal()
        DispatchQueue.main.async {
            Task { @MainActor in
                await self.checkForUpdates(interactive: false)
            }
        }
    }

    private func reveal() {
        guard let contentKey else { return }
        settings = ProfileVault.loadSettings(key: contentKey)
        ProfileVault.unsealProfile(key: contentKey)
        hotkeys.apply(settings)
        applyMediaKeys(settings.mediaKeysMute)
        LoginItemService.sync(settings.launchAtLogin)
        host?.setZoom(settings.zoom)
        unlocked = true
        needsPasscode = false
        persist()
        applyCapture()
        startPrivacyTimers()
        startUpdateFeed()
    }

    func present(_ offer: UpdateOffer, announce: Bool) {
        guard dismissedUpdate != offer.version, let url = URL(string: offer.url) else { return }
        offeredUpdate = url
        updateOffer = offer
        updateLabel = "Доступна версия \(offer.version)"
        guard announce, announcedUpdates.insert(offer.version).inserted, !NSApp.isActive else { return }
        notifications.show(
            title: "Доступно обновление",
            body: offer.notes.isEmpty ? "AURA \(offer.version)" : offer.notes,
            tag: "update-\(offer.version)",
            url: "",
            sound: settings.notifySound
        )
        NSApp.requestUserAttention(.informationalRequest)
    }

    func dismissUpdate() {
        dismissedUpdate = updateOffer?.version
        updateOffer = nil
    }

    private func startUpdateFeed() {
        feedTask?.cancel()
        let manifest = settings.updateManifestUrl
        let platform = UpdateInstaller.currentPlatform()
        feedTask = Task {
            await UpdateFeed.watch(manifestURL: manifest, platform: platform) { offer in
                AppModel.shared.present(offer, announce: true)
            }
        }
    }

    private func persist() {
        guard let contentKey, ProfileVault.settingsWritable else { return }
        try? ProfileVault.save(settings: settings, key: contentKey)
    }

    func applyCapture() {
        let hide = settings.hideFromCapture || (needsPasscode && !unlocked)
        host?.window?.sharingType = hide ? .none : .readOnly
    }

    private func startPrivacyTimers() {
        guard !privacyTimersStarted else { return }
        privacyTimersStarted = true
        clipboardStamp = NSPasteboard.general.changeCount
        Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { _ in
            AppModel.shared.considerIdleLock()
        }
        NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .mouseMoved, .leftMouseDown, .scrollWheel, .flagsChanged]) { event in
            AppModel.shared.lastInput = Date()
            AppModel.shared.noteClipboard()
            return event
        }
    }

    private func considerIdleLock() {
        guard settings.lockEnabled, settings.lockAfterMinutes > 0, unlocked else { return }
        if Date().timeIntervalSince(lastInput) >= Double(settings.lockAfterMinutes * 60) {
            lockNow()
        }
    }

    private func noteClipboard() {
        let pasteboard = NSPasteboard.general
        let count = pasteboard.changeCount
        guard settings.clearClipboard, count != clipboardStamp, NSApp.isActive else {
            clipboardStamp = count
            return
        }
        clipboardStamp = count
        let seconds = max(5, settings.clipboardSeconds)
        DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(seconds)) {
            if NSPasteboard.general.changeCount == count {
                NSPasteboard.general.clearContents()
            }
        }
    }

    func hideOrClose() {
        guard let window = host?.window ?? NSApp.keyWindow else { return }
        if settings.closeToTray { window.orderOut(nil) } else { window.close() }
    }

    func handleHotkey(_ action: String) {
        host?.emit(event: "hotkey", payload: ["action": action])
    }

    func update(_ body: (inout Settings) -> Void) {
        var copy = settings
        body(&copy)
        copy.zoom = min(1.6, max(0.7, copy.zoom))
        settings = copy
        persist()
        hotkeys.apply(copy)
        LoginItemService.sync(copy.launchAtLogin)
        host?.setZoom(copy.zoom)
        host?.setDeveloperTools(copy.developerTools)
        host?.window?.level = copy.alwaysOnTop ? .floating : .normal
        applyCapture()
        applyMediaKeys(copy.mediaKeysMute)
        host?.emit(event: "settings", payload: settingsObject(copy))
        refreshStatusItem()
    }

    func remember(frame: NSRect, maximized: Bool) {
        settings.windowX = frame.origin.x
        settings.windowY = frame.origin.y
        settings.windowWidth = frame.size.width
        settings.windowHeight = frame.size.height
        settings.windowMaximized = maximized
        persist()
    }

    func refreshDevices() {
        devices = DeviceService.list()
    }

    func toggleFind() {
        findVisible.toggle()
        if !findVisible { findQuery = "" }
    }

    func runFind(forward: Bool) {
        let query = findQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return }
        host?.emit(event: "find", payload: ["query": query, "forward": forward])
    }

    func changeZoom(delta: Double? = nil, value: Double? = nil) {
        update { settings in
            if let value { settings.zoom = value }
            if let delta { settings.zoom += delta }
        }
    }

    func checkForUpdates(interactive: Bool) async {
        await MainActor.run { self.updateBusy = true }
        do {
            let status = try await UpdateInstaller.check(settings)
            await MainActor.run {
                self.updateBusy = false
                if status.state == "current" {
                    self.offeredUpdate = nil
                    self.updateOffer = nil
                    self.updateLabel = "Установлена последняя версия \(AppVersion.current)"
                    if interactive { self.alert("Обновления", self.updateLabel) }
                } else if status.state.hasPrefix("available:"),
                          let url = URL(string: String(status.state.dropFirst("available:".count))) {
                    let offer = UpdateOffer(version: status.version, notes: status.notes, url: url.absoluteString, platform: UpdateInstaller.currentPlatform())
                    self.present(offer, announce: !interactive)
                    if interactive { self.offerInstall(version: status.version, notes: status.notes, url: url) }
                }
            }
        } catch {
            Log.error("Проверка обновлений: \(error.localizedDescription)")
            await MainActor.run {
                self.updateBusy = false
                self.updateLabel = "Не удалось проверить обновления"
                if interactive { self.alert("Обновления", "Сервер обновлений не ответил. Проверьте адрес в настройках.") }
            }
        }
    }

    func installOfferedUpdate() {
        guard let offeredUpdate else { return }
        updateBusy = true
        Task { @MainActor in
            do {
                try await UpdateInstaller.downloadAndInstall(from: offeredUpdate)
            } catch {
                self.updateBusy = false
                self.alert("Обновление", error.localizedDescription)
            }
        }
    }

    func openFromNotification(_ path: String) {
        showMain()
        guard path.hasPrefix("/") else { return }
        host?.emit(event: "notification-click", payload: ["url": path])
    }

    func setBadge(_ count: Int) {
        let safe = max(0, count)
        let apply = { [weak self] in
            guard let self else { return }
            NSApp.dockTile.badgeLabel = safe > 0 ? String(safe) : nil
            self.host?.window?.title = safe > 0 ? "(\(safe)) AURA" : "AURA"
            self.statusItem?.button?.title = safe > 0 ? " \(safe)" : ""
        }
        if Thread.isMainThread {
            apply()
        } else {
            DispatchQueue.main.async(execute: apply)
        }
    }

    @MainActor
    func handle(_ message: BridgeMessage, webView: WKWebView) async {
        do {
            let value = try await perform(message)
            WebReply.resolve(message.id, value: value, in: webView)
        } catch {
            WebReply.reject(message.id, error.localizedDescription, in: webView)
        }
    }

    @MainActor
    private func perform(_ message: BridgeMessage) async throws -> Any? {
        switch message.method {
        case "ready":
            isLoading = false
            progress = 1
            return nil
        case "getInfo":
            return [
                "platform": "mac",
                "version": AppVersion.current,
                "serverUrl": settings.serverUrl,
                "mediaTransport": "livekit",
            ]
        case "getSettings":
            return settingsObject(settings)
        case "updateSettings":
            var copy = settings
            copy.applyPagePatch(message.params)
            settings = copy
            persist()
            refreshStatusItem()
            host?.emit(event: "settings", payload: settingsObject(copy))
            return settingsObject(copy)
        case "listDevices":
            refreshDevices()
            return ["devices": devices.map { ["id": $0.id, "name": $0.name, "kind": $0.kind] }]
        case "listCaptureTargets":
            refreshDevices()
            let targets = devices.filter { $0.kind == "screen" }.map { ["id": $0.id, "name": $0.name, "kind": $0.kind] }
            return ["targets": targets]
        case "reportWebDevices":
            rememberWebDevices(message.params["devices"])
            return nil
        case "devicesChanged":
            refreshDevices()
            return nil
        case "notify":
            deliver(
                title: message.string("title"),
                body: message.string("body"),
                tag: message.string("tag"),
                url: message.string("url")
            )
            return nil
        case "setBadge":
            setBadge(message.int("count"))
            return nil
        case "setPresence":
            presence = message.string("presence").isEmpty ? "online" : message.string("presence")
            refreshStatusItem()
            return nil
        case "setActivity":
            activity = clip(message.string("text"), 120)
            refreshStatusItem()
            return nil
        case "openExternal":
            guard let url = URL(string: message.string("url")),
                  let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
                throw BridgeFailure("Можно открыть только http и https")
            }
            NSWorkspace.shared.open(url)
            return nil
        case "download":
            guard let url = URL(string: message.string("url")),
                  DeepLink.isInternal(url, serverBase: settings.serverURL) else {
                throw BridgeFailure("Скачивать можно только файлы сервера AURA")
            }
            host?.startDownload(url: url, filename: message.string("filename"))
            return nil
        case "windowControl":
            controlWindow(message.string("action"))
            return nil
        case "setZoom":
            changeZoom(delta: message.double("delta"), value: message.double("value"))
            return ["zoom": settings.zoom]
        case "openFind":
            findVisible = true
            return nil
        case "openSettings":
            showMain()
            Task { @MainActor in
                NSApp.sendAction(Selector(("showSettingsWindow:")), to: nil, from: nil)
            }
            return nil
        case "checkForUpdates":
            await checkForUpdates(interactive: true)
            return ["label": updateLabel]
        case "reload":
            host?.reloadFromServer()
            return nil
        case "flash":
            Task { @MainActor in NSApp.requestUserAttention(.informationalRequest) }
            return nil
        case "log":
            let level = message.string("level")
            let text = clip(message.string("message"), 500)
            if level == "error" { Log.error(text) } else { Log.info(text) }
            return nil
        default:
            throw BridgeFailure("Неизвестный метод \(message.method)")
        }
    }

    private func deliver(title: String, body: String, tag: String, url: String) {
        let apply = { [weak self] in
            guard let self, self.settings.notifyEnabled, !self.settings.doNotDisturb else { return }
            let visible = NSApp.isActive && (self.host?.window?.isKeyWindow ?? false)
            if self.settings.notifyOnlyWhenHidden && visible { return }
            self.notifications.show(
                title: title.isEmpty ? "AURA" : title,
                body: body,
                tag: tag,
                url: url,
                sound: self.settings.notifySound
            )
            if !visible { NSApp.requestUserAttention(.informationalRequest) }
        }
        if Thread.isMainThread {
            apply()
        } else {
            DispatchQueue.main.async(execute: apply)
        }
    }

    private func controlWindow(_ action: String) {
        let apply = { [weak self] in
            guard let self, let window = self.host?.window else { return }
            switch action {
            case "minimize": window.miniaturize(nil)
            case "toggleMaximize": window.zoom(nil)
            case "fullscreen": window.toggleFullScreen(nil)
            case "close": self.hideOrClose()
            default: break
            }
        }
        if Thread.isMainThread {
            apply()
        } else {
            DispatchQueue.main.async(execute: apply)
        }
    }

    private func rememberWebDevices(_ raw: Any?) {
        guard let list = raw as? [[String: Any]] else { return }
        var grouped: [String: [String]] = [:]
        for item in list {
            let kind = item["kind"] as? String ?? ""
            let label = (item["label"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !kind.isEmpty, !label.isEmpty else { continue }
            var names = grouped[kind] ?? []
            if !names.contains(label) { names.append(label) }
            grouped[kind] = names
        }
        webDeviceNames = grouped
    }

    func deviceNames(kind: String, webKind: String) -> [String] {
        var names = devices.filter { $0.kind == kind }.map(\.name)
        for label in webDeviceNames[webKind] ?? [] where !names.contains(label) {
            names.append(label)
        }
        return names
    }

    private func settingsObject(_ settings: Settings) -> [String: Any] {
        settings.pageFields()
    }

    private func applyMediaKeys(_ enabled: Bool) {
        let command = MPRemoteCommandCenter.shared().togglePlayPauseCommand
        command.isEnabled = enabled
        if let mediaTarget { command.removeTarget(mediaTarget) }
        mediaTarget = nil
        guard enabled else { return }
        mediaTarget = command.addTarget { _ in
            Task { @MainActor in AppModel.shared.handleHotkey("toggle-mute") }
            return .success
        }
    }

    func showAbout() {
        let credits = NSAttributedString(
            string: "Мессенджер клана на auraoff.space\nГолос, чат и турниры в отдельном окне.",
            attributes: [.font: NSFont.systemFont(ofSize: 11), .foregroundColor: NSColor.secondaryLabelColor]
        )
        NSApp.orderFrontStandardAboutPanel(options: [
            .applicationName: "AURA",
            .applicationVersion: AppVersion.current,
            .credits: credits,
        ])
    }

    private func installStatusItem() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let image = NSApp.applicationIconImage?.copy() as? NSImage {
            image.size = NSSize(width: 18, height: 18)
            image.isTemplate = false
            item.button?.image = image
        }
        item.button?.imageScaling = .scaleProportionallyDown
        statusItem = item
        refreshStatusItem()
    }

    private func refreshStatusItem() {
        if !Thread.isMainThread {
            DispatchQueue.main.async { [weak self] in self?.refreshStatusItem() }
            return
        }
        guard let statusItem else { return }
        let menu = NSMenu()
        let header = NSMenuItem(title: "AURA — \(presenceText)", action: nil, keyEquivalent: "")
        header.isEnabled = false
        menu.addItem(header)
        if !activity.isEmpty {
            let line = NSMenuItem(title: activity, action: nil, keyEquivalent: "")
            line.isEnabled = false
            menu.addItem(line)
        }
        menu.addItem(.separator())
        menu.addItem(item("Открыть AURA", #selector(StatusActions.open)))
        menu.addItem(item("Микрофон", #selector(StatusActions.mute)))
        menu.addItem(item("Звук", #selector(StatusActions.deafen)))
        let dnd = item(settings.doNotDisturb ? "Выключить «Не беспокоить»" : "Не беспокоить", #selector(StatusActions.dnd))
        menu.addItem(dnd)
        menu.addItem(.separator())
        menu.addItem(item("Настройки…", #selector(StatusActions.settings)))
        menu.addItem(item("Проверить обновления…", #selector(StatusActions.updates)))
        menu.addItem(.separator())
        menu.addItem(item("Выйти", #selector(StatusActions.quit)))
        for entry in menu.items { entry.target = StatusActions.shared }
        statusItem.menu = menu
        let tip = activity.isEmpty ? "AURA — \(presenceText)" : "AURA — \(activity)"
        statusItem.button?.toolTip = tip
    }

    private var presenceText: String {
        switch presence {
        case "idle": return "отошёл"
        case "dnd": return "не беспокоить"
        case "invisible": return "невидимка"
        default: return "в сети"
        }
    }

    private func item(_ title: String, _ action: Selector) -> NSMenuItem {
        NSMenuItem(title: title, action: action, keyEquivalent: "")
    }

    private func offerInstall(version: String, notes: String, url: URL) {
        let alert = NSAlert()
        alert.messageText = "Доступна AURA \(version)"
        alert.informativeText = notes.isEmpty ? "Установить обновление сейчас?" : notes
        alert.addButton(withTitle: "Обновить")
        alert.addButton(withTitle: "Позже")
        if alert.runModal() == .alertFirstButtonReturn {
            offeredUpdate = url
            installOfferedUpdate()
        }
    }

    private func alert(_ title: String, _ text: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = text
        alert.addButton(withTitle: "Хорошо")
        alert.runModal()
    }

    var supportInfo: String {
        "AURA \(AppVersion.current)\n\(ProcessInfo.processInfo.operatingSystemVersionString)\nсервер \(settings.serverUrl)"
    }
}

struct BridgeFailure: LocalizedError {
    var message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}

enum WebReply {
    static func resolve(_ id: String, value: Any?, in webView: WKWebView) {
        let script: String
        if let value, JSONSerialization.isValidJSONObject(value),
           let data = try? JSONSerialization.data(withJSONObject: value) {
            script = "window.auraDesktop&&window.auraDesktop.__resolve(\(JSValue.string(id)),\(JSValue.string(data.base64EncodedString())))"
        } else {
            script = "window.auraDesktop&&window.auraDesktop.__resolve(\(JSValue.string(id)),null)"
        }
        webView.evaluateJavaScript(script)
    }

    static func reject(_ id: String, _ message: String, in webView: WKWebView) {
        let script = "window.auraDesktop&&window.auraDesktop.__reject(\(JSValue.string(id)),\(JSValue.string(message)))"
        webView.evaluateJavaScript(script)
    }
}

final class StatusActions: NSObject {
    static let shared = StatusActions()
    @objc func open() { Task { @MainActor in AppModel.shared.showMain() } }
    @objc func mute() { Task { @MainActor in AppModel.shared.handleHotkey("toggle-mute") } }
    @objc func deafen() { Task { @MainActor in AppModel.shared.handleHotkey("toggle-deafen") } }
    @objc func dnd() {
        Task { @MainActor in AppModel.shared.update { $0.doNotDisturb.toggle() } }
    }
    @objc func settings() {
        Task { @MainActor in
            AppModel.shared.showMain()
            NSApp.sendAction(Selector(("showSettingsWindow:")), to: nil, from: nil)
        }
    }
    @objc func updates() { Task { @MainActor in await AppModel.shared.checkForUpdates(interactive: true) } }
    @objc func quit() { NSApp.terminate(nil) }
}
