import Foundation

enum BridgeFiles {
    static func text(_ name: String) -> String {
        if let url = Bundle.main.url(forResource: (name as NSString).deletingPathExtension, withExtension: (name as NSString).pathExtension),
           let value = try? String(contentsOf: url, encoding: .utf8), !value.isEmpty {
            return value
        }
        let dev = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("bridge")
            .appendingPathComponent(name)
        if let value = try? String(contentsOf: dev, encoding: .utf8) { return value }
        Log.error("Не найден файл моста \(name)")
        return ""
    }
}

enum JSValue {
    static func string(_ value: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [value]),
              var text = String(data: data, encoding: .utf8) else { return "\"\"" }
        if text.first == "[" { text.removeFirst() }
        if text.last == "]" { text.removeLast() }
        return text
    }

    static func object(_ value: Any) -> String {
        guard JSONSerialization.isValidJSONObject(value),
              let data = try? JSONSerialization.data(withJSONObject: value),
              let text = String(data: data, encoding: .utf8) else { return "null" }
        return text
    }
}

struct BridgeMessage {
    var id: String
    var method: String
    var params: [String: Any]

    static func parse(_ body: Any) -> BridgeMessage? {
        guard let dict = body as? [String: Any], let method = dict["method"] as? String else { return nil }
        let id: String
        if let string = dict["id"] as? String { id = string }
        else if let number = dict["id"] as? NSNumber { id = number.stringValue }
        else { return nil }
        return BridgeMessage(id: id, method: method, params: dict["params"] as? [String: Any] ?? [:])
    }

    func string(_ key: String) -> String {
        if let value = params[key] as? String { return value }
        if let value = params[key] as? NSNumber { return value.stringValue }
        return ""
    }

    func int(_ key: String) -> Int {
        if let value = params[key] as? Int { return value }
        if let value = params[key] as? NSNumber { return value.intValue }
        if let value = params[key] as? String, let parsed = Int(value) { return parsed }
        return 0
    }

    func double(_ key: String) -> Double? {
        if let value = params[key] as? Double { return value }
        if let value = params[key] as? NSNumber { return value.doubleValue }
        return nil
    }
}

func clip(_ text: String, _ limit: Int) -> String {
    let clean = text.replacingOccurrences(of: "\u{0000}", with: "")
    if clean.count <= limit { return clean }
    return String(clean.prefix(limit))
}
