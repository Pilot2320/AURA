import AppKit
import CoreImage
import CoreMedia
import ScreenCaptureKit
import WebKit

final class DisplayCapture: NSObject, WKScriptMessageHandlerWithReply, SCContentSharingPickerObserver, SCStreamOutput, SCStreamDelegate {
    private let picker = SCContentSharingPicker.shared
    private let queue = DispatchQueue(label: "space.auraoff.desktop.display", qos: .userInitiated)
    private let context = CIContext()
    private let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
    private let frameSlot = DispatchSemaphore(value: 1)
    private let audioSlot = DispatchSemaphore(value: 3)
    private weak var webView: WKWebView?
    private var stream: SCStream?
    private var reply: ((Any?, String?) -> Void)?
    private var wantsAudio = false
    private var fps: Int32 = 24

    func attach(_ view: WKWebView) { webView = view }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        let model = AppModel.shared
        guard model.unlocked, message.webView === webView, message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url, model.isTrustedOrigin(url),
              let body = message.body as? [String: Any] else {
            replyHandler(nil, "Источник демонстрации не принят")
            return
        }
        if body["action"] as? String == "stop" {
            stop()
            replyHandler(nil, nil)
            return
        }
        guard body["action"] as? String == "start", stream == nil, reply == nil else {
            replyHandler(nil, "Демонстрация уже открыта")
            return
        }
        reply = replyHandler
        wantsAudio = body["audio"] as? Bool ?? false
        fps = Int32(min(30, max(5, body["fps"] as? Int ?? 24)))
        var configuration = SCContentSharingPickerConfiguration()
        configuration.allowedPickerModes = [.singleWindow, .singleDisplay]
        configuration.allowsChangingSelectedContent = false
        if model.settings.hideFromCapture, let bundle = Bundle.main.bundleIdentifier {
            configuration.excludedBundleIDs = [bundle]
        }
        picker.defaultConfiguration = configuration
        picker.maximumStreamCount = 1
        picker.add(self)
        picker.isActive = true
        switch body["surface"] as? String {
        case "monitor": picker.present(using: .display)
        case "window": picker.present(using: .window)
        default: picker.present()
        }
    }

    func stop(_ reason: String = "Демонстрация завершена") {
        let active = stream
        guard reply != nil || active != nil else { return }
        stream = nil
        reply?(nil, reason)
        reply = nil
        picker.remove(self)
        picker.isActive = false
        AppModel.shared.screenSharing = false
        webView?.evaluateJavaScript("window.__AURA_MAC_DISPLAY?.ended()")
        if let active {
            active.stopCapture { _ in }
        }
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker, didCancelFor stream: SCStream?) {
        DispatchQueue.main.async { self.stop("Выбор экрана отменён") }
    }

    func contentSharingPickerStartDidFailWithError(_ error: any Error) {
        DispatchQueue.main.async { self.stop(error.localizedDescription) }
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker, didUpdateWith filter: SCContentFilter, for stream: SCStream?) {
        DispatchQueue.main.async {
            guard self.reply != nil, self.stream == nil else { return }
            self.start(filter)
        }
    }

    private func start(_ filter: SCContentFilter) {
        let config = SCStreamConfiguration()
        let width = filter.contentRect.width * CGFloat(filter.pointPixelScale)
        let height = filter.contentRect.height * CGFloat(filter.pointPixelScale)
        let scale = min(1, 1920 / max(1, width), 1080 / max(1, height))
        config.width = max(2, Int(width * scale) / 2 * 2)
        config.height = max(2, Int(height * scale) / 2 * 2)
        config.minimumFrameInterval = CMTime(value: 1, timescale: fps)
        config.queueDepth = 3
        config.showsCursor = true
        config.pixelFormat = kCVPixelFormatType_32BGRA
        config.capturesAudio = wantsAudio
        config.excludesCurrentProcessAudio = true
        config.sampleRate = 48_000
        config.channelCount = 2
        let active = SCStream(filter: filter, configuration: config, delegate: self)
        stream = active
        do {
            try active.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
            if wantsAudio { try active.addStreamOutput(self, type: .audio, sampleHandlerQueue: queue) }
        } catch {
            stop(error.localizedDescription)
            return
        }
        active.startCapture { error in
            DispatchQueue.main.async {
                guard self.stream === active else {
                    active.stopCapture { _ in }
                    return
                }
                if let error {
                    self.stop(error.localizedDescription)
                } else {
                    AppModel.shared.screenSharing = true
                    self.reply?([
                        "width": config.width, "height": config.height, "fps": self.fps,
                        "surface": filter.style == .display ? "monitor" : "window",
                    ], nil)
                    self.reply = nil
                }
            }
        }
    }

    func stream(_ stream: SCStream, didStopWithError error: any Error) {
        DispatchQueue.main.async {
            guard self.stream === stream else { return }
            self.stop(error.localizedDescription)
        }
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer buffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard buffer.isValid, CMSampleBufferDataIsReady(buffer) else { return }
        if type == .screen {
            guard let image = buffer.imageBuffer,
                  let attachments = CMSampleBufferGetSampleAttachmentsArray(buffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
                  attachments.first?[.status] as? Int == SCFrameStatus.complete.rawValue,
                  frameSlot.wait(timeout: .now()) == .success else { return }
            guard let jpeg = context.jpegRepresentation(of: CIImage(cvPixelBuffer: image), colorSpace: colorSpace) else {
                frameSlot.signal()
                return
            }
            send("frame", arguments: ["jpeg": jpeg.base64EncodedString()], slot: frameSlot, stream: stream)
        } else if type == .audio, audioSlot.wait(timeout: .now()) == .success {
            guard let format = buffer.formatDescription?.audioStreamBasicDescription,
                  format.mFormatFlags & kAudioFormatFlagIsFloat != 0, format.mBitsPerChannel == 32,
                  let samples = try? buffer.withAudioBufferList(body: { buffers, _ in
                      buffers.compactMap { item in
                          item.mData.map { Data(bytes: $0, count: Int(item.mDataByteSize)).base64EncodedString() }
                      }
                  }), !samples.isEmpty else {
                audioSlot.signal()
                return
            }
            send("audio", arguments: [
                "channels": samples, "rate": format.mSampleRate, "count": Int(format.mChannelsPerFrame),
            ], slot: audioSlot, stream: stream)
        }
    }

    private func send(_ method: String, arguments: [String: Any], slot: DispatchSemaphore, stream: SCStream) {
        DispatchQueue.main.async {
            guard self.stream === stream, self.reply == nil,
                  AppModel.shared.unlocked, let webView = self.webView,
                  let url = webView.url, AppModel.shared.isTrustedOrigin(url) else {
                slot.signal()
                return
            }
            webView.callAsyncJavaScript(
                "await window.__AURA_MAC_DISPLAY?.[method](payload)",
                arguments: ["method": method, "payload": arguments], in: nil, in: .page
            ) { _ in slot.signal() }
        }
    }
}
