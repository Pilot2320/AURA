import AppKit
import AuraCore
import Foundation
import ImageIO
import UniformTypeIdentifiers

enum StudioResources {
    private static let desktop = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent()

    private static func read(_ name: String, from source: String) -> String {
        let local = desktop.appendingPathComponent(source).appendingPathComponent(name)
        let bundled = Bundle.main.resourceURL?.appendingPathComponent("Studio").appendingPathComponent(name)
        for url in [bundled, local].compactMap({ $0 }) {
            if let source = try? String(contentsOf: url, encoding: .utf8) { return source }
        }
        Log.error("Ресурс студии не найден: \(name)")
        return ""
    }

    private static func shared(_ name: String) -> String { read(name, from: "windows/Streaming") }
    private static func mac(_ name: String) -> String { read(name, from: "mac/Web") }

    private static let catalog = (try? JSONSerialization.jsonObject(
        with: Data(shared("assets/catalog.json").utf8)
    )) as? [String: Any] ?? [:]

    private static func identifiers(_ group: String) -> Set<String> {
        Set((catalog[group] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String })
    }

    static let backgrounds = identifiers("backgrounds")
    static let masks = identifiers("masks")

    static func normalize(_ studio: StudioSettings, hasImage: Bool) -> StudioSettings {
        studio.normalized(backgrounds: backgrounds, masks: masks, hasImage: hasImage)
    }

    static var statusScript: String { mac("status.js") }

    private static func configuration(_ settings: Settings) -> String {
        var studio = normalize(settings.studio, hasImage: !settings.studioImage.isEmpty)
        studio.capture.echoCancellation = settings.echoCancellation
        studio.capture.autoGainControl = settings.autoGain
        studio.noiseSuppression = settings.noiseSuppression
        guard let data = try? JSONEncoder().encode(studio),
              let options = String(data: data, encoding: .utf8) else { return "" }

        return options
    }

    static func syncScript(settings: Settings) -> String {
        """
        window.__AURA_STREAMING?.setBackgroundImage(\(JSValue.string(settings.studioImage)));
        window.__AURA_STREAMING?.configure(\(configuration(settings)));
        window.__AURA_STUDIO?.setImageAvailable(\(!settings.studioImage.isEmpty));
        """
    }

    static func script(settings: Settings) -> String {
        [
            "window.__AURA_STREAMING_BOOT=\(configuration(settings));",
            "window.__AURA_STREAMING_IMAGE=\(JSValue.string(settings.studioImage));",
            "window.__AURA_STUDIO_HAS_IMAGE=\(!settings.studioImage.isEmpty);",
            "window.__AURA_STUDIO_MARKUP=\(JSValue.string(shared("studio.html")));",
            "window.__AURA_STUDIO_ASSETS=\(JSValue.object(["catalog": catalog, "css": shared("assets/studio.css")]));",
            shared("assets/effects.js"),
            shared("diagnostics.js"),
            mac("display.js"),
            mac("camera-effects.js"),
            shared("camera.js"),
            mac("audio.js").replacingOccurrences(of: "/* __AURA_AUDIO_PROCESSORS__ */", with: shared("assets/audio-gate.js")),
            shared("voice-studio.js"),
            shared("streaming-tools.js"),
            shared("studio.js"),
            shared("theme-sync.js"),
        ].joined(separator: "\n;\n")
    }

    static func backgroundImage(at url: URL) throws -> String {
        let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        guard (1...12 * 1024 * 1024).contains(size),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let type = CGImageSourceGetType(source) as String?,
              [UTType.png.identifier, UTType.jpeg.identifier].contains(type),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceThumbnailMaxPixelSize: 1920,
                kCGImageSourceCreateThumbnailWithTransform: true,
              ] as CFDictionary) else {
            throw BridgeFailure("Не удалось прочитать изображение PNG или JPEG")
        }
        let data = NSMutableData()
        guard let output = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else {
            throw BridgeFailure("Не удалось подготовить фон")
        }
        CGImageDestinationAddImage(output, image, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
        guard CGImageDestinationFinalize(output) else { throw BridgeFailure("Не удалось сохранить фон") }
        return "data:image/jpeg;base64," + data.base64EncodedString()
    }
}
