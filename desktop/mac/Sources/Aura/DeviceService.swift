import AppKit
import AuraCore
import AVFoundation
import CoreAudio

struct ListedDevice: Identifiable, Equatable {
    var id: String
    var name: String
    var kind: String
}

enum DeviceService {
    static func list() -> [ListedDevice] {
        var devices: [ListedDevice] = []
        for id in audioDeviceIDs() {
            let name = deviceName(id)
            let uid = deviceUID(id) ?? "\(id)"
            if hasChannels(id, scope: kAudioObjectPropertyScopeInput) {
                devices.append(ListedDevice(id: "in:" + uid, name: name, kind: "microphone"))
            }
            if hasChannels(id, scope: kAudioObjectPropertyScopeOutput) {
                devices.append(ListedDevice(id: "out:" + uid, name: name, kind: "speaker"))
            }
        }
        devices.append(contentsOf: cameras())
        devices.append(contentsOf: screens())
        return devices.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }

    static func requestMicrophone() {
        AVCaptureDevice.requestAccess(for: .audio) { _ in }
    }

    static func requestCamera() {
        AVCaptureDevice.requestAccess(for: .video) { _ in }
    }
}

private func audioDeviceIDs() -> [AudioDeviceID] {
    var address = AudioObjectPropertyAddress(
        mSelector: kAudioHardwarePropertyDevices,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain
    )
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size) == noErr,
          size > 0 else { return [] }
    let count = Int(size) / MemoryLayout<AudioDeviceID>.size
    var ids = Array(repeating: AudioDeviceID(), count: count)
    guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, &ids) == noErr else {
        return []
    }
    return ids
}

private func deviceName(_ id: AudioDeviceID) -> String {
    stringProperty(id, selector: kAudioDevicePropertyDeviceNameCFString) ?? "Устройство \(id)"
}

private func deviceUID(_ id: AudioDeviceID) -> String? {
    stringProperty(id, selector: kAudioDevicePropertyDeviceUID)
}

private func stringProperty(_ id: AudioObjectID, selector: AudioObjectPropertySelector) -> String? {
    var address = AudioObjectPropertyAddress(
        mSelector: selector,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain
    )
    var value: Unmanaged<CFString>?
    var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
    let status = AudioObjectGetPropertyData(id, &address, 0, nil, &size, &value)
    guard status == noErr, let value else { return nil }
    return value.takeRetainedValue() as String
}

private func hasChannels(_ id: AudioDeviceID, scope: AudioObjectPropertyScope) -> Bool {
    var address = AudioObjectPropertyAddress(
        mSelector: kAudioDevicePropertyStreamConfiguration,
        mScope: scope,
        mElement: kAudioObjectPropertyElementMain
    )
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(id, &address, 0, nil, &size) == noErr, size > 0 else { return false }
    let raw = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: MemoryLayout<AudioBufferList>.alignment)
    defer { raw.deallocate() }
    guard AudioObjectGetPropertyData(id, &address, 0, nil, &size, raw) == noErr else { return false }
    let buffers = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer<AudioBufferList>(OpaquePointer(raw)))
    return buffers.contains { $0.mNumberChannels > 0 }
}

private func screens() -> [ListedDevice] {
    let names: [String]
    if Thread.isMainThread {
        names = NSScreen.screens.map(\.localizedName)
    } else {
        names = DispatchQueue.main.sync { NSScreen.screens.map(\.localizedName) }
    }
    return names.enumerated().map { index, name in
        ListedDevice(id: "screen:\(index)", name: name, kind: "screen")
    }
}

private func cameras() -> [ListedDevice] {
    let discovery = AVCaptureDevice.DiscoverySession(
        deviceTypes: [.builtInWideAngleCamera, .external, .continuityCamera],
        mediaType: .video,
        position: .unspecified
    )
    return discovery.devices.map { ListedDevice(id: "cam:" + $0.uniqueID, name: $0.localizedName, kind: "camera") }
}

final class InputMeter {
    private let engine = AVAudioEngine()
    private var running = false
    private var lastPublish = Date.distantPast

    func start() {
        AVCaptureDevice.requestAccess(for: .audio) { [weak self] granted in
            DispatchQueue.main.async {
                guard granted else { return }
                self?.install()
            }
        }
    }

    func stop() {
        guard running else { return }
        engine.inputNode.removeTap(onBus: 0)
        engine.stop()
        running = false
        Task { @MainActor in AppModel.shared.inputLevel = 0 }
    }

    private func install() {
        guard !running else { return }
        let input = engine.inputNode
        let format = input.inputFormat(forBus: 0)
        guard format.channelCount > 0, format.sampleRate > 0 else { return }
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let channel = buffer.floatChannelData?[0] else { return }
            let count = Int(buffer.frameLength)
            guard count > 0 else { return }
            var sum: Float = 0
            for index in 0 ..< count {
                let sample = channel[index]
                sum += sample * sample
            }
            let level = min(1, sqrt(sum / Float(count)) * 8)
            Task { @MainActor in
                guard let self else { return }
                let now = Date()
                if now.timeIntervalSince(self.lastPublish) < 0.08 { return }
                self.lastPublish = now
                AppModel.shared.inputLevel = level
            }
        }
        do {
            try engine.start()
            running = true
        } catch {
            Log.error("Не удалось открыть микрофон: \(error.localizedDescription)")
        }
    }
}
