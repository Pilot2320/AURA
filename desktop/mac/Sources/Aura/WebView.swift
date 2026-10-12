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
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.titlebarSeparatorStyle = .none
        window.styleMask.insert(.fullSizeContentView)
        window.isMovableByWindowBackground = true
        window.backgroundColor = NSColor(srgbRed: 7 / 255, green: 6 / 255, blue: 14 / 255, alpha: 1)
        window.appearance = NSAppearance(named: .darkAqua)
        window.isOpaque = true
        window.minSize = NSSize(width: 960, height: 640)
        window.level = settings.alwaysOnTop ? .floating : .normal
        if window.delegate !== self {
            forward = window.delegate
            window.delegate = self
        }
        guard !restored else { return }
        restored = true
        if let x = settings.windowX, let y = settings.windowY, let width = settings.windowWidth, let height = settings.windowHeight {
            window.setFrame(NSRect(x: x, y: y, width: width, height: height), display: true)
        }
        if settings.windowMaximized { window.zoom(nil) }
        if settings.startMinimized && !AppModel.shared.openedWithLink {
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
        guard let window = notification.object as? NSWindow else { return }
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
        webView.configuration.userContentController.add(context.coordinator, name: "aura")
        context.coordinator.attach(webView)
        AppModel.shared.host = context.coordinator
        webView.load(URLRequest(url: AppModel.shared.initialURL))
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        context.coordinator.prepareWindow()
    }

    static func dismantleNSView(_ nsView: WKWebView, coordinator: WebCoordinator) {
        nsView.configuration.userContentController.removeScriptMessageHandler(forName: "aura")
    }
}

final class WebCoordinator: NSObject, WebHost, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    private weak var webView: WKWebView?
    private var popups: [(NSWindow, WKWebView)] = []
    private var preferredFilename = ""
    private var progressObservation: NSKeyValueObservation?
    private var loadGeneration = 0
    private var pageReady = false
    private var showingOffline = false

    static func makeWebView() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "AURADesktop/\(AppVersion.current)"
        config.preferences.isElementFullscreenEnabled = true
        let graphics = AppModel.shared.settings.graphics.rawValue
        let boot = "window.__AURA_DESKTOP_BOOT={platform:'mac',version:'\(AppVersion.current)',graphics:'\(graphics)'};"
        config.userContentController.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        let bridge = BridgeFiles.text("aura-bridge.js")
        if !bridge.isEmpty {
            config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsMagnification = true
        webView.underPageBackgroundColor = NSColor(srgbRed: 7 / 255, green: 6 / 255, blue: 14 / 255, alpha: 1)
        webView.isInspectable = AppModel.shared.settings.developerTools
        return webView
    }

    func attach(_ webView: WKWebView) {
        self.webView = webView
        progressObservation = webView.observe(\.estimatedProgress, options: [.new]) { _, change in
            let value = change.newValue ?? 0
            DispatchQueue.main.async {
                AppModel.shared.progress = value
            }
        }
    }

    func prepareWindow() {
        guard let window = webView?.window else { return }
        WindowProxy.shared.attach(window, settings: AppModel.shared.settings)
        webView?.pageZoom = AppModel.shared.settings.zoom
    }

    var window: NSWindow? { webView?.window }

    func load(_ url: URL) {
        showingOffline = false
        pageReady = false
        AppModel.shared.isLoading = true
        webView?.load(URLRequest(url: url))
    }

    func reloadFromServer() {
        load(AppModel.shared.settings.serverURL)
    }

    func setDeveloperTools(_ enabled: Bool) {
        webView?.isInspectable = enabled
        for popup in popups {
            popup.1.isInspectable = enabled
        }
    }

    func goBack() { webView?.goBack() }
    func goForward() { webView?.goForward() }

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
        var html = BridgeFiles.text("offline.html")
        if html.isEmpty { return }
        html = html.replacingOccurrences(of: "{{message}}", with: htmlEscape(message))
        html = html.replacingOccurrences(of: "{{server}}", with: htmlEscape(AppModel.shared.settings.serverUrl))
        showingOffline = true
        loadGeneration += 1
        webView?.loadHTMLString(html, baseURL: nil)
    }

    func startDownload(url: URL, filename: String) {
        preferredFilename = filename
        webView?.startDownload(using: URLRequest(url: url)) { [weak self] download in
            download.delegate = self
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "aura", let parsed = BridgeMessage.parse(message.body), let webView = message.webView else { return }
        guard let frame = message.frameInfo.request.url,
              DeepLink.isInternal(frame, serverBase: AppModel.shared.settings.serverURL) else { return }
        if parsed.method == "ready" { pageReady = true }
        Task { @MainActor in
            await AppModel.shared.handle(parsed, webView: webView)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        let server = AppModel.shared.settings.serverURL
        let scheme = url.scheme?.lowercased() ?? ""
        if scheme == "javascript" || scheme == "data" || scheme == "file" {
            decisionHandler(.cancel)
            return
        }
        if scheme == "aura" {
            if let resolved = DeepLink.resolve(url, serverBase: server), webView === self.webView {
                webView.load(URLRequest(url: resolved))
            }
            decisionHandler(.cancel)
            return
        }
        if url.scheme == "mailto" || url.scheme == "tel" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        if isPopup(webView), DeepLink.isInternal(url, serverBase: server), url.path.contains("/auth/callback") {
            self.webView?.load(URLRequest(url: url))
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
        AppModel.shared.isLoading = false
        AppModel.shared.progress = 1
        emit(event: "settings", payload: AppModel.shared.settings.pageFields())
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
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(srgbRed: 7 / 255, green: 6 / 255, blue: 14 / 255, alpha: 1)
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

private func htmlEscape(_ text: String) -> String {
    text.replacingOccurrences(of: "&", with: "&amp;")
        .replacingOccurrences(of: "<", with: "&lt;")
        .replacingOccurrences(of: ">", with: "&gt;")
        .replacingOccurrences(of: "\"", with: "&quot;")
}
