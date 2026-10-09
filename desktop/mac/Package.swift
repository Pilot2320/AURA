// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Aura",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "Aura", targets: ["Aura"])
    ],
    targets: [
        .target(name: "AuraCore", path: "Sources/AuraCore"),
        .executableTarget(name: "Aura", dependencies: ["AuraCore"], path: "Sources/Aura"),
        .testTarget(name: "AuraCoreTests", dependencies: ["AuraCore"], path: "Tests/AuraCoreTests"),
    ]
)
