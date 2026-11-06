import Foundation
import ImageIO
import Vision
import WebKit

/// The trusted page sends only the small local inference frame. Vision never
/// receives account data and the application never uploads inference frames.
final class CameraVision: NSObject, WKScriptMessageHandlerWithReply {
    private let queue = DispatchQueue(label: "space.auraoff.desktop.vision", qos: .userInitiated)
    private var busy = false

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        let model = AppModel.shared
        guard model.unlocked, message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url, model.isTrustedOrigin(url),
              let payload = message.body as? [String: Any],
              let jpeg = payload["jpeg"] as? String, jpeg.utf8.count <= 450_000,
              let data = Data(base64Encoded: jpeg) else {
            replyHandler(nil, "Кадр камеры не принят")
            return
        }
        guard !busy else {
            replyHandler(["skipped": true], nil)
            return
        }
        let matte = payload["matte"] as? String ?? "balanced"
        let segment = payload["segment"] as? Bool ?? false
        let landmarks = payload["face"] as? Bool ?? false
        busy = true
        queue.async {
            let result = Result { try Self.analyze(data, matte: matte, segment: segment, landmarks: landmarks) }
            DispatchQueue.main.async {
                self.busy = false
                switch result {
                case .success(let value): replyHandler(value, nil)
                case .failure: replyHandler(nil, "Apple Vision не обработал кадр")
                }
            }
        }
    }

    private static func analyze(
        _ data: Data, matte: String, segment: Bool, landmarks: Bool
    ) throws -> [String: Any] {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceThumbnailMaxPixelSize: 448,
              ] as CFDictionary) else { throw CocoaError(.fileReadCorruptFile) }

        let person = VNGeneratePersonSegmentationRequest()
        person.qualityLevel = matte == "detail" ? .balanced : .fast
        person.outputPixelFormat = kCVPixelFormatType_OneComponent8
        let face = VNDetectFaceLandmarksRequest()
        var requests: [VNRequest] = []
        if segment { requests.append(person) }
        if landmarks { requests.append(face) }
        try VNImageRequestHandler(cgImage: image, orientation: .up).perform(requests)

        var result: [String: Any] = [:]
        if segment, let buffer = person.results?.first?.pixelBuffer {
            CVPixelBufferLockBaseAddress(buffer, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
            if let base = CVPixelBufferGetBaseAddress(buffer) {
                let width = CVPixelBufferGetWidth(buffer)
                let height = CVPixelBufferGetHeight(buffer)
                let stride = CVPixelBufferGetBytesPerRow(buffer)
                var pixels = Data(capacity: width * height)
                for row in 0..<height {
                    let bytes = base.advanced(by: row * stride).assumingMemoryBound(to: UInt8.self)
                    pixels.append(bytes, count: width)
                }
                result["alpha"] = pixels.base64EncodedString()
                result["width"] = width
                result["height"] = height
            }
        }
        if landmarks, let observation = face.results?.max(by: {
            $0.boundingBox.width * $0.boundingBox.height < $1.boundingBox.width * $1.boundingBox.height
        }), let left = observation.landmarks?.leftEye, let right = observation.landmarks?.rightEye {
            let box = observation.boundingBox
            result["eyes"] = [left, right].map { region in
                let points = region.normalizedPoints
                let sum = points.reduce(CGPoint.zero) { CGPoint(x: $0.x + $1.x, y: $0.y + $1.y) }
                let count = CGFloat(max(1, points.count))
                return [
                    box.minX + sum.x / count * box.width,
                    1 - (box.minY + sum.y / count * box.height),
                ]
            }
        }
        return result
    }
}
