import AppKit
import AuraCore
import SwiftUI

struct MainWindow: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        VStack(spacing: 0) {
            TitleChrome()
            if let offer = model.updateOffer {
                UpdateBanner(offer: offer)
            }
            if model.isLoading {
                ProgressView(value: max(0.05, model.progress))
                    .progressViewStyle(.linear)
                    .tint(Color(red: 0.545, green: 0.361, blue: 1))
                    .frame(height: 2)
            }
            if model.findVisible {
                FindBar()
            }
            ZStack {
                if model.unlocked {
                    AuraWebView()
                }
                if model.needsPasscode && !model.unlocked {
                    LockScreen()
                } else if !model.unlocked {
                    VStack(spacing: 14) {
                        Text("AURA")
                            .font(.system(size: 28, weight: .semibold))
                        Text("Открываем защищённое хранилище")
                            .font(.system(size: 13))
                            .foregroundStyle(AuraPaint.hint)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(red: 7 / 255, green: 6 / 255, blue: 14 / 255))
                } else if model.isLoading {
                    VStack(spacing: 14) {
                        Text("AURA")
                            .font(.system(size: 28, weight: .semibold))
                            .foregroundStyle(Color(red: 0.96, green: 0.95, blue: 0.98))
                        Text("Подключение к auraoff.space")
                            .font(.system(size: 13))
                            .foregroundStyle(Color(red: 0.70, green: 0.69, blue: 0.78))
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(red: 7 / 255, green: 6 / 255, blue: 14 / 255))
                }
            }
        }
        .background(Color(red: 7 / 255, green: 6 / 255, blue: 14 / 255))
        .preferredColorScheme(.dark)
    }
}

private enum AuraPaint {
    static let text = Color(red: 0.97, green: 0.96, blue: 0.99)
    static let hint = Color(red: 0.86, green: 0.84, blue: 0.93)
    static let accent = Color(red: 0.545, green: 0.361, blue: 1)
    static let card = Color(red: 18 / 255, green: 15 / 255, blue: 30 / 255)
}

private struct AuraPrimaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(AuraPaint.accent.opacity(configuration.isPressed ? 0.78 : 1), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
    }
}

private struct AuraQuietButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 13, weight: .medium))
            .foregroundStyle(AuraPaint.text)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(Color.white.opacity(configuration.isPressed ? 0.14 : 0.08), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).stroke(Color.white.opacity(0.14), lineWidth: 1))
    }
}

private struct TitleChrome: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        ZStack {
            HStack(spacing: 8) {
                Text("AURA")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Color(red: 0.96, green: 0.95, blue: 0.98))
                    .padding(.leading, 78)
                Spacer()
            }
            Text(model.activity.isEmpty ? "auraoff.space" : model.activity)
                .font(.system(size: 12))
                .foregroundStyle(AuraPaint.hint)
                .lineLimit(1)
        }
        .frame(height: 40)
        .background(WindowDragArea())
        .overlay(alignment: .bottom) {
            Rectangle().fill(Color.white.opacity(0.08)).frame(height: 1)
        }
    }
}

private struct UpdateBanner: View {
    var offer: UpdateOffer

    var body: some View {
        HStack(spacing: 12) {
            Text(offer.notes.isEmpty ? "Доступна версия \(offer.version)" : "\(offer.version) · \(offer.notes)")
                .lineLimit(1)
            Spacer()
            Button("Обновить") {
                Task { @MainActor in AppModel.shared.installOfferedUpdate() }
            }
            .buttonStyle(AuraPrimaryButton())
            Button("Позже") { AppModel.shared.dismissUpdate() }
                .buttonStyle(AuraQuietButton())
        }
        .font(.system(size: 12))
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color(red: 0.545, green: 0.361, blue: 1).opacity(0.22))
    }
}

private final class DragView: NSView {
    override var mouseDownCanMoveWindow: Bool { true }
}

private struct WindowDragArea: NSViewRepresentable {
    func makeNSView(context: Context) -> NSView { DragView() }
    func updateNSView(_ nsView: NSView, context: Context) {}
}

struct FindBar: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(AuraPaint.hint)
            TextField("Найти на странице", text: $model.findQuery)
                .textFieldStyle(.plain)
                .onSubmit { model.runFind(forward: true) }
            Button("Далее") { model.runFind(forward: true) }.buttonStyle(AuraQuietButton())
            Button("Назад") { model.runFind(forward: false) }.buttonStyle(AuraQuietButton())
            Button {
                model.findVisible = false
                model.findQuery = ""
            } label: {
                Image(systemName: "xmark")
            }
            .buttonStyle(.borderless)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color.white.opacity(0.04))
    }
}

private struct LockScreen: View {
    @ObservedObject private var model = AppModel.shared
    @State private var code = ""

    var body: some View {
        VStack(spacing: 16) {
            Image(nsImage: NSApp.applicationIconImage ?? NSImage())
                .resizable()
                .frame(width: 72, height: 72)
            Text("AURA закрыта")
                .font(.system(size: 22, weight: .semibold))
            Text("Сессия и профиль зашифрованы. Введите код-пароль.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .multilineTextAlignment(.center)
            SecureField("Код-пароль", text: $code)
                .textFieldStyle(.roundedBorder)
                .frame(width: 240)
                .onSubmit { model.submitPasscode(code) }
            if !model.lockError.isEmpty {
                Text(model.lockError).foregroundStyle(.red).font(.caption)
            }
            Button("Открыть") { model.submitPasscode(code) }
                .buttonStyle(AuraPrimaryButton())
                .keyboardShortcut(.defaultAction)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(red: 7 / 255, green: 6 / 255, blue: 14 / 255))
    }
}

struct SettingsRoot: View {
    @ObservedObject private var model = AppModel.shared
    @State private var tab = 0

    var body: some View {
        TabView(selection: $tab) {
            GeneralSettings().tag(0).tabItem { Label("Общие", systemImage: "gearshape") }
            VoiceSettings().tag(1).tabItem { Label("Голос и видео", systemImage: "mic") }
            NotifySettings().tag(2).tabItem { Label("Уведомления", systemImage: "bell") }
            ShortcutSettings().tag(3).tabItem { Label("Клавиши", systemImage: "keyboard") }
            PrivacySettings().tag(4).tabItem { Label("Защита", systemImage: "lock") }
            UpdateSettings().tag(5).tabItem { Label("Обновления", systemImage: "arrow.triangle.2.circlepath") }
        }
        .frame(width: 760, height: 620)
        .preferredColorScheme(.dark)
        .onChange(of: tab) { _, next in
            if next == 1 { model.meter.start() } else { model.meter.stop() }
        }
    }
}

private struct GeneralSettings: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        Form {
            TextField("Сервер", text: server)
                .onSubmit { model.host?.load(model.settings.serverURL) }
            Text("Сейчас открыт \(model.settings.serverUrl). Enter открывает этот адрес в окне.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Toggle("Запускать при входе в систему", isOn: bind(\.launchAtLogin))
            Toggle("Закрывать в строку меню", isOn: bind(\.closeToTray))
            Toggle("Запускать свёрнутым", isOn: bind(\.startMinimized))
            Toggle("Поверх других окон", isOn: bind(\.alwaysOnTop))
            Toggle("Проверка орфографии", isOn: bind(\.spellcheck))
            Picker("Графика", selection: bind(\.graphics)) {
                Text("Обычная").tag(GraphicsQuality.full)
                Text("Легче").tag(GraphicsQuality.balanced)
                Text("Примитивная").tag(GraphicsQuality.primitive)
            }
            Text("Легче убирает стекло и размытие. Примитивная ещё выключает тени и живой фон. Сам чат остаётся.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            HStack {
                Button("Папка загрузок…") { chooseDownloads() }
                    .buttonStyle(AuraQuietButton())
                Text(model.settings.downloadDirectory.isEmpty ? "Спрашивать каждый раз" : model.settings.downloadDirectory)
                    .lineLimit(1)
                    .truncationMode(.middle)
            }
        }
        .padding(22)
        .font(.system(size: 14))
    }

    private var server: Binding<String> {
        Binding(get: { model.settings.serverUrl }, set: { value in model.update { $0.serverUrl = value } })
    }

    private func chooseDownloads() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.prompt = "Выбрать"
        if panel.runModal() == .OK, let url = panel.url {
            model.update { $0.downloadDirectory = url.path }
        }
    }
}

private struct VoiceSettings: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        Form {
            Picker("Микрофон", selection: bind(\.microphoneName)) {
                Text("Как в системе").tag("")
                ForEach(model.deviceNames(kind: "microphone", webKind: "audioinput"), id: \.self) { Text($0).tag($0) }
            }
            Picker("Динамики", selection: bind(\.speakerName)) {
                Text("Как в системе").tag("")
                ForEach(model.deviceNames(kind: "speaker", webKind: "audiooutput"), id: \.self) { Text($0).tag($0) }
            }
            Picker("Камера", selection: bind(\.cameraName)) {
                Text("Как в системе").tag("")
                ForEach(model.deviceNames(kind: "camera", webKind: "videoinput"), id: \.self) { Text($0).tag($0) }
            }
            Toggle("Эхоподавление", isOn: bind(\.echoCancellation))
            Toggle("Шумоподавление", isOn: bind(\.noiseSuppression))
            Toggle("Автоуровень", isOn: bind(\.autoGain))
            Picker("Демонстрация", selection: bind(\.captureSurface)) {
                Text("Спросит система").tag("")
                Text("Весь экран").tag("monitor")
                Text("Окно").tag("window")
            }
            Picker("Экран", selection: bind(\.captureTargetName)) {
                Text("Любой").tag("")
                ForEach(model.deviceNames(kind: "screen", webKind: "screen"), id: \.self) { Text($0).tag($0) }
            }
            Text("Звонок идёт на сайте через LiveKit. Здесь выбираются микрофон, динамики, камера и обработка звука. Демонстрация открывает системный выбор экрана или окна.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Picker("Режим", selection: bind(\.inputMode)) {
                Text("Активация голосом").tag(InputMode.voiceActivity)
                Text("Рация").tag(InputMode.pushToTalk)
            }
            LevelBar(level: model.inputLevel)
            Text("Полоска — уровень микрофона, пока открыта эта вкладка.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Toggle("Кнопки геймпада говорят (A и правый курок)", isOn: bind(\.gamepadPushToTalk))
            Toggle("Клавиша воспроизведения выключает микрофон", isOn: bind(\.mediaKeysMute))
            HStack {
                Button("Разрешить микрофон") { DeviceService.requestMicrophone(); model.refreshDevices() }
                    .buttonStyle(AuraQuietButton())
                Button("Разрешить камеру") { DeviceService.requestCamera(); model.refreshDevices() }
                    .buttonStyle(AuraQuietButton())
                Button("Запись экрана") { CGRequestScreenCaptureAccess() }
                    .buttonStyle(AuraQuietButton())
            }
            Button("Обновить список устройств") { model.refreshDevices() }
                .buttonStyle(AuraQuietButton())
        }
        .padding(22)
        .font(.system(size: 14))
    }
}

private struct LevelBar: View {
    var level: Float

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.08))
                Capsule()
                    .fill(Color(red: 0.545, green: 0.361, blue: 1))
                    .frame(width: max(4, geo.size.width * CGFloat(min(1, level))))
            }
        }
        .frame(height: 8)
    }
}

private struct NotifySettings: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        Form {
            Toggle("Показывать уведомления", isOn: bind(\.notifyEnabled))
            Toggle("Звук", isOn: bind(\.notifySound))
            Toggle("Только когда окно не на экране", isOn: bind(\.notifyOnlyWhenHidden))
            Toggle("Не беспокоить", isOn: bind(\.doNotDisturb))
            Text("Новое сообщение появляется своим окном в правом верхнем углу. Нажмите его, чтобы открыть чат. Если AURA уже на переднем плане, окно можно не показывать.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(22)
        .font(.system(size: 14))
    }
}

private struct ShortcutSettings: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        Form {
            Toggle("Глобально: микрофон", isOn: bind(\.globalMuteEnabled))
            ShortcutEditor(title: "Микрофон", shortcut: bind(\.muteShortcut))
            Toggle("Глобально: звук", isOn: bind(\.globalDeafenEnabled))
            ShortcutEditor(title: "Звук", shortcut: bind(\.deafenShortcut))
            Toggle("Рация включена", isOn: bind(\.pushToTalkEnabled))
            ShortcutEditor(title: "Держать, чтобы говорить", shortcut: bind(\.pushToTalkShortcut))
            Button("Разрешить мониторинг клавиатуры") { CGRequestListenEventAccess() }
                .buttonStyle(AuraQuietButton())
            Text("Глобальные сочетания работают во всей системе. Рация из другого приложения просит разрешение «Мониторинг ввода». Пока AURA на переднем плане, она работает и без него.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(22)
        .font(.system(size: 14))
    }
}

private struct ShortcutEditor: View {
    var title: String
    @Binding var shortcut: Shortcut
    @State private var recording = false

    var body: some View {
        HStack {
            Text(title)
            Spacer()
            Text(shortcut.macDisplay).foregroundStyle(AuraPaint.hint)
            Button(recording ? "Нажмите клавишу…" : "Назначить") { recording = true }
                .buttonStyle(AuraPrimaryButton())
            Button("Сброс") { shortcut = .unbound }
                .buttonStyle(AuraQuietButton())
        }
        .background(ShortcutCapture(recording: $recording, shortcut: $shortcut))
    }
}

private struct ShortcutCapture: NSViewRepresentable {
    @Binding var recording: Bool
    @Binding var shortcut: Shortcut

    func makeNSView(context: Context) -> NSView { NSView() }

    func updateNSView(_ nsView: NSView, context: Context) {
        context.coordinator.shortcut = $shortcut
        context.coordinator.stop = $recording
        context.coordinator.setRecording(recording)
    }

    static func dismantleNSView(_ nsView: NSView, coordinator: Coordinator) {
        coordinator.setRecording(false)
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator {
        var recording = false
        var shortcut: Binding<Shortcut>?
        var stop: Binding<Bool>?
        var monitor: Any?
        /// Сколько редакторов сейчас слушают клавишу. Флаг приложения меняется только по этому счётчику.
        private static var activeRecorders = 0

        func setRecording(_ next: Bool) {
            guard next != recording else {
                if next, monitor == nil { installMonitor() }
                if !next, monitor != nil { removeMonitor() }
                return
            }
            recording = next
            if next {
                Self.activeRecorders += 1
                installMonitor()
            } else {
                Self.activeRecorders = max(0, Self.activeRecorders - 1)
                removeMonitor()
            }
            DispatchQueue.main.async {
                let now = Self.activeRecorders > 0
                guard AppModel.shared.capturingShortcut != now else { return }
                AppModel.shared.capturingShortcut = now
            }
        }

        private func installMonitor() {
            guard monitor == nil else { return }
            monitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .flagsChanged]) { [weak self] event in
                guard let self, self.recording else { return event }
                if event.type == .keyDown, event.keyCode == 53 {
                    DispatchQueue.main.async { self.stop?.wrappedValue = false }
                    return nil
                }
                let name = KeyMap.name(forMacKeyCode: UInt32(event.keyCode)) ?? ""
                guard !name.isEmpty else { return event }
                if event.type == .flagsChanged, !KeyMap.modifierKeys.contains(name) { return event }
                let flags = event.modifierFlags
                let keyIsModifier = KeyMap.modifierKeys.contains(name)
                let next = Shortcut(
                    key: name,
                    command: keyIsModifier ? false : flags.contains(.command),
                    shift: keyIsModifier ? false : flags.contains(.shift),
                    option: keyIsModifier ? false : flags.contains(.option),
                    control: keyIsModifier ? false : flags.contains(.control)
                )
                DispatchQueue.main.async {
                    self.shortcut?.wrappedValue = next
                    self.stop?.wrappedValue = false
                }
                return nil
            }
        }

        private func removeMonitor() {
            guard let monitor else { return }
            NSEvent.removeMonitor(monitor)
            self.monitor = nil
        }
    }
}

private struct PrivacySettings: View {
    @ObservedObject private var model = AppModel.shared
    @State private var draft = ""
    @State private var again = ""
    @State private var current = ""
    @State private var message = ""

    var body: some View {
        Form {
            Text("Сессия и настройки зашифрованы. Без кода-пароля ключ лежит только в файле этого пользователя, и macOS не спрашивает пароль входа. Сайт не видит пути, клавиши и адрес обновлений.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            if ProfileVault.passcodeEnabled {
                SecureField("Текущий код", text: $current)
                HStack {
                    Button("Заблокировать сейчас") { model.lockNow() }
                        .buttonStyle(AuraQuietButton())
                    Button("Выключить код") { turnOff() }
                        .buttonStyle(AuraQuietButton())
                }
            } else {
                SecureField("Новый код", text: $draft)
                SecureField("Ещё раз", text: $again)
                Button("Включить код-пароль") { turnOn() }
                    .buttonStyle(AuraPrimaryButton())
            }
            Stepper(value: bind(\.lockAfterMinutes), in: 0 ... 120) {
                Text(model.settings.lockAfterMinutes == 0 ? "Автоблокировка выключена" : "Блокировать через \(model.settings.lockAfterMinutes) мин без действий")
            }
            Toggle("Инструменты разработчика", isOn: bind(\.developerTools))
            Toggle("Скрывать окно от скриншотов и демонстрации экрана", isOn: bind(\.hideFromCapture))
            Toggle("Очищать буфер обмена", isOn: bind(\.clearClipboard))
            if model.settings.clearClipboard {
                Stepper(value: bind(\.clipboardSeconds), in: 5 ... 120) {
                    Text("Через \(model.settings.clipboardSeconds) с, если копию сделали в AURA")
                }
            }
            if !message.isEmpty {
                Text(message).font(.caption).foregroundStyle(AuraPaint.hint)
            }
        }
        .padding(22)
        .font(.system(size: 14))
    }

    private func turnOn() {
        guard draft.count >= 4 else {
            message = "Минимум 4 символа"
            return
        }
        guard draft == again else {
            message = "Коды не совпали"
            return
        }
        do {
            try model.enablePasscode(draft)
            draft = ""
            again = ""
            message = "Код включён. Ключ убран из файла."
        } catch {
            message = "Не удалось включить код"
        }
    }

    private func turnOff() {
        do {
            try model.disablePasscode(current)
            current = ""
            message = "Код выключен. Ключ снова в файле этого пользователя."
        } catch {
            message = "Неверный код"
        }
    }
}

private struct UpdateSettings: View {
    @ObservedObject private var model = AppModel.shared

    var body: some View {
        Form {
            LabeledContent("Версия", value: AppVersion.current)
            Text(model.updateLabel).foregroundStyle(AuraPaint.hint)
            TextField("Адрес манифеста", text: bind(\.updateManifestUrl))
            HStack {
                Button(model.updateBusy ? "Проверяю…" : "Проверить сейчас") {
                    Task { await model.checkForUpdates(interactive: true) }
                }
                .buttonStyle(AuraPrimaryButton())
                .disabled(model.updateBusy)
                Button("Установить") { model.installOfferedUpdate() }
                    .buttonStyle(AuraPrimaryButton())
                    .disabled(model.updateBusy || !model.updateLabel.hasPrefix("Доступна"))
            }
            Text("Адрес манифеста обновлений. Архив — zip с Aura.app внутри.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Button("Открыть журнал") { NSWorkspace.shared.open(Log.directory) }
                .buttonStyle(AuraQuietButton())
            Button("Скопировать сведения для поддержки") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(model.supportInfo, forType: .string)
            }
            .buttonStyle(AuraQuietButton())
        }
        .padding(22)
        .font(.system(size: 14))
    }
}

private func bind<Value>(_ keyPath: WritableKeyPath<AuraCore.Settings, Value>) -> Binding<Value> {
    Binding(
        get: { AppModel.shared.settings[keyPath: keyPath] },
        set: { value in AppModel.shared.update { $0[keyPath: keyPath] = value } }
    )
}
