import Foundation

public enum DeepLink {
    /// Превращает aura:// и ссылку на сам сервер в адрес, который нужно открыть в окне.
    /// Чужие http(s)-адреса возвращают nil: их открывает системный браузер.
    public static func resolve(_ url: URL, serverBase: URL) -> URL? {
        guard let scheme = url.scheme?.lowercased() else { return nil }
        if scheme == "aura" {
            let path = auraPath(url)
            return join(serverBase, path: path, query: url.query)
        }
        if scheme == "http" || scheme == "https" {
            guard let host = url.host?.lowercased(), isInternalHost(host, server: serverBase) else { return nil }
            return url
        }
        return nil
    }

    public static func isInternal(_ url: URL, serverBase: URL) -> Bool {
        resolve(url, serverBase: serverBase) != nil
    }

    private static func auraPath(_ url: URL) -> String {
        let host = url.host ?? ""
        let path = url.path
        if host.isEmpty { return path.isEmpty ? "/" : path }
        if path.isEmpty || path == "/" { return "/" + host }
        return "/" + host + (path.hasPrefix("/") ? path : "/" + path)
    }

    private static func isInternalHost(_ host: String, server: URL) -> Bool {
        let serverHost = server.host?.lowercased() ?? ""
        if host == serverHost { return true }
        if host == "auraoff.space" || host == "www.auraoff.space" { return true }
        return false
    }

    private static func join(_ base: URL, path: String, query: String?) -> URL? {
        guard var components = URLComponents(url: base, resolvingAgainstBaseURL: false) else { return nil }
        let clean = path.hasPrefix("/") ? path : "/" + path
        components.path = clean.isEmpty ? "/" : clean
        components.query = query
        components.fragment = nil
        return components.url
    }
}
