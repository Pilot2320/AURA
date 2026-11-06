import Foundation

public struct Semver: Comparable, Equatable, Sendable {
    public var major: Int
    public var minor: Int
    public var patch: Int
    public var prerelease: String

    public init(major: Int, minor: Int, patch: Int, prerelease: String = "") {
        self.major = major
        self.minor = minor
        self.patch = patch
        self.prerelease = prerelease
    }

    public static func parse(_ raw: String) -> Semver? {
        var text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.lowercased().hasPrefix("v") { text.removeFirst() }
        let parts = text.split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
        let numbers = parts[0].split(separator: ".")
        guard numbers.count >= 1, numbers.count <= 3 else { return nil }
        func number(at index: Int) -> Int? {
            guard index < numbers.count else { return 0 }
            return Int(numbers[index])
        }
        guard let major = number(at: 0), let minor = number(at: 1), let patch = number(at: 2) else { return nil }
        let pre = parts.count > 1 ? String(parts[1]) : ""
        return Semver(major: major, minor: minor, patch: patch, prerelease: pre)
    }

    public static func < (lhs: Semver, rhs: Semver) -> Bool {
        if lhs.major != rhs.major { return lhs.major < rhs.major }
        if lhs.minor != rhs.minor { return lhs.minor < rhs.minor }
        if lhs.patch != rhs.patch { return lhs.patch < rhs.patch }
        if lhs.prerelease == rhs.prerelease { return false }
        if lhs.prerelease.isEmpty { return false }
        if rhs.prerelease.isEmpty { return true }
        return lhs.prerelease < rhs.prerelease
    }
}

public struct UpdateAsset: Codable, Equatable, Sendable {
    public var url: String
    public init(url: String) { self.url = url }
}

public struct UpdateManifest: Codable, Equatable, Sendable {
    public var version: String
    public var notes: String?
    public var platforms: [String: UpdateAsset]

    public init(version: String, notes: String? = nil, platforms: [String: UpdateAsset]) {
        self.version = version
        self.notes = notes
        self.platforms = platforms
    }
}

public struct UpdateOffer: Equatable, Sendable {
    public var version: String
    public var notes: String
    public var url: String
    public var platform: String

    public init(version: String, notes: String, url: String, platform: String) {
        self.version = version
        self.notes = notes
        self.url = url
        self.platform = platform
    }
}

public enum UpdateCheck {
    public static func newerAsset(current: String, manifest: UpdateManifest, platform: String) -> UpdateAsset? {
        guard let have = Semver.parse(current), let next = Semver.parse(manifest.version), have < next else { return nil }
        return manifest.platforms[platform]
    }

    public static func platformKey(os: String, arch: String) -> String {
        os + "-" + arch
    }

    public static func currentURL(manifestURL: String, platform: String) -> URL? {
        guard var components = URLComponents(string: manifestURL) else { return nil }
        guard components.path.hasSuffix("/current") else { return components.url }
        return withPlatform(&components, platform: platform)
    }

    /// Адрес ленты рядом с проверкой: `/desktop/updates/current` → `/desktop/updates/feed`.
    /// Старый `update.json` тоже смотрит на `/desktop/updates/feed` того же сервера.
    public static func feedURL(manifestURL: String, platform: String) -> URL? {
        guard var components = URLComponents(string: manifestURL) else { return nil }
        if components.path.hasSuffix("/current") {
            components.path.removeLast("/current".count)
            components.path += "/feed"
        } else if components.path.hasSuffix("/update.json") {
            components.path = "/desktop/updates/feed"
        } else if !components.path.hasSuffix("/feed") {
            return nil
        }
        return withPlatform(&components, platform: platform)
    }

    private static func withPlatform(_ components: inout URLComponents, platform: String) -> URL? {
        var items = components.queryItems ?? []
        items.removeAll { $0.name == "platform" }
        items.append(URLQueryItem(name: "platform", value: platform))
        components.queryItems = items
        return components.url
    }

    /// Понимает и будущий ответ сервиса, и старый файл update.json, и одно событие ленты.
    public static func offer(from data: Data, current: String, platform: String) -> UpdateOffer? {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return offer(from: json, current: current, platform: platform)
    }

    public static func offer(from json: [String: Any], current: String, platform: String) -> UpdateOffer? {
        if let update = json["update"] as? [String: Any], let offer = directOffer(update, current: current, platform: platform) {
            return offer
        }
        if let offer = directOffer(json, current: current, platform: platform) {
            return offer
        }
        guard let version = json["version"] as? String,
              let platforms = json["platforms"] as? [String: Any],
              let asset = platforms[platform] as? [String: Any],
              let url = asset["url"] as? String,
              !url.isEmpty,
              isNewer(version, than: current) else { return nil }
        let notes = json["notes"] as? String ?? ""
        return UpdateOffer(version: version, notes: notes, url: url, platform: platform)
    }

    private static func directOffer(_ json: [String: Any], current: String, platform: String) -> UpdateOffer? {
        guard let version = json["version"] as? String,
              let url = json["url"] as? String,
              !url.isEmpty,
              isNewer(version, than: current) else { return nil }
        if let announced = json["platform"] as? String, !announced.isEmpty, announced != platform {
            return nil
        }
        return UpdateOffer(version: version, notes: json["notes"] as? String ?? "", url: url, platform: platform)
    }

    private static func isNewer(_ version: String, than current: String) -> Bool {
        guard let have = Semver.parse(current), let next = Semver.parse(version) else { return false }
        return have < next
    }
}
