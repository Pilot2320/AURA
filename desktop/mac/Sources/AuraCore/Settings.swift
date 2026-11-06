import Foundation

public enum AppVersion {
    public static let current = "2.0.0"
    public static let defaultServer = "https://auraoff.space"
    public static let defaultUpdateManifest = "https://auraoff.space/desktop/updates/current"
}

public enum InputMode: String, Codable, Equatable, Sendable {
    case voiceActivity
    case pushToTalk
}

public enum GraphicsQuality: String, Codable, Equatable, Sendable {
    case full
    case balanced
    case primitive

    public static func parse(_ raw: String) -> GraphicsQuality {
        switch raw {
        case "balanced": return .balanced
        case "primitive": return .primitive
        default: return .full
        }
    }
}

public struct Shortcut: Codable, Equatable, Sendable {
    public var key: String
    public var command: Bool
    public var shift: Bool
    public var option: Bool
    public var control: Bool

    public init(key: String, command: Bool = false, shift: Bool = false, option: Bool = false, control: Bool = false) {
        self.key = key
        self.command = command
        self.shift = shift
        self.option = option
        self.control = control
    }

    public static let unbound = Shortcut(key: "")

    public var isBound: Bool { !key.isEmpty }

    public static func decodeLoose(from decoder: Decoder) -> Shortcut {
        guard let container = try? decoder.container(keyedBy: CodingKeys.self) else { return .unbound }
        return Shortcut(
            key: (try? container.decode(String.self, forKey: .key)) ?? "",
            command: (try? container.decode(Bool.self, forKey: .command)) ?? false,
            shift: (try? container.decode(Bool.self, forKey: .shift)) ?? false,
            option: (try? container.decode(Bool.self, forKey: .option)) ?? false,
            control: (try? container.decode(Bool.self, forKey: .control)) ?? false
        )
    }
}

public struct Settings: Codable, Equatable, Sendable {
    public var studio = StudioSettings()
    public var studioImage = ""
    public var schema: Int
    public var serverUrl: String
    public var launchAtLogin: Bool
    public var closeToTray: Bool
    public var startMinimized: Bool
    public var notifyEnabled: Bool
    public var notifySound: Bool
    public var notifyOnlyWhenHidden: Bool
    public var doNotDisturb: Bool
    public var microphoneName: String
    public var speakerName: String
    public var cameraName: String
    public var echoCancellation: Bool
    public var noiseSuppression: Bool
    public var autoGain: Bool
    public var captureSurface: String
    public var captureTargetName: String
    public var inputMode: InputMode
    public var pushToTalkEnabled: Bool
    public var pushToTalkShortcut: Shortcut
    public var globalMuteEnabled: Bool
    public var muteShortcut: Shortcut
    public var globalDeafenEnabled: Bool
    public var deafenShortcut: Shortcut
    public var mediaKeysMute: Bool
    public var gamepadPushToTalk: Bool
    public var spellcheck: Bool
    public var zoom: Double
    public var alwaysOnTop: Bool
    public var hardwareAcceleration: Bool
    public var graphics: GraphicsQuality
    public var developerTools: Bool
    public var updateManifestUrl: String
    public var downloadDirectory: String
    public var windowX: Double?
    public var windowY: Double?
    public var windowWidth: Double?
    public var windowHeight: Double?
    public var windowMaximized: Bool
    public var lockEnabled: Bool
    public var lockAfterMinutes: Int
    public var hideFromCapture: Bool
    public var clearClipboard: Bool
    public var clipboardSeconds: Int

    public init() {
        schema = 1
        serverUrl = AppVersion.defaultServer
        launchAtLogin = false
        closeToTray = true
        startMinimized = false
        notifyEnabled = true
        notifySound = true
        notifyOnlyWhenHidden = true
        doNotDisturb = false
        microphoneName = ""
        speakerName = ""
        cameraName = ""
        echoCancellation = true
        noiseSuppression = true
        autoGain = true
        captureSurface = ""
        captureTargetName = ""
        inputMode = .voiceActivity
        pushToTalkEnabled = false
        pushToTalkShortcut = Shortcut(key: "V")
        globalMuteEnabled = true
        muteShortcut = Shortcut(key: "M", command: true, shift: true)
        globalDeafenEnabled = true
        deafenShortcut = Shortcut(key: "D", command: true, shift: true)
        mediaKeysMute = false
        gamepadPushToTalk = false
        spellcheck = true
        zoom = 1
        alwaysOnTop = false
        hardwareAcceleration = true
        graphics = .full
        developerTools = false
        updateManifestUrl = AppVersion.defaultUpdateManifest
        downloadDirectory = ""
        windowX = nil
        windowY = nil
        windowWidth = nil
        windowHeight = nil
        windowMaximized = false
        lockEnabled = false
        lockAfterMinutes = 0
        hideFromCapture = false
        clearClipboard = false
        clipboardSeconds = 20
    }

    private enum CodingKeys: String, CodingKey {
        case studio, studioImage
        case schema, serverUrl, launchAtLogin, closeToTray, startMinimized
        case notifyEnabled, notifySound, notifyOnlyWhenHidden, doNotDisturb
        case microphoneName, speakerName, cameraName, inputMode
        case echoCancellation, noiseSuppression, autoGain, captureSurface, captureTargetName
        case pushToTalkEnabled, pushToTalkShortcut
        case globalMuteEnabled, muteShortcut, globalDeafenEnabled, deafenShortcut
        case mediaKeysMute, gamepadPushToTalk, spellcheck, zoom, alwaysOnTop
        case hardwareAcceleration, graphics, developerTools, updateManifestUrl, downloadDirectory
        case windowX, windowY, windowWidth, windowHeight, windowMaximized
        case lockEnabled, lockAfterMinutes, hideFromCapture, clearClipboard, clipboardSeconds
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        func bool(_ key: CodingKeys, _ fallback: Bool) -> Bool {
            (try? c.decode(Bool.self, forKey: key)) ?? fallback
        }
        func string(_ key: CodingKeys, _ fallback: String) -> String {
            (try? c.decode(String.self, forKey: key)) ?? fallback
        }
        let defaults = Settings()
        studio = (try? c.decode(StudioSettings.self, forKey: .studio)) ?? defaults.studio
        studioImage = string(.studioImage, "")
        schema = (try? c.decode(Int.self, forKey: .schema)) ?? 1
        serverUrl = string(.serverUrl, defaults.serverUrl)
        launchAtLogin = bool(.launchAtLogin, defaults.launchAtLogin)
        closeToTray = bool(.closeToTray, defaults.closeToTray)
        startMinimized = bool(.startMinimized, defaults.startMinimized)
        notifyEnabled = bool(.notifyEnabled, defaults.notifyEnabled)
        notifySound = bool(.notifySound, defaults.notifySound)
        notifyOnlyWhenHidden = bool(.notifyOnlyWhenHidden, defaults.notifyOnlyWhenHidden)
        doNotDisturb = bool(.doNotDisturb, defaults.doNotDisturb)
        microphoneName = string(.microphoneName, "")
        speakerName = string(.speakerName, "")
        cameraName = string(.cameraName, "")
        echoCancellation = bool(.echoCancellation, true)
        noiseSuppression = bool(.noiseSuppression, true)
        autoGain = bool(.autoGain, true)
        captureSurface = Self.allowedSurface(string(.captureSurface, ""))
        captureTargetName = string(.captureTargetName, "")
        inputMode = (try? c.decode(InputMode.self, forKey: .inputMode)) ?? .voiceActivity
        pushToTalkEnabled = bool(.pushToTalkEnabled, false)
        pushToTalkShortcut = (try? c.decode(Shortcut.self, forKey: .pushToTalkShortcut)) ?? defaults.pushToTalkShortcut
        globalMuteEnabled = bool(.globalMuteEnabled, true)
        muteShortcut = (try? c.decode(Shortcut.self, forKey: .muteShortcut)) ?? defaults.muteShortcut
        globalDeafenEnabled = bool(.globalDeafenEnabled, true)
        deafenShortcut = (try? c.decode(Shortcut.self, forKey: .deafenShortcut)) ?? defaults.deafenShortcut
        mediaKeysMute = bool(.mediaKeysMute, false)
        graphics = GraphicsQuality.parse(string(.graphics, "full"))
        developerTools = bool(.developerTools, false)
        gamepadPushToTalk = bool(.gamepadPushToTalk, false)
        spellcheck = bool(.spellcheck, true)
        zoom = (try? c.decode(Double.self, forKey: .zoom)) ?? 1
        alwaysOnTop = bool(.alwaysOnTop, false)
        hardwareAcceleration = bool(.hardwareAcceleration, true)
        updateManifestUrl = string(.updateManifestUrl, defaults.updateManifestUrl)
        downloadDirectory = string(.downloadDirectory, "")
        windowX = try? c.decode(Double.self, forKey: .windowX)
        windowY = try? c.decode(Double.self, forKey: .windowY)
        windowWidth = try? c.decode(Double.self, forKey: .windowWidth)
        windowHeight = try? c.decode(Double.self, forKey: .windowHeight)
        windowMaximized = bool(.windowMaximized, false)
        lockEnabled = bool(.lockEnabled, false)
        lockAfterMinutes = (try? c.decode(Int.self, forKey: .lockAfterMinutes)) ?? 0
        hideFromCapture = bool(.hideFromCapture, false)
        clearClipboard = bool(.clearClipboard, false)
        clipboardSeconds = (try? c.decode(Int.self, forKey: .clipboardSeconds)) ?? 20
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(studio, forKey: .studio)
        try c.encode(studioImage, forKey: .studioImage)
        try c.encode(schema, forKey: .schema)
        try c.encode(serverUrl, forKey: .serverUrl)
        try c.encode(launchAtLogin, forKey: .launchAtLogin)
        try c.encode(closeToTray, forKey: .closeToTray)
        try c.encode(startMinimized, forKey: .startMinimized)
        try c.encode(notifyEnabled, forKey: .notifyEnabled)
        try c.encode(notifySound, forKey: .notifySound)
        try c.encode(notifyOnlyWhenHidden, forKey: .notifyOnlyWhenHidden)
        try c.encode(doNotDisturb, forKey: .doNotDisturb)
        try c.encode(microphoneName, forKey: .microphoneName)
        try c.encode(speakerName, forKey: .speakerName)
        try c.encode(cameraName, forKey: .cameraName)
        try c.encode(echoCancellation, forKey: .echoCancellation)
        try c.encode(noiseSuppression, forKey: .noiseSuppression)
        try c.encode(autoGain, forKey: .autoGain)
        try c.encode(captureSurface, forKey: .captureSurface)
        try c.encode(captureTargetName, forKey: .captureTargetName)
        try c.encode(inputMode, forKey: .inputMode)
        try c.encode(pushToTalkEnabled, forKey: .pushToTalkEnabled)
        try c.encode(pushToTalkShortcut, forKey: .pushToTalkShortcut)
        try c.encode(globalMuteEnabled, forKey: .globalMuteEnabled)
        try c.encode(muteShortcut, forKey: .muteShortcut)
        try c.encode(globalDeafenEnabled, forKey: .globalDeafenEnabled)
        try c.encode(deafenShortcut, forKey: .deafenShortcut)
        try c.encode(mediaKeysMute, forKey: .mediaKeysMute)
        try c.encode(gamepadPushToTalk, forKey: .gamepadPushToTalk)
        try c.encode(spellcheck, forKey: .spellcheck)
        try c.encode(zoom, forKey: .zoom)
        try c.encode(alwaysOnTop, forKey: .alwaysOnTop)
        try c.encode(hardwareAcceleration, forKey: .hardwareAcceleration)
        try c.encode(graphics, forKey: .graphics)
        try c.encode(developerTools, forKey: .developerTools)
        try c.encode(updateManifestUrl, forKey: .updateManifestUrl)
        try c.encode(downloadDirectory, forKey: .downloadDirectory)
        try c.encodeIfPresent(windowX, forKey: .windowX)
        try c.encodeIfPresent(windowY, forKey: .windowY)
        try c.encodeIfPresent(windowWidth, forKey: .windowWidth)
        try c.encodeIfPresent(windowHeight, forKey: .windowHeight)
        try c.encode(windowMaximized, forKey: .windowMaximized)
        try c.encode(lockEnabled, forKey: .lockEnabled)
        try c.encode(lockAfterMinutes, forKey: .lockAfterMinutes)
        try c.encode(hideFromCapture, forKey: .hideFromCapture)
        try c.encode(clearClipboard, forKey: .clearClipboard)
        try c.encode(clipboardSeconds, forKey: .clipboardSeconds)
    }

    /// Поля, которые веб-страница имеет право менять. Остальное остаётся как было.
    public static let pageEditable: Set<String> = [
        "microphoneName", "speakerName", "cameraName", "inputMode", "notifyEnabled", "doNotDisturb",
        "echoCancellation", "noiseSuppression", "autoGain", "captureSurface", "captureTargetName",
    ]

    public static func allowedSurface(_ value: String) -> String {
        switch value {
        case "", "monitor", "window", "browser": return value
        default: return ""
        }
    }

    public mutating func applyPagePatch(_ patch: [String: Any]) {
        for (key, value) in patch where Settings.pageEditable.contains(key) {
            switch key {
            case "microphoneName": microphoneName = stringValue(value)
            case "speakerName": speakerName = stringValue(value)
            case "cameraName": cameraName = stringValue(value)
            case "echoCancellation": echoCancellation = boolValue(value, echoCancellation)
            case "noiseSuppression": noiseSuppression = boolValue(value, noiseSuppression)
            case "autoGain": autoGain = boolValue(value, autoGain)
            case "captureSurface": captureSurface = Settings.allowedSurface(stringValue(value))
            case "captureTargetName": captureTargetName = stringValue(value)
            case "inputMode":
                if let mode = InputMode(rawValue: stringValue(value)) { inputMode = mode }
            case "notifyEnabled": notifyEnabled = boolValue(value, notifyEnabled)
            case "doNotDisturb": doNotDisturb = boolValue(value, doNotDisturb)
            default: break
            }
        }
    }

    public var serverURL: URL {
        if let url = URL(string: serverUrl.trimmingCharacters(in: .whitespacesAndNewlines)),
           let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme),
           let host = url.host, !host.isEmpty, url.user == nil, url.password == nil {
            return url
        }
        return URL(string: AppVersion.defaultServer)!
    }

    /// То, что можно отдать странице. Пути, клавиши, адрес обновлений и геометрия окна сюда не входят.
    public func pageFields() -> [String: Any] {
        [
            "microphoneName": microphoneName,
            "speakerName": speakerName,
            "cameraName": cameraName,
            "echoCancellation": echoCancellation,
            "noiseSuppression": noiseSuppression,
            "autoGain": autoGain,
            "captureSurface": captureSurface,
            "captureTargetName": captureTargetName,
            "inputMode": inputMode.rawValue,
            "notifyEnabled": notifyEnabled,
            "doNotDisturb": doNotDisturb,
            "spellcheck": spellcheck,
            "graphics": graphics.rawValue,
        ]
    }
}

private func stringValue(_ value: Any) -> String {
    if let s = value as? String { return s }
    if value is NSNull { return "" }
    return String(describing: value)
}

private func boolValue(_ value: Any, _ fallback: Bool) -> Bool {
    if let b = value as? Bool { return b }
    if let n = value as? NSNumber { return n.boolValue }
    return fallback
}

public enum SettingsStore {
    public static func fileURL(base: URL = defaultDirectory()) -> URL {
        base.appendingPathComponent("settings.json")
    }

    public static func defaultDirectory() -> URL {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory())
        return appSupport.appendingPathComponent("AURA", isDirectory: true)
    }

    public static func load(from url: URL = fileURL()) -> Settings {
        guard let data = try? Data(contentsOf: url) else { return Settings() }
        return (try? JSONDecoder().decode(Settings.self, from: data)) ?? Settings()
    }

    public static func save(_ settings: Settings, to url: URL = fileURL()) throws {
        let directory = url.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(settings)
        let temporary = directory.appendingPathComponent(url.lastPathComponent + ".tmp")
        try data.write(to: temporary, options: .atomic)
        _ = try FileManager.default.replaceItemAt(url, withItemAt: temporary)
    }
}
