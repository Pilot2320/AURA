import AppKit
import SwiftUI

@main
struct AuraApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup {
            MainWindow()
                .frame(minWidth: 960, minHeight: 640)
        }
        .defaultSize(width: 1280, height: 840)
        .windowStyle(.hiddenTitleBar)
        .commands { AuraCommands() }

        Settings {
            SettingsRoot()
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        if !SingleInstance.acquire() {
            SingleInstance.send(CommandLine.arguments.dropFirst().joined(separator: "\n"))
            NSApp.terminate(nil)
            return
        }
        SingleInstance.listen { text in
            AppModel.shared.handleLaunchText(text)
        }
        AppModel.shared.handleLaunchText(CommandLine.arguments.dropFirst().joined(separator: "\n"))
        AppModel.shared.start()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        AppModel.shared.sealForQuit {
            NSApp.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }

    func applicationWillTerminate(_ notification: Notification) {
        AppModel.shared.sealNow()
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        for url in urls { AppModel.shared.open(url: url) }
    }
}

struct AuraCommands: Commands {
    var body: some Commands {
        CommandGroup(replacing: .newItem) {}
        CommandGroup(replacing: .appInfo) {
            Button("О программе AURA") { AppModel.shared.showAbout() }
        }
        CommandMenu("Разговор") {
            Button("Заблокировать") { AppModel.shared.lockNow() }
                .keyboardShortcut("l", modifiers: [.command, .shift])
            Button("Микрофон") { AppModel.shared.handleHotkey("toggle-mute") }
            Button("Звук") { AppModel.shared.handleHotkey("toggle-deafen") }
            Button("Экран") { AppModel.shared.handleHotkey("toggle-screen") }
            Divider()
            Button("Найти") { AppModel.shared.toggleFind() }
                .keyboardShortcut("f", modifiers: .command)
            Button("Обновить страницу") { AppModel.shared.host?.reloadFromServer() }
                .keyboardShortcut("r", modifiers: .command)
            Divider()
            Button("Увеличить") { AppModel.shared.changeZoom(delta: 0.1) }
                .keyboardShortcut("+", modifiers: .command)
            Button("Уменьшить") { AppModel.shared.changeZoom(delta: -0.1) }
                .keyboardShortcut("-", modifiers: .command)
            Button("Масштаб 100%") { AppModel.shared.changeZoom(value: 1) }
                .keyboardShortcut("0", modifiers: .command)
            Button("Назад") { AppModel.shared.host?.goBack() }
                .keyboardShortcut("[", modifiers: .command)
            Button("Вперёд") { AppModel.shared.host?.goForward() }
                .keyboardShortcut("]", modifiers: .command)
        }
        CommandGroup(replacing: .help) {
            Button("Журнал") { NSWorkspace.shared.open(Log.directory) }
            Button("Скопировать сведения") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(AppModel.shared.supportInfo, forType: .string)
            }
            Divider()
            Button("Сайт AURA") {
                if let url = URL(string: "https://auraoff.space") { NSWorkspace.shared.open(url) }
            }
        }
    }
}
