import XCTest
@testable import AuraCore

final class VaultTests: XCTestCase {
    func testRoundTripAcrossChunks() throws {
        let key = VaultFile.randomKey()
        let text = Data(repeating: 0xAB, count: 100)
        let sealed = try VaultFile.seal(text, key: key, chunkSize: 32)
        XCTAssertEqual(try VaultFile.open(sealed, key: key), text)
        var wrong = key
        wrong[0] ^= 0xFF
        XCTAssertThrowsError(try VaultFile.open(sealed, key: wrong)) { error in
            XCTAssertEqual(error as? VaultError, .wrongKey)
        }
    }

    func testFileRoundTrip() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let plain = dir.appendingPathComponent("plain.bin")
        let sealed = dir.appendingPathComponent("sealed.aur")
        let back = dir.appendingPathComponent("back.bin")
        let payload = Data("сессия aura".utf8)
        try payload.write(to: plain)
        let key = VaultFile.randomKey()
        try VaultFile.sealFile(from: plain, to: sealed, key: key, chunkSize: 8)
        try VaultFile.openFile(from: sealed, to: back, key: key)
        XCTAssertEqual(try Data(contentsOf: back), payload)
        try FileManager.default.removeItem(at: dir)
    }

    func testPasscodeWrap() throws {
        let key = VaultFile.randomKey()
        let wrapped = try PasscodeSeal.wrap(contentKey: key, passcode: "клан-42", iterations: 2)
        XCTAssertEqual(try PasscodeSeal.unwrap(wrapped: wrapped, passcode: "клан-42", iterations: 2), key)
        XCTAssertThrowsError(try PasscodeSeal.unwrap(wrapped: wrapped, passcode: "нет", iterations: 2))
    }
}

final class ClientCoreTests: XCTestCase {
    private let server = URL(string: "https://auraoff.space")!

    func testInviteLink() {
        let url = URL(string: "aura://invite/AB-12")!
        XCTAssertEqual(DeepLink.resolve(url, serverBase: server)?.absoluteString, "https://auraoff.space/invite/AB-12")
    }

    func testTripleSlashPath() {
        let url = URL(string: "aura:///home/dm/42")!
        XCTAssertEqual(DeepLink.resolve(url, serverBase: server)?.absoluteString, "https://auraoff.space/home/dm/42")
    }

    func testQueryPreserved() {
        let url = URL(string: "aura://login?redirect=/home")!
        XCTAssertEqual(DeepLink.resolve(url, serverBase: server)?.absoluteString, "https://auraoff.space/login?redirect=/home")
    }

    func testExternalRejected() {
        let url = URL(string: "https://example.com/phish")!
        XCTAssertNil(DeepLink.resolve(url, serverBase: server))
    }

    func testOfficialHostStaysInside() {
        let url = URL(string: "https://auraoff.space/g/1/c/2")!
        let local = URL(string: "http://localhost:5173")!
        XCTAssertEqual(DeepLink.resolve(url, serverBase: local)?.absoluteString, url.absoluteString)
    }

    func testSemverOrder() {
        XCTAssertLessThan(Semver.parse("1.0.0")!, Semver.parse("1.0.1")!)
        XCTAssertLessThan(Semver.parse("v1.2.0-beta")!, Semver.parse("1.2.0")!)
        XCTAssertFalse(Semver.parse("1.4.0")! < Semver.parse("1.4.0")!)
        XCTAssertNil(Semver.parse("nope"))
    }

    func testFeedAddressAndOfferShapes() throws {
        XCTAssertEqual(UpdateCheck.currentURL(
            manifestURL: "https://auraoff.space/desktop/updates/current?channel=stable&platform=wrong",
            platform: "darwin-x64"
        )?.absoluteString, "https://auraoff.space/desktop/updates/current?channel=stable&platform=darwin-x64")
        let feed = UpdateCheck.feedURL(manifestURL: "https://auraoff.space/desktop/updates/current", platform: "darwin-arm64")
        XCTAssertEqual(feed?.absoluteString, "https://auraoff.space/desktop/updates/feed?platform=darwin-arm64")
        let legacyFeed = UpdateCheck.feedURL(manifestURL: "https://auraoff.space/desktop/update.json", platform: "darwin-arm64")
        XCTAssertEqual(legacyFeed?.path, "/desktop/updates/feed")

        let event = #"{"version":"1.2.0","notes":"лента","url":"https://auraoff.space/desktop/updates/files/a.zip","platform":"darwin-arm64"}"#
            .data(using: .utf8)!
        let offer = UpdateCheck.offer(from: event, current: "1.0.0", platform: "darwin-arm64")
        XCTAssertEqual(offer?.url, "https://auraoff.space/desktop/updates/files/a.zip")
        XCTAssertNil(UpdateCheck.offer(from: event, current: "1.2.0", platform: "darwin-arm64"))

        let manifest = #"{"version":"1.1.0","notes":"файл","platforms":{"darwin-arm64":{"url":"https://auraoff.space/a.zip"}}}"#
            .data(using: .utf8)!
        XCTAssertEqual(
            UpdateCheck.offer(from: manifest, current: "1.0.0", platform: "darwin-arm64")?.version,
            "1.1.0"
        )
    }

    func testUpdatePicksPlatform() throws {
        let manifest = UpdateManifest(
            version: "1.1.0",
            notes: "голос",
            platforms: ["darwin-arm64": UpdateAsset(url: "https://auraoff.space/a.zip")]
        )
        let asset = UpdateCheck.newerAsset(current: "1.0.0", manifest: manifest, platform: "darwin-arm64")
        XCTAssertEqual(asset?.url, "https://auraoff.space/a.zip")
        XCTAssertNil(UpdateCheck.newerAsset(current: "1.1.0", manifest: manifest, platform: "darwin-arm64"))
        XCTAssertNil(UpdateCheck.newerAsset(current: "1.0.0", manifest: manifest, platform: "windows-x64"))
    }

    func testUpdateProgressUsesMeasuredThroughput() {
        let started = UpdateProgress(.download, bytes: 10, total: 100, elapsed: 0.1)
        XCTAssertEqual(started.fraction, 0.1)
        XCTAssertNil(started.remaining)
        let download = UpdateProgress(.download, bytes: 25, total: 100, elapsed: 2)
        XCTAssertEqual(download.fraction, 0.25)
        XCTAssertEqual(download.remaining, 6)
        let unknown = UpdateProgress(.download, bytes: 50, total: -1, elapsed: 2)
        XCTAssertEqual(unknown.bytes, 50)
        XCTAssertNil(unknown.fraction)
        XCTAssertNil(unknown.remaining)
        let installed = UpdateProgress(.install, bytes: 110, total: 100, elapsed: 2)
        XCTAssertEqual(installed.fraction, 1)
        XCTAssertEqual(installed.remaining, 0)
    }

    func testStudioSettingsMigrateAndRoundTrip() throws {
        let previous = Data(#"{"cameraName":"FaceTime","noiseSuppression":false}"#.utf8)
        var settings = try JSONDecoder().decode(Settings.self, from: previous)
        XCTAssertEqual(settings.cameraName, "FaceTime")
        XCTAssertFalse(settings.noiseSuppression)
        XCTAssertEqual(settings.studio.capture.height, 720)
        XCTAssertFalse(settings.studio.voice.enabled)

        settings.studio.background = "image"
        settings.studio.mask = "not-a-mask"
        settings.studio.capture.fps = 999
        settings.studio.voice.bass = -50
        settings.studio = settings.studio.normalized(backgrounds: [], masks: [], hasImage: false)
        XCTAssertEqual(settings.studio.background, "off")
        XCTAssertEqual(settings.studio.mask, "off")
        XCTAssertEqual(settings.studio.capture.fps, 24)
        XCTAssertEqual(settings.studio.voice.bass, -12)
        let data = try JSONEncoder().encode(settings)
        XCTAssertEqual(try JSONDecoder().decode(Settings.self, from: data), settings)
    }

    func testSettingsDefaultsAndPagePatch() throws {
        let json = #"{"serverUrl":"http://localhost:5173","zoom":2.4}"#.data(using: .utf8)!
        var settings = try JSONDecoder().decode(Settings.self, from: json)
        XCTAssertEqual(settings.serverUrl, "http://localhost:5173")
        XCTAssertEqual(settings.muteShortcut.key, "M")
        XCTAssertTrue(settings.closeToTray)
        settings.applyPagePatch([
            "microphoneName": "BlackHole",
            "serverUrl": "https://evil.example",
            "inputMode": "pushToTalk",
            "notifyEnabled": false,
        ])
        XCTAssertEqual(settings.microphoneName, "BlackHole")
        XCTAssertEqual(settings.inputMode, .pushToTalk)
        XCTAssertFalse(settings.notifyEnabled)
        XCTAssertEqual(settings.serverUrl, "http://localhost:5173")
        XCTAssertTrue(settings.echoCancellation)
        settings.applyPagePatch([
            "captureSurface": "monitor",
            "captureTargetName": "Встроенный",
            "echoCancellation": false,
            "noiseSuppression": "нет",
        ])
        XCTAssertEqual(settings.captureSurface, "monitor")
        XCTAssertEqual(settings.captureTargetName, "Встроенный")
        XCTAssertFalse(settings.echoCancellation)
        settings.applyPagePatch(["captureSurface": "desktop"])
        XCTAssertEqual(settings.captureSurface, "")
        XCTAssertEqual(settings.graphics, .full)
        XCTAssertFalse(settings.developerTools)
        settings.applyPagePatch(["graphics": "primitive", "downloadDirectory": "/tmp"])
        XCTAssertEqual(settings.graphics, .full)
        XCTAssertNotEqual(settings.downloadDirectory, "/tmp")
        let light = try JSONDecoder().decode(Settings.self, from: #"{"graphics":"primitive"}"#.data(using: .utf8)!)
        XCTAssertEqual(light.graphics, .primitive)
        let unknown = try JSONDecoder().decode(Settings.self, from: #"{"graphics":"ultra"}"#.data(using: .utf8)!)
        XCTAssertEqual(unknown.graphics, .full)
        XCTAssertNil(settings.pageFields()["downloadDirectory"])
        XCTAssertNil(settings.pageFields()["serverUrl"])
        XCTAssertEqual(settings.pageFields()["graphics"] as? String, "full")
        let data = try JSONEncoder().encode(settings)
        let again = try JSONDecoder().decode(Settings.self, from: data)
        XCTAssertEqual(again, settings)
    }
}
