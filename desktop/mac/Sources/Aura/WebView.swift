import AppKit
import AuraCore
import SwiftUI
import WebKit

final class WindowProxy: NSObject, NSWindowDelegate {
    static let shared = WindowProxy()
    weak var forward: NSWindowDelegate?
    private var restored = false

    func attach(_ window: NSWindow, settings: AuraCore.Settings) {
        window.title = "AURA"
        window.minSize = NSSize(width: 620, height: 460)
        AppModel.shared.mainWindow = window
        window.level = settings.alwaysOnTop ? .floating : .normal
        if window.delegate !== self {
            forward = window.delegate
            window.delegate = self
        }
        guard !restored, AppModel.shared.unlocked else { return }
        restored = true
        if let x = settings.windowX, let y = settings.windowY, let width = settings.windowWidth, let height = settings.windowHeight {
            let frame = NSRect(x: x, y: y, width: max(620, width), height: max(460, height))
            if NSScreen.screens.contains(where: { $0.visibleFrame.intersection(frame).width >= 100 &&
                $0.visibleFrame.intersection(frame).height >= 100 }) {
                window.setFrame(frame, display: true)
            }
        }
        if settings.windowMaximized { window.zoom(nil) }
        if settings.startMinimized && !AppModel.shared.openedWithLink &&
            !ProcessInfo.processInfo.arguments.contains("--show") {
            window.orderOut(nil)
        }
        AppModel.shared.applyCapture()
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if AppModel.shared.settings.closeToTray {
            sender.orderOut(nil)
            return false
        }
        return forward?.windowShouldClose?(sender) ?? true
    }

    func windowWillClose(_ notification: Notification) {
        if let window = notification.object as? NSWindow, AppModel.shared.mainWindow === window {
            AppModel.shared.mainWindow = nil
        }
        forward?.windowWillClose?(notification)
    }

    func windowDidMove(_ notification: Notification) {
        save(notification)
        forward?.windowDidMove?(notification)
    }

    func windowDidResize(_ notification: Notification) {
        save(notification)
        forward?.windowDidResize?(notification)
    }

    func windowDidEndLiveResize(_ notification: Notification) {
        save(notification)
        forward?.windowDidEndLiveResize?(notification)
    }

    private func save(_ notification: Notification) {
        guard restored, AppModel.shared.unlocked,
              let window = notification.object as? NSWindow, !window.styleMask.contains(.fullScreen) else { return }
        AppModel.shared.remember(frame: window.frame, maximized: window.isZoomed)
    }
}

struct AuraWebView: NSViewRepresentable {
    func makeCoordinator() -> WebCoordinator { WebCoordinator() }

    func makeNSView(context: Context) -> WKWebView {
        dispatchPrecondition(condition: .onQueue(.main))
        let webView = WebCoordinator.makeWebView()
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        context.coordinator.attach(webView)
        AppModel.shared.host = context.coordinator
        context.coordinator.load(AppModel.shared.initialURL)
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        context.coordinator.prepareWindow()
    }

    static func dismantleNSView(_ nsView: WKWebView, coordinator: WebCoordinator) {
        coordinator.stopMedia()
        let scripts = nsView.configuration.userContentController
        scripts.removeScriptMessageHandler(forName: "aura")
        scripts.removeScriptMessageHandler(forName: "auraVision", contentWorld: .page)
        scripts.removeScriptMessageHandler(forName: "auraDisplay", contentWorld: .page)
        nsView.stopLoading()
        if AppModel.shared.host === coordinator { AppModel.shared.host = nil }
    }
}

final class WebCoordinator: NSObject, WebHost, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    private weak var webView: WKWebView?
    private var popups: [(NSWindow, WKWebView)] = []
    private var preferredFilename = ""
    private var observations: [NSKeyValueObservation] = []
    private let vision = CameraVision()
    private let display = DisplayCapture()
    private var scriptServer: URL?
    private var lastAddress: URL?
    private var loadGeneration = 0
    private var pageReady = false
    private var showingOffline = false

    static func makeWebView() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "AURADesktop/\(AppVersion.current)"
        config.preferences.isElementFullscreenEnabled = true
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsMagnification = true
        webView.underPageBackgroundColor = .windowBackgroundColor
        webView.isInspectable = AppModel.shared.settings.developerTools
        return webView
    }

    func attach(_ webView: WKWebView) {
        self.webView = webView
        display.attach(webView)
        let scripts = webView.configuration.userContentController
        scripts.add(self, name: "aura")
        scripts.addScriptMessageHandler(vision, contentWorld: .page, name: "auraVision")
        scripts.addScriptMessageHandler(display, contentWorld: .page, name: "auraDisplay")
        observations = [
            webView.observe(\.canGoBack) { [weak self] _, _ in
                DispatchQueue.main.async { [weak self] in
                    guard let self, AppModel.shared.host === self else { return }
                    AppModel.shared.canGoBack = self.webView?.canGoBack ?? false
                }
            },
            webView.observe(\.canGoForward) { [weak self] _, _ in
                DispatchQueue.main.async { [weak self] in
                    guard let self, AppModel.shared.host === self else { return }
                    AppModel.shared.canGoForward = self.webView?.canGoForward ?? false
                }
            },
        ]
    }

    private func installScripts() {
        guard let scripts = webView?.configuration.userContentController else { return }
        let settings = AppModel.shared.settings
        let server = settings.serverURL
        scriptServer = server
        let host = server.host?.lowercased() ?? ""
        let hosts = ["auraoff.space", "www.auraoff.space"].contains(host) ? ["auraoff.space", "www.auraoff.space"] : [host]
        let scheme = server.scheme?.lowercased() ?? "https"
        let port = server.port ?? (scheme == "https" ? 443 : 80)
        let boot = JSValue.object(["platform": "mac", "version": AppVersion.current, "graphics": settings.graphics.rawValue])
        let source = """
        (() => {
          if (!\(JSValue.object(hosts)).includes(location.hostname.toLowerCase()) ||
              location.protocol !== \(JSValue.string(scheme + ":")) ||
              Number(location.port || (location.protocol === 'https:' ? 443 : 80)) !== \(port)) return;
          window.__AURA_DESKTOP_BOOT = \(boot);
          \(StudioResources.script(settings: settings))
          ;
          \(BridgeFiles.text("aura-bridge.js"))
          ;
          \(StudioResources.statusScript)
        })();
        """
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func prepareWindow() {
        guard let window = webView?.window else { return }
        WindowProxy.shared.attach(window, settings: AppModel.shared.settings)
        webView?.pageZoom = AppModel.shared.settings.zoom
    }

    var window: NSWindow? { webView?.window }

    func load(_ url: URL) {
        installScripts()
        lastAddress = url
        showingOffline = false
        pageReady = false
        AppModel.shared.isLoading = true
        webView?.load(URLRequest(url: url))
    }

    func reloadFromServer() {
        let model = AppModel.shared
        let target = showingOffline ? lastAddress : webView?.url
        if let target, model.isTrustedOrigin(target) { load(target) }
        else { load(model.settings.serverURL) }
    }

    func setDeveloperTools(_ enabled: Bool) {
        webView?.isInspectable = enabled
        for popup in popups {
            popup.1.isInspectable = enabled
        }
    }

    func goBack() {
        installScripts()
        webView?.goBack()
    }

    func goForward() {
        installScripts()
        webView?.goForward()
    }

    func find(_ query: String, forward: Bool) {
        let configuration = WKFindConfiguration()
        configuration.backwards = !forward
        configuration.wraps = true
        webView?.find(query, configuration: configuration) { _ in }
    }

    func stopDisplay() { display.stop() }

    func stopMedia() {
        stopDisplay()
        evaluate("window.__AURA_STUDIO?.flush(); window.__AURA_STREAMING?.stopAll()")
    }

    func setPageBackground(_ color: NSColor) { webView?.underPageBackgroundColor = color }

    func setZoom(_ value: Double) {
        webView?.pageZoom = value
    }

    func evaluate(_ script: String) {
        webView?.evaluateJavaScript(script)
    }

    func emit(event: String, payload: [String: Any]) {
        evaluate("window.auraDesktop&&window.auraDesktop.__emit(\(JSValue.string(event)),\(JSValue.object(payload)))")
    }

    func showOffline(_ message: String) {
        display.stop()
        showingOffline = true
        loadGeneration += 1
        let model = AppModel.shared
        model.resetPageState()
        model.offlineMessage = message
        model.isLoading = false
        webView?.loadHTMLString("", baseURL: nil)
    }

    func startDownload(url: URL, filename: String) {
        preferredFilename = filename
        webView?.startDownload(using: URLRequest(url: url)) { [weak self] download in
            download.delegate = self
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "aura", let parsed = BridgeMessage.parse(message.body), let webView = message.webView else { return }
        guard webView === self.webView, message.frameInfo.isMainFrame,
              let frame = message.frameInfo.request.url, AppModel.shared.isTrustedOrigin(frame) else { return }
        if parsed.method == "ready" { pageReady = true }
        let generation = loadGeneration
        Task { @MainActor in
            guard AppModel.shared.host === self, generation == loadGeneration else { return }
            await AppModel.shared.handle(parsed, webView: webView)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        let server = AppModel.shared.settings.serverURL
        if webView === self.webView, navigationAction.targetFrame?.isMainFrame == true,
           AppModel.shared.isTrustedOrigin(url), scriptServer != server {
            installScripts()
        }
        let scheme = url.scheme?.lowercased() ?? ""
        if scheme == "javascript" || scheme == "data" || scheme == "file" {
            decisionHandler(.cancel)
            return
        }
        if scheme == "aura" {
            if webView === self.webView { AppModel.shared.open(url: url) }
            decisionHandler(.cancel)
            return
        }
        if url.scheme == "mailto" || url.scheme == "tel" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        if isPopup(webView), AppModel.shared.isTrustedOrigin(url), url.path.contains("/auth/callback") {
            load(url)
            closePopup(webView)
            decisionHandler(.cancel)
            return
        }
        if navigationAction.navigationType == .linkActivated,
           DeepLink.resolve(url, serverBase: server) == nil,
           url.scheme == "http" || url.scheme == "https" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if webView === self.webView, navigationResponse.isForMainFrame,
           let response = navigationResponse.response as? HTTPURLResponse,
           response.statusCode >= 500 {
            decisionHandler(.cancel)
            showOffline("Сервер AURA вернул ошибку HTTP \(response.statusCode).")
            return
        }
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        guard webView === self.webView else { return }
        guard !showingOffline else {
            AppModel.shared.isLoading = false
            return
        }
        display.stop()
        AppModel.shared.resetPageState()
        AppModel.shared.offlineMessage = nil
        if let url = webView.url, AppModel.shared.isTrustedOrigin(url) { lastAddress = url }
        loadGeneration += 1
        let generation = loadGeneration
        pageReady = false
        AppModel.shared.isLoading = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self, generation == self.loadGeneration, !self.pageReady, !self.showingOffline else { return }
            Log.error("Страница не ответила за 20 с")
            self.webView?.stopLoading()
            self.showOffline("Сервер не ответил. Проверьте сеть и откройте страницу ещё раз.")
            AppModel.shared.isLoading = false
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === self.webView else { return }
        pageReady = true
        AppModel.shared.isLoading = false
        guard let url = webView.url, AppModel.shared.isTrustedOrigin(url), !showingOffline else { return }
        lastAddress = url
        let settings = AppModel.shared.settings
        emit(event: "settings", payload: settings.pageFields())
        evaluate(StudioResources.syncScript(settings: settings))
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail(webView, error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(webView, error)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        let popup = WKWebView(frame: .zero, configuration: configuration)
        popup.navigationDelegate = self
        popup.uiDelegate = self
        popup.isInspectable = AppModel.shared.settings.developerTools
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 520, height: 760),
            styleMask: [.titled, .closable, .resizable, .miniaturizable],
            backing: .buffered,
            defer: false
        )
        window.contentView = popup
        window.title = "AURA"
        window.backgroundColor = .windowBackgroundColor
        window.isReleasedWhenClosed = false
        window.center()
        window.makeKeyAndOrderFront(nil)
        popups.append((window, popup))
        return popup
    }

    func webViewDidClose(_ webView: WKWebView) {
        closePopup(webView)
    }

    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        panel.begin { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }

    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        guard webView === self.webView, AppModel.shared.unlocked, frame.isMainFrame,
              let url = frame.request.url, AppModel.shared.isTrustedOrigin(url),
              let host = url.host, origin.host.caseInsensitiveCompare(host) == .orderedSame,
              origin.protocol.caseInsensitiveCompare(url.scheme ?? "") == .orderedSame else {
            decisionHandler(.deny)
            return
        }
        decisionHandler(.grant)
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = preferredFilename.isEmpty ? suggestedFilename : preferredFilename
        if !AppModel.shared.settings.downloadDirectory.isEmpty {
            panel.directoryURL = URL(fileURLWithPath: AppModel.shared.settings.downloadDirectory, isDirectory: true)
        }
        preferredFilename = ""
        panel.begin { response in
            completionHandler(response == .OK ? panel.url : nil)
        }
    }

    func downloadDidFinish(_ download: WKDownload) {
        Log.info("Файл сохранён")
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        Log.error("Загрузка: \(error.localizedDescription)")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard webView === self.webView else { return }
        showOffline("Процесс WebKit завершился. Откройте страницу ещё раз.")
    }

    private func fail(_ webView: WKWebView, _ error: Error) {
        let ns = error as NSError
        if ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled { return }
        guard webView === self.webView else { return }
        loadGeneration += 1
        Log.error("Страница не открылась: \(error.localizedDescription)")
        AppModel.shared.isLoading = false
        showOffline(error.localizedDescription)
    }

    private func isPopup(_ webView: WKWebView) -> Bool {
        popups.contains { $0.1 === webView }
    }

    private func closePopup(_ webView: WKWebView) {
        popups.removeAll { pair in
            guard pair.1 === webView else { return false }
            pair.0.close()
            return true
        }
    }
}
