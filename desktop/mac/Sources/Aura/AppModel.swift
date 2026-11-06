import AppKit
import AuraCore
import Foundation
import MediaPlayer
import UniformTypeIdentifiers
import WebKit

protocol WebHost: AnyObject {
    func load(_ url: URL)
    func reloadFromServer()
    func goBack()
    func goForward()
    func find(_ query: String, forward: Bool)
    func stopMedia()
    func stopDisplay()
    func setZoom(_ value: Double)
    func setDeveloperTools(_ enabled: Bool)
    func emit(event: String, payload: [String: Any])
    func setPageBackground(_ color: NSColor)
    func startDownload(url: URL, filename: String)
    var window: NSWindow? { get }
    func evaluate(_ script: String)
}

final class AppModel: ObservableObject {
    static let shared = AppModel()

    @Published var settings: Settings
    @Published var devices: [ListedDevice] = []
    @Published var webDeviceNames: [String: [String]] = [:]
    @Published var isLoading = true
    @Published var webReady = false
    @Published var offlineMessage: String?
    @Published var canGoBack = false
    @Published var canGoForward = false
    @Published var unread = 0
    @Published var studioOpen = false
    @Published var screenSharing = false
    @Published var call = CallStatus()
    @Published var palette: DesktopPalette?
    @Published var findVisible = false
    @Published var findQuery = ""
    @Published var updateLabel = "Обновления ещё не проверялись"
    @Published var updateBusy = false
    @Published private(set) var updateProgress: UpdateProgress?
    @Published var updateOffer: UpdateOffer?
    @Published var inputLevel: Float = 0
    @Published var presence = ""
    @Published var activity = ""
    @Published var capturingShortcut = false {
        didSet { hotkeys.setCapturing(capturingShortcut) }
    }
    @Published var unlocked = false
    @Published var needsPasscode = false
    @Published var lockError = ""
    @Published var vaultBusy = false

    weak var host: WebHost?
    let hotkeys = HotkeyService()
    let gamepads = GamepadService()
    let meter = InputMeter()
    let notifications = NotificationService()
    private(set) var openedWithLink = false
    private var pendingURL: URL?
    weak var mainWindow: NSWindow?
    var reopenWindow: (() -> Void)?
    var showSettingsWindow: (() -> Void)?
    private var choosingBackground = false
    private var mediaTarget: Any?
    private var contentKey: Data?
    private let vaultQueue = DispatchQueue(label: "space.auraoff.desktop.vault", qos: .userInitiated)
    private var lastInput = Date()
    private var clipboardStamp = 0
    private var privacyTimersStarted = false
    private var sealed = false
    private var feedTask: Task<Void, Never>?
    private var pollTask: Task<Void, Never>?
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
        openVault()
    }

    var canUseWeb: Bool { unlocked && webReady }
    var window: NSWindow? { mainWindow ?? host?.window }

    func isTrustedOrigin(_ url: URL) -> Bool {
        let server = settings.serverURL
        let productionHosts = ["auraoff.space", "www.auraoff.space"]
        guard let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme),
              scheme == server.scheme?.lowercased(),
              let host = url.host?.lowercased(), let serverHost = server.host?.lowercased() else { return false }
        let port = scheme == "https" ? 443 : 80
        guard (url.port ?? port) == (server.port ?? port) else { return false }
        return host == serverHost || (productionHosts.contains(host) && productionHosts.contains(serverHost))
    }

    func resetPageState() {
        webReady = false
        call = CallStatus()
        studioOpen = false
        screenSharing = false
        palette = nil
        presence = ""
        activity = ""
    }

    func toggleStudio(tab: String? = nil) {
        guard canUseWeb else { return }
        showMain()
        if let tab {
            host?.evaluate("window.__AURA_STUDIO?.show(\(JSValue.string(tab)))")
        } else {
            host?.evaluate("window.__AURA_STUDIO?.toggle()")
        }
    }

    func showSettings() {
        guard unlocked else { return }
        NSApp.activate(ignoringOtherApps: true)
        showSettingsWindow?()
    }

    var initialURL: URL {
        if let pendingURL {
            let url = pendingURL
            self.pendingURL = nil
            return DeepLink.resolve(url, serverBase: settings.serverURL) ?? settings.serverURL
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
        if host == nil { pendingURL = url } else { host?.load(resolved) }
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
        if let window {
            if window.isMiniaturized { window.deminiaturize(nil) }
            window.makeKeyAndOrderFront(nil)
        } else {
            reopenWindow?()
        }
    }

    func submitPasscode(_ value: String) {
        guard !vaultBusy else { return }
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
        host?.stopMedia()
        persist()
        unlocked = false
        needsPasscode = true
        contentKey = nil
        feedTask?.cancel()
        pollTask?.cancel()
        meter.stop()
        notifications.clear()
        setBadge(0)
        resetPageState()
        applyCapture()
        vaultBusy = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
            self.vaultQueue.async {
                ProfileVault.sealProfile(key: key)
                DispatchQueue.main.async { self.vaultBusy = false }
            }
        }
    }

    func sealForQuit(_ done: @escaping () -> Void) {
        host?.stopMedia()
        unlocked = false
        if vaultBusy && contentKey == nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.sealForQuit(done) }
            return
        }
        vaultQueue.async {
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
    }

    private func reveal() {
        guard let contentKey, !vaultBusy else { return }
        vaultBusy = true
        vaultQueue.async {
            let saved = ProfileVault.loadSettings(key: contentKey)
            ProfileVault.unsealProfile(key: contentKey)
            DispatchQueue.main.async {
                guard !self.sealed else { return }
                self.finishReveal(saved)
            }
        }
    }

    private func finishReveal(_ saved: Settings) {
        settings = saved
        vaultBusy = false
        lastInput = Date()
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
        Task { @MainActor in await checkForUpdates(interactive: false) }
    }

    func present(_ offer: UpdateOffer, announce: Bool) {
        guard unlocked, updateProgress == nil, dismissedUpdate != offer.version, let url = URL(string: offer.url),
              url.scheme == "https", url.pathExtension == "zip" else { return }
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
        guard updateProgress == nil else { return }
        dismissedUpdate = updateOffer?.version
        updateOffer = nil
    }

    private func startUpdateFeed() {
        feedTask?.cancel()
        pollTask?.cancel()
        let manifest = settings.updateManifestUrl
        let platform = UpdateInstaller.currentPlatform()
        feedTask = Task {
            await UpdateFeed.watch(manifestURL: manifest, platform: platform) { offer in
                AppModel.shared.present(offer, announce: true)
            }
        }
        pollTask = Task { @MainActor in
            while !Task.isCancelled {
                do { try await Task.sleep(for: .seconds(20 * 60)) }
                catch { return }
                await self.checkForUpdates(interactive: false)
            }
        }
    }

    private func persist() {
        guard let contentKey, ProfileVault.settingsWritable else { return }
        try? ProfileVault.save(settings: settings, key: contentKey)
    }

    func applyCapture() {
        let hide = settings.hideFromCapture || (needsPasscode && !unlocked)
        window?.sharingType = hide ? .none : .readOnly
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
        guard let window else { return }
        if settings.closeToTray { window.orderOut(nil) } else { window.close() }
    }

    func handleHotkey(_ action: String) {
        guard canUseWeb else { return }
        if action == "toggle-screen", screenSharing {
            host?.stopDisplay()
            return
        }
        host?.emit(event: "hotkey", payload: ["action": action])
    }

    func update(_ body: (inout Settings) -> Void) {
        guard unlocked else { return }
        let previous = settings
        var copy = previous
        body(&copy)
        copy.zoom = min(1.6, max(0.7, copy.zoom))
        guard copy != previous else { return }
        settings = copy
        persist()
        hotkeys.apply(copy)
        if copy.launchAtLogin != previous.launchAtLogin { LoginItemService.sync(copy.launchAtLogin) }
        if copy.updateManifestUrl != previous.updateManifestUrl { startUpdateFeed() }
        host?.setZoom(copy.zoom)
        host?.setDeveloperTools(copy.developerTools)
        window?.level = copy.alwaysOnTop ? .floating : .normal
        applyCapture()
        applyMediaKeys(copy.mediaKeysMute)
        host?.emit(event: "settings", payload: settingsObject(copy))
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
        host?.find(query, forward: forward)
    }

    func changeZoom(delta: Double? = nil, value: Double? = nil) {
        update { settings in
            if let value { settings.zoom = value }
            if let delta { settings.zoom += delta }
        }
    }

    @MainActor
    func checkForUpdates(interactive: Bool) async {
        guard unlocked, !updateBusy else { return }
        updateBusy = true
        defer { updateBusy = false }
        do {
            let offer = try await UpdateInstaller.check(settings)
            guard unlocked else { return }
            if let offer {
                if interactive { dismissedUpdate = nil }
                present(offer, announce: !interactive)
                if interactive, updateOffer == offer { showMain() }
            } else {
                updateOffer = nil
                updateLabel = "Установлена последняя версия \(AppVersion.current)"
                if interactive { alert("Обновления", updateLabel) }
            }
        } catch {
            guard unlocked else { return }
            Log.error("Проверка обновлений: \(error.localizedDescription)")
            updateLabel = "Не удалось проверить обновления"
            if interactive { alert("Обновления", "Сервер обновлений не ответил. Проверьте адрес в настройках.") }
        }
    }

    @MainActor
    func downloadOfferedUpdate() {
        guard unlocked, !updateBusy, let offer = updateOffer else { return }
        guard let archive = UpdateInstaller.officialArchive(offer, manifest: settings.updateManifestUrl) else {
            do { try UpdateInstaller.openDownload(offer) }
            catch { alert("Обновление", error.localizedDescription) }
            return
        }

        updateBusy = true
        updateProgress = UpdateProgress(.download)
        showMain()
        Task { @MainActor in
            do {
                let saved = try await UpdateInstaller.transfer(offer, from: archive) { [weak self] progress in
                    Task { @MainActor [weak self] in self?.receiveUpdateProgress(progress) }
                }
                if let saved {
                    updateProgress = nil
                    updateBusy = false
                    updateLabel = "Архив сохранён в Загрузках"
                    NSWorkspace.shared.activateFileViewerSelecting([saved])
                    alert("Обновление скачано", "Откройте ZIP из «Загрузок» и замените приложение вручную.")
                } else {
                    updateProgress = UpdateProgress(.restart)
                    NSApp.terminate(nil)
                }
            } catch {
                updateProgress = nil
                updateBusy = false
                Log.error("Установка обновления: \(error.localizedDescription)")
                alert("Не удалось обновить AURA", error.localizedDescription)
            }
        }
    }

    @MainActor
    private func receiveUpdateProgress(_ next: UpdateProgress) {
        guard let current = updateProgress,
              next.phase.rawValue >= current.phase.rawValue,
              next.phase != current.phase || next.bytes >= current.bytes else { return }
        updateProgress = next
    }

    func openFromNotification(_ path: String) {
        showMain()
        guard path.hasPrefix("/"), !path.hasPrefix("//"),
              let url = URL(string: path, relativeTo: settings.serverURL)?.absoluteURL,
              isTrustedOrigin(url) else { return }
        if let host, unlocked { host.load(url) }
        else { pendingURL = url }
    }

    func setBadge(_ count: Int) {
        let safe = max(0, count)
        let apply = { [weak self] in
            guard let self else { return }
            NSApp.dockTile.badgeLabel = safe > 0 ? String(safe) : nil
            self.unread = safe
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
        guard unlocked else { throw BridgeFailure("AURA заблокирована") }
        switch message.method {
        case "ready":
            webReady = true
            offlineMessage = nil
            isLoading = false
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
                return nil
        case "setActivity":
            activity = clip(message.string("text"), 120)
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
            showSettings()
            return nil
        case "studioOpen":
            studioOpen = message.params["open"] as? Bool ?? false
            return nil
        case "studioSave":
            try saveStudio(message.params)
            return nil
        case "studioBackground":
            chooseStudioBackground()
            return nil
        case "desktopPalette":
            if let palette = DesktopPalette(message.params) {
                self.palette = palette
                host?.setPageBackground(palette.background)
            }
            return nil
        case "desktopActivity":
            lastInput = Date()
            return nil
        case "callStatus":
            call = CallStatus(message.params)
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

    @MainActor
    private func saveStudio(_ params: [String: Any]) throws {
        let data = try JSONSerialization.data(withJSONObject: params)
        let studio = try JSONDecoder().decode(StudioSettings.self, from: data)
        let normalized = StudioResources.normalize(studio, hasImage: !settings.studioImage.isEmpty)
        guard normalized != settings.studio || normalized.noiseSuppression != settings.noiseSuppression ||
                normalized.capture.echoCancellation != settings.echoCancellation ||
                normalized.capture.autoGainControl != settings.autoGain else { return }
        settings.studio = normalized
        settings.noiseSuppression = normalized.noiseSuppression
        settings.echoCancellation = normalized.capture.echoCancellation
        settings.autoGain = normalized.capture.autoGainControl
        persist()
    }

    @MainActor
    private func chooseStudioBackground() {
        guard canUseWeb, studioOpen, !choosingBackground, let host, let window else { return }
        choosingBackground = true
        let panel = NSOpenPanel()
        panel.title = "Фон камеры AURA"
        panel.allowedContentTypes = [.png, .jpeg]
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { [weak self, weak host] response in
            guard let self else { return }
            guard response == .OK, let url = panel.url else {
                self.choosingBackground = false
                return
            }
            Task { @MainActor in
                defer { self.choosingBackground = false }
                let result = await Task.detached { Result { try StudioResources.backgroundImage(at: url) } }.value
                guard self.unlocked, self.webReady, let host, self.host === host else { return }
                switch result {
                case .success(let image):
                    self.settings.studioImage = image
                    self.settings.studio.background = "image"
                    self.persist()
                    host.evaluate("window.__AURA_STUDIO?.background(\(JSValue.string(image)))")
                case .failure:
                    host.evaluate("window.__AURA_STUDIO?.imageError()")
                }
            }
        }
    }

    var presenceText: String {
        switch presence {
        case "idle": return "Отошёл"
        case "dnd": return "Не беспокоить"
        case "invisible": return "Невидимка"
        default: return "В сети"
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
