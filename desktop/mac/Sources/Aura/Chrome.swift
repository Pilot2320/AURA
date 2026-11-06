import AppKit
import AuraCore
import SwiftUI

struct CallStatus {
    var active = false
    var mic = false
    var sound = false
    var screen = false
    var leave = false

    init() {}

    init(_ values: [String: Any]) {
        active = values["active"] as? Bool ?? false
        mic = values["mic"] as? Bool ?? false
        sound = values["sound"] as? Bool ?? false
        screen = values["screen"] as? Bool ?? false
        leave = values["leave"] as? Bool ?? false
    }
}

struct DesktopPalette {
    let background: NSColor
    let accent: NSColor

    init?(_ values: [String: Any]) {
        func color(_ key: String) -> NSColor? {
            guard let raw = values[key] as? String, raw.count == 7, raw.first == "#",
                  let rgb = UInt32(raw.dropFirst(), radix: 16) else { return nil }
            return NSColor(srgbRed: CGFloat((rgb >> 16) & 255) / 255,
                           green: CGFloat((rgb >> 8) & 255) / 255,
                           blue: CGFloat(rgb & 255) / 255, alpha: 1)
        }
        guard let background = color("bg"), let accent = color("accent") else { return nil }
        self.background = background
        self.accent = accent
    }
}

private enum ConnectionState {
    case locked, connecting, offline, ready, sharing

    init(_ model: AppModel) {
        if model.needsPasscode && !model.unlocked { self = .locked }
        else if model.screenSharing { self = .sharing }
        else if model.offlineMessage != nil { self = .offline }
        else if model.webReady { self = .ready }
        else { self = .connecting }
    }

    var title: String {
        switch self {
        case .locked: "Заблокировано"
        case .connecting: "Подключение"
        case .offline: "Нет подключения"
        case .ready: "Подключено"
        case .sharing: "Демонстрация экрана"
        }
    }

    var icon: String {
        switch self {
        case .locked: "lock.fill"
        case .connecting: "ellipsis.circle"
        case .offline: "wifi.slash"
        case .ready: "checkmark.circle.fill"
        case .sharing: "rectangle.inset.filled.and.person.filled"
        }
    }

    var color: Color {
        switch self {
        case .locked, .connecting: .secondary
        case .offline: .orange
        case .ready: .green
        case .sharing: .purple
        }
    }
}

struct WindowAnchor: NSViewRepresentable {
    let reopen: () -> Void
    let settings: () -> Void

    func makeNSView(context: Context) -> NSView { NSView() }

    func updateNSView(_ view: NSView, context: Context) {
        DispatchQueue.main.async { [weak view] in
            guard let window = view?.window else { return }
            let model = AppModel.shared
            model.reopenWindow = reopen
            model.showSettingsWindow = settings
            WindowProxy.shared.attach(window, settings: model.settings)
        }
    }
}

struct AuraToolbar: ToolbarContent {
    @ObservedObject var model: AppModel

    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .navigation) {
            Button { model.host?.goBack() } label: { Label("Назад", systemImage: "chevron.left") }
                .disabled(!model.unlocked || !model.canGoBack)
            Button { model.host?.goForward() } label: { Label("Вперёд", systemImage: "chevron.right") }
                .disabled(!model.unlocked || !model.canGoForward)
        }
        ToolbarItem(placement: .principal) {
            let state = ConnectionState(model)
            Label {
                Text(model.screenSharing || model.activity.isEmpty ? state.title : model.activity)
                    .lineLimit(1)
            } icon: {
                Image(systemName: state.icon).foregroundStyle(state.color)
            }
            .font(.caption.weight(.medium))
            .help(state.title)
            .accessibilityLabel(state.title)
        }
        ToolbarItemGroup(placement: .primaryAction) {
            Button { model.host?.reloadFromServer() } label: { Label("Обновить", systemImage: "arrow.clockwise") }
                .disabled(!model.unlocked)
            Button { model.toggleFind() } label: { Label("Найти", systemImage: "magnifyingglass") }
                .disabled(!model.canUseWeb)
            Button { model.toggleStudio() } label: {
                Label("Streaming Tools", systemImage: model.studioOpen ? "slider.horizontal.3.circle.fill" : "slider.horizontal.3")
            }
            .help("Streaming Tools · ⇧⌘S")
            .disabled(!model.canUseWeb)
            SettingsLink { Label("Настройки", systemImage: "gearshape") }
                .disabled(!model.unlocked)
        }
    }
}

struct StatusBarLabel: View {
    @ObservedObject var model: AppModel

    var body: some View {
        let state = ConnectionState(model)
        let symbol = model.screenSharing || model.needsPasscode ? state.icon :
            model.settings.doNotDisturb ? "moon.fill" :
            model.call.active ? (model.call.mic ? "mic.slash.fill" : "mic.fill") :
            model.offlineMessage != nil ? state.icon : "waveform"
        HStack(spacing: 4) {
            Image(systemName: symbol)
            if model.unread > 0 && model.unlocked {
                Text(model.unread > 99 ? "99+" : String(model.unread))
                    .monospacedDigit()
            }
        }
        .accessibilityLabel("AURA · \(state.title) · непрочитанных \(model.unread)")
    }
}

struct StatusPanel: View {
    @ObservedObject var model: AppModel
    @Environment(\.openWindow) private var openWindow
    @Environment(\.openSettings) private var openSettings
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            header
            callControls
            studio
            Divider()
            Toggle(isOn: Binding(get: { model.settings.doNotDisturb }, set: { value in
                model.update { $0.doNotDisturb = value }
            })) {
                Label("Не беспокоить", systemImage: "moon")
            }
            .toggleStyle(.switch)
            .disabled(!model.unlocked)
            HStack {
                Button { settings() } label: { Label("Настройки", systemImage: "gearshape") }
                    .disabled(!model.unlocked)
                Spacer()
                Menu {
                    Button("Проверить обновления") { Task { await model.checkForUpdates(interactive: true) } }
                        .disabled(!model.unlocked || model.updateBusy)
                    Button("Заблокировать", systemImage: "lock") { model.lockNow() }
                        .disabled(!model.unlocked || !model.settings.lockEnabled)
                    Divider()
                    Button("Выйти из AURA", systemImage: "power") { NSApp.terminate(nil) }
                } label: {
                    Label("Ещё", systemImage: "ellipsis.circle")
                }
            }
            .controlSize(.small)
        }
        .padding(16)
        .frame(width: 350)
    }

    private var header: some View {
        let state = ConnectionState(model)
        return HStack(spacing: 10) {
            Image(nsImage: NSApp.applicationIconImage)
                .resizable()
                .frame(width: 40, height: 40)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text("AURA").font(.headline)
                Label(state.title, systemImage: state.icon)
                    .font(.caption)
                    .foregroundStyle(state.color)
            }
            Spacer()
            Button("Открыть") { main() }
                .modifier(GlassButton(prominent: true))
        }
    }

    private var callControls: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(model.call.active ? "Голосовой канал" : "Голос и видео")
                    .font(.subheadline.weight(.semibold))
                Spacer()
                if !model.presence.isEmpty {
                    Text(model.presenceText).font(.caption).foregroundStyle(.secondary)
                }
            }
            if !model.activity.isEmpty {
                Text(model.activity).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
            HStack(spacing: 7) {
                action(model.call.mic ? "Включить микрофон" : "Выключить микрофон",
                       model.call.mic ? "mic.slash.fill" : "mic", "toggle-mute", enabled: model.call.active)
                action(model.call.sound ? "Включить звук" : "Выключить звук",
                       model.call.sound ? "speaker.slash.fill" : "speaker.wave.2", "toggle-deafen", enabled: model.call.active)
                action(model.screenSharing ? "Завершить демонстрацию" : "Показать экран",
                       model.screenSharing ? "rectangle.inset.filled.and.person.filled" : "rectangle.on.rectangle",
                       "toggle-screen", enabled: model.call.screen || model.screenSharing)
                action("Покинуть звонок", "phone.down", "leave", enabled: model.call.leave && model.call.active)
            }
        }
    }

    private func action(_ title: String, _ icon: String, _ action: String, enabled: Bool) -> some View {
        Button {
            if action == "toggle-screen" {
                main()
            }
            model.handleHotkey(action)
        } label: {
            Label(title, systemImage: icon).labelStyle(.iconOnly).frame(maxWidth: .infinity)
        }
        .modifier(GlassButton())
        .disabled(!model.canUseWeb || !enabled)
        .help(title)
    }

    private var studio: some View {
        VStack(alignment: .leading, spacing: 7) {
            Text("Streaming Tools").font(.subheadline.weight(.semibold))
            HStack(spacing: 7) {
                studioButton("Микрофон", "waveform", tab: "audio")
                studioButton("Камера", "video", tab: "camera")
                studioButton("Сеть", "chart.xyaxis.line", tab: "diagnostics")
            }
            .controlSize(.small)
            .disabled(!model.canUseWeb)
            if model.offlineMessage != nil {
                Button("Повторить подключение", systemImage: "arrow.clockwise") {
                    main()
                    model.host?.reloadFromServer()
                }
            }
        }
    }

    private func studioButton(_ title: String, _ icon: String, tab: String) -> some View {
        Button {
            main()
            model.toggleStudio(tab: tab)
        } label: {
            Label(title, systemImage: icon).frame(maxWidth: .infinity)
        }
        .modifier(GlassButton())
    }

    private func main() {
        dismiss()
        if model.window == nil { openWindow(id: "main") }
        model.showMain()
    }

    private func settings() {
        dismiss()
        NSApp.activate(ignoringOtherApps: true)
        openSettings()
    }
}

struct GlassButton: ViewModifier {
    var prominent = false

    @ViewBuilder
    func body(content: Content) -> some View {
        if #available(macOS 26, *) {
            if prominent { content.buttonStyle(.glassProminent) }
            else { content.buttonStyle(.glass) }
        } else {
            if prominent { content.buttonStyle(.borderedProminent) }
            else { content.buttonStyle(.bordered) }
        }
    }
}

struct GlassSurface: ViewModifier {
    @ViewBuilder
    func body(content: Content) -> some View {
        if #available(macOS 26, *) {
            content.glassEffect(.regular, in: .rect(cornerRadius: 26))
        } else {
            content.background(.regularMaterial, in: .rect(cornerRadius: 26))
        }
    }
}
