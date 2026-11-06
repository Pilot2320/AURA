import Foundation

public struct UpdateProgress: Equatable, Sendable {
    public enum Phase: Int, Sendable {
        case download, inspect, install, restart
    }

    public let phase: Phase
    public let bytes: Int64
    public let fraction: Double?
    public let remaining: TimeInterval?

    public init(_ phase: Phase, bytes: Int64 = 0, total: Int64 = -1, elapsed: TimeInterval = 0) {
        self.phase = phase
        self.bytes = max(0, bytes)
        guard total > 0 else {
            fraction = nil
            remaining = nil
            return
        }
        fraction = min(1, Double(self.bytes) / Double(total))
        if self.bytes >= total {
            remaining = 0
        } else if self.bytes > 0, elapsed >= 0.15 {
            remaining = Double(total - self.bytes) / Double(self.bytes) * elapsed
        } else {
            remaining = nil
        }
    }
}
