import AuraCore
import Foundation
import Security

enum KeychainVault {
    private static let service = "space.auraoff.desktop"
    private static let account = "vault-key"

    /// Ключ лежит в файле с правами только владельца, не в связке «Вход».
    /// Связка «Вход» показывает пароль macOS при каждой новой подписи приложения,
    /// а сборка подписывается локально и подпись меняется.
    private static var fileURL: URL {
        SettingsStore.defaultDirectory().appendingPathComponent("vault.key")
    }

    static func loadOrCreate() -> Data {
        if let existing = read() { return existing }
        let key = VaultFile.randomKey()
        write(key)
        return key
    }

    static func read() -> Data? {
        if let key = readFile() { return key }
        if let legacy = readLoginKeychainSilently() {
            write(legacy)
            return legacy
        }
        return nil
    }

    static func write(_ key: Data) {
        do {
            let directory = fileURL.deletingLastPathComponent()
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try key.write(to: fileURL, options: .atomic)
            try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: fileURL.path)
        } catch {
            Log.error("Не удалось записать ключ профиля: \(error.localizedDescription)")
        }
        deleteLoginKeychainSilently()
    }

    static func delete() {
        try? FileManager.default.removeItem(at: fileURL)
        deleteLoginKeychainSilently()
    }

    private static func readFile() -> Data? {
        guard let data = try? Data(contentsOf: fileURL), data.count == 32 else { return nil }
        return data
    }

    /// Старый ключ из связки «Вход». Без диалога: если система хочет спросить пароль, пропускаем.
    private static func readLoginKeychainSilently() -> Data? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
            kSecUseAuthenticationUI as String: kSecUseAuthenticationUIFail,
        ]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data, data.count == 32 else { return nil }
        return data
    }

    private static func deleteLoginKeychainSilently() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecUseAuthenticationUI as String: kSecUseAuthenticationUIFail,
        ]
        SecItemDelete(query as CFDictionary)
    }
}

enum ProfileVault {
    /// false, если файл настроек уже зашифрован другим ключом: пустые настройки его не затирают.
    static var settingsWritable = true
    static var support: URL { SettingsStore.defaultDirectory() }
    static var settingsVault: URL { support.appendingPathComponent("settings.vault") }
    static var profileVault: URL { support.appendingPathComponent("profile.vault") }
    static var passcodeWrap: URL { support.appendingPathComponent("passcode.wrap") }
    static var webKit: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/WebKit", isDirectory: true)
            .appendingPathComponent(Bundle.main.bundleIdentifier ?? "space.auraoff.desktop", isDirectory: true)
    }
    static var cache: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Caches", isDirectory: true)
            .appendingPathComponent(Bundle.main.bundleIdentifier ?? "space.auraoff.desktop", isDirectory: true)
    }

    static var passcodeEnabled: Bool {
        FileManager.default.fileExists(atPath: passcodeWrap.path)
    }

    static func loadSettings(key: Data) -> Settings {
        if let sealed = try? Data(contentsOf: settingsVault),
           let plain = try? VaultFile.open(sealed, key: key),
           var settings = try? JSONDecoder().decode(Settings.self, from: plain) {
            settingsWritable = true
            if settings.updateManifestUrl == "https://auraoff.space/desktop/update.json" {
                settings.updateManifestUrl = AppVersion.defaultUpdateManifest
            }
            return settings
        }
        if FileManager.default.fileExists(atPath: settingsVault.path) {
            settingsWritable = false
            Log.error("Ключ профиля не открывает сохранённые настройки, файл не перезаписываю")
            return Settings()
        }
        settingsWritable = true
        let legacy = SettingsStore.load()
        if FileManager.default.fileExists(atPath: SettingsStore.fileURL().path) {
            try? save(settings: legacy, key: key)
            try? FileManager.default.removeItem(at: SettingsStore.fileURL())
        }
        return legacy
    }

    static func save(settings: Settings, key: Data) throws {
        try FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let plain = try encoder.encode(settings)
        let sealed = try VaultFile.seal(plain, key: key)
        let temporary = settingsVault.appendingPathExtension("tmp")
        try sealed.write(to: temporary, options: .atomic)
        _ = try FileManager.default.replaceItemAt(settingsVault, withItemAt: temporary)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: settingsVault.path)
    }

    static func unsealProfile(key: Data) {
        guard FileManager.default.fileExists(atPath: profileVault.path) else { return }
        if directoryHasFiles(webKit) { return }
        let zip = support.appendingPathComponent("profile-\(UUID().uuidString).zip")
        let stage = support.appendingPathComponent("profile-open-\(UUID().uuidString)", isDirectory: true)
        defer {
            try? FileManager.default.removeItem(at: zip)
            try? FileManager.default.removeItem(at: stage)
        }
        do {
            try VaultFile.openFile(from: profileVault, to: zip, key: key)
            try FileManager.default.createDirectory(at: stage, withIntermediateDirectories: true)
            try run("/usr/bin/ditto", ["-x", "-k", zip.path, stage.path])
            try move(stage.appendingPathComponent("webkit"), to: webKit)
            try move(stage.appendingPathComponent("cache"), to: cache)
            try? FileManager.default.removeItem(at: profileVault)
        } catch {
            Log.error("Не удалось открыть хранилище: \(error.localizedDescription)")
        }
    }

    static func sealProfile(key: Data) {
        let stage = support.appendingPathComponent("profile-seal-\(UUID().uuidString)", isDirectory: true)
        let zip = support.appendingPathComponent("profile-seal.zip")
        defer {
            try? FileManager.default.removeItem(at: stage)
            try? FileManager.default.removeItem(at: zip)
        }
        do {
            try FileManager.default.createDirectory(at: stage, withIntermediateDirectories: true)
            if directoryHasFiles(webKit) {
                try FileManager.default.copyItem(at: webKit, to: stage.appendingPathComponent("webkit"))
            }
            if directoryHasFiles(cache) {
                try FileManager.default.copyItem(at: cache, to: stage.appendingPathComponent("cache"))
            }
            guard directoryHasFiles(stage) else {
                Log.info("Хранилище: профиль пуст")
                return
            }
            try run("/usr/bin/ditto", ["-c", "-k", "--norsrc", stage.path, zip.path])
            if FileManager.default.fileExists(atPath: profileVault.path) {
                try FileManager.default.removeItem(at: profileVault)
            }
            try VaultFile.sealFile(from: zip, to: profileVault, key: key)
            try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: profileVault.path)
            try? FileManager.default.removeItem(at: webKit)
            try? FileManager.default.removeItem(at: cache)
        } catch {
            Log.error("Не удалось закрыть хранилище: \(error.localizedDescription)")
        }
    }

    private static func move(_ source: URL, to destination: URL) throws {
        guard FileManager.default.fileExists(atPath: source.path) else { return }
        try? FileManager.default.removeItem(at: destination)
        try FileManager.default.createDirectory(at: destination.deletingLastPathComponent(), withIntermediateDirectories: true)
        try FileManager.default.moveItem(at: source, to: destination)
    }

    private static func directoryHasFiles(_ url: URL) -> Bool {
        guard let items = try? FileManager.default.contentsOfDirectory(atPath: url.path) else { return false }
        return !items.isEmpty
    }

    private static func run(_ tool: String, _ arguments: [String]) throws {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: tool)
        process.arguments = arguments
        try process.run()
        process.waitUntilExit()
        if process.terminationStatus != 0 {
            throw VaultError.truncated
        }
    }
}
