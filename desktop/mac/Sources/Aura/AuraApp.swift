import AppKit
import AuraCore
import SwiftUI

@main
struct AuraApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @AppStorage("showMenuBarExtra") private var showMenuBarExtra = true
    private let model = AppModel.shared

    var body: some Scene {
        Window("AURA", id: "main") {
            MainWindow()
                .frame(minWidth: 620, minHeight: 460)
        }
        .defaultSize(width: 1240, height: 780)
        .windowToolbarStyle(.unifiedCompact)
        .commands { AuraCommands(model: model) }

        Settings {
            SettingsRoot()
        }

        MenuBarExtra(isInserted: $showMenuBarExtra) {
            StatusPanel(model: model)
        } label: {
            StatusBarLabel(model: model)
        }
        .menuBarExtraStyle(.window)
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
            if text.isEmpty { AppModel.shared.showMain() }
            else { AppModel.shared.handleLaunchText(text) }
        }
        AppModel.shared.handleLaunchText(CommandLine.arguments.dropFirst().joined(separator: "\n"))
        AppModel.shared.start()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        AppModel.shared.showMain()
        return false
    }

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
    @ObservedObject var model: AppModel

    var body: some Commands {
        CommandGroup(replacing: .newItem) {
            Button("Открыть AURA") { model.showMain() }.keyboardShortcut("n")
        }
        CommandGroup(replacing: .appInfo) {
            Button("О программе AURA") { model.showAbout() }
        }
        CommandGroup(after: .appSettings) {
            Button("Заблокировать") { model.lockNow() }
                .keyboardShortcut("l", modifiers: [.command, .shift])
                .disabled(!model.unlocked || !model.settings.lockEnabled)
            Button("Проверить обновления…") { Task { await model.checkForUpdates(interactive: true) } }
                .disabled(!model.unlocked || model.updateBusy)
        }
        CommandMenu("Навигация") {
            Button("Назад") { model.host?.goBack() }.keyboardShortcut("[")
                .disabled(!model.unlocked || !model.canGoBack)
            Button("Вперёд") { model.host?.goForward() }.keyboardShortcut("]")
                .disabled(!model.unlocked || !model.canGoForward)
            Button("Главная") { model.host?.load(model.settings.serverURL) }.keyboardShortcut("h", modifiers: [.command, .shift])
                .disabled(!model.unlocked)
            Button("Обновить страницу") { model.host?.reloadFromServer() }.keyboardShortcut("r")
                .disabled(!model.unlocked)
            Divider()
            Group {
                Button("Найти") { model.toggleFind() }.keyboardShortcut("f")
                Button("Увеличить") { model.changeZoom(delta: 0.1) }.keyboardShortcut("+")
                Button("Уменьшить") { model.changeZoom(delta: -0.1) }.keyboardShortcut("-")
                Button("Масштаб 100%") { model.changeZoom(value: 1) }.keyboardShortcut("0")
            }
            .disabled(!model.canUseWeb)
        }
        CommandMenu("Разговор") {
            Button("Streaming Tools") { model.toggleStudio() }.keyboardShortcut("s", modifiers: [.command, .shift])
                .disabled(!model.canUseWeb)
            Divider()
            Group {
                Button(model.call.mic ? "Включить микрофон" : "Выключить микрофон") { model.handleHotkey("toggle-mute") }
                Button(model.call.sound ? "Включить звук" : "Выключить звук") { model.handleHotkey("toggle-deafen") }
            }
            .disabled(!model.call.active || !model.canUseWeb)
            Button(model.screenSharing ? "Завершить демонстрацию" : "Показать экран") { model.handleHotkey("toggle-screen") }
                .disabled(!model.canUseWeb || !(model.screenSharing || model.call.screen))
            Button("Покинуть звонок") { model.handleHotkey("leave") }
                .disabled(!model.canUseWeb || !model.call.active || !model.call.leave)
        }
        CommandGroup(replacing: .help) {
            Button("Журнал") { NSWorkspace.shared.open(Log.directory) }
            Button("Скопировать сведения") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(model.supportInfo, forType: .string)
            }
            Divider()
            Button("Сайт AURA") {
                if let url = URL(string: AppVersion.defaultServer) { NSWorkspace.shared.open(url) }
            }
        }
    }
}
