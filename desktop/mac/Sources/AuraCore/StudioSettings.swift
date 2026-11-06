import Foundation

public struct VoiceStudioSettings: Codable, Equatable, Sendable {
    public var enabled = false
    public var compressor = true
    public var highPass = 80
    public var bass = 0
    public var mid = 0
    public var midFrequency = 1500
    public var treble = 0
    public var threshold = -22
    public var ratio = 3
    public var attack = 12
    public var release = 180
    public var gain = 0
    public var inputGain = 0
    public var gate = -60
    public var noiseReduction = 0
    public var noiseFocus = 0

    mutating func normalize() {
        highPass = bounded(highPass, 0...220)
        bass = bounded(bass, -12...12)
        mid = bounded(mid, -12...12)
        midFrequency = bounded(midFrequency, 200...4500)
        treble = bounded(treble, -12...12)
        threshold = bounded(threshold, -48...0)
        ratio = bounded(ratio, 1...12)
        attack = bounded(attack, 1...100)
        release = bounded(release, 30...750)
        gain = bounded(gain, -18...12)
        inputGain = bounded(inputGain, -18...12)
        gate = bounded(gate, -60 ... -25)
        noiseReduction = bounded(noiseReduction, 0...100)
        noiseFocus = bounded(noiseFocus, -100...100)
    }
}

public struct StudioCaptureSettings: Codable, Equatable, Sendable {
    public var height = 720
    public var fps = 24
    public var mirrorPreview = true
    public var brightness = 100
    public var contrast = 100
    public var saturation = 100
    public var zoom = 100
    public var blur = 55
    public var matte = "balanced"
    public var echoCancellation = true
    public var autoGainControl = true
    public var mono = false

    mutating func normalize() {
        if ![360, 540, 720, 1080].contains(height) { height = 720 }
        if ![15, 24, 30, 60].contains(fps) { fps = 24 }
        brightness = bounded(brightness, 65...145)
        contrast = bounded(contrast, 70...150)
        saturation = bounded(saturation, 0...150)
        zoom = bounded(zoom, 100...180)
        blur = bounded(blur, 15...100)
        if !["detail", "privacy"].contains(matte) { matte = "balanced" }
    }
}

public struct StudioSettings: Codable, Equatable, Sendable {
    public var background = "off"
    public var mask = "off"
    public var capture = StudioCaptureSettings()
    public var noiseSuppression = true
    public var voice = VoiceStudioSettings()

    public func normalized(backgrounds: Set<String>, masks: Set<String>, hasImage: Bool) -> Self {
        var result = self
        if !backgrounds.contains(background), background != "blur", !(background == "image" && hasImage) {
            result.background = "off"
        }
        if !masks.contains(mask) { result.mask = "off" }
        result.capture.normalize()
        result.voice.normalize()
        return result
    }
}

private func bounded(_ value: Int, _ range: ClosedRange<Int>) -> Int {
    min(range.upperBound, max(range.lowerBound, value))
}
