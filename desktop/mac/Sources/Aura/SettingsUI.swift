import AppKit
import AuraCore
import SwiftUI

struct MainWindow: View {
    @ObservedObject private var model = AppModel.shared
    @Environment(\.openWindow) private var openWindow
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        VStack(spacing: 0) {
            if let progress = model.updateProgress {
                UpdateProgressView(progress: progress)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 9)
                    .background(.bar)
            } else if let offer = model.updateOffer, model.unlocked {
                UpdateBanner(offer: offer)
            }
            if model.findVisible && model.canUseWeb {
                FindBar()
            }
            ZStack {
                if model.unlocked {
                    AuraWebView()
                        .accessibilityHidden(model.offlineMessage != nil || model.isLoading)
                }
                if model.needsPasscode && !model.unlocked {
                    LockScreen()
                } else if let message = model.offlineMessage, model.unlocked {
                    launchCard(
                        symbol: "wifi.slash", title: "Нет подключения",
                        message: message, loading: false
                    )
                } else if !model.unlocked || model.isLoading {
                    launchCard(
                        symbol: nil, title: "AURA",
                        message: model.unlocked ? "Подключаемся к \(model.settings.serverURL.host ?? "AURA")" :
                            "Открываем защищённое хранилище", loading: true
                    )
                }
            }
        }
        .background(.background)
        .background(WindowAnchor(reopen: { openWindow(id: "main") }, settings: { openSettings() }))
        .toolbar { AuraToolbar(model: model) }
        .tint(model.palette.map { Color(nsColor: $0.accent) } ?? .accentColor)
    }

    private func launchCard(symbol: String?, title: String, message: String, loading: Bool) -> some View {
        ZStack {
            LinearGradient(colors: [.accentColor.opacity(0.14), Color(nsColor: .windowBackgroundColor)],
                           startPoint: .topTrailing, endPoint: .bottomLeading)
                .ignoresSafeArea()
            VStack(spacing: 13) {
                if let symbol {
                    Image(systemName: symbol).font(.system(size: 32)).foregroundStyle(.secondary)
                } else {
                    Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 72, height: 72)
                }
                Text(title).font(.system(.largeTitle, design: .rounded).weight(.bold))
                Text(message).foregroundStyle(.secondary).multilineTextAlignment(.center).frame(maxWidth: 360)
                if loading {
                    ProgressView().controlSize(.small).padding(.top, 5)
                } else {
                    Button("Повторить подключение", systemImage: "arrow.clockwise") { model.host?.reloadFromServer() }
                        .modifier(GlassButton(prominent: true))
                }
            }
            .padding(28)
            .frame(minWidth: 310)
            .modifier(GlassSurface())
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private enum AuraPaint {
    static let hint = Color.secondary
    static let accent = Color.accentColor
}

private struct UpdateBanner: View {
    var offer: UpdateOffer

    var body: some View {
        HStack(spacing: 12) {
            Text(offer.notes.isEmpty ? "Доступна версия \(offer.version)" : "\(offer.version) · \(offer.notes)")
                .lineLimit(1)
            Spacer()
            Button("Обновить") { AppModel.shared.downloadOfferedUpdate() }
                .disabled(AppModel.shared.updateBusy)
            .modifier(GlassButton(prominent: true))
            Button("Позже") { AppModel.shared.dismissUpdate() }
                .modifier(GlassButton())
        }
        .font(.system(size: 12))
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color(red: 0.545, green: 0.361, blue: 1).opacity(0.22))
    }
}

private struct UpdateProgressView: View {
    let progress: UpdateProgress

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Label(title, systemImage: "arrow.down.circle")
                    .font(.subheadline.weight(.medium))
                Spacer(minLength: 12)
                if let fraction = progress.fraction {
                    Text(fraction.formatted(.percent.precision(.fractionLength(0))))
                        .monospacedDigit()
                } else if progress.phase == .download, progress.bytes > 0 {
                    Text(ByteCountFormatter.string(fromByteCount: progress.bytes, countStyle: .file))
                        .monospacedDigit()
                }
            }
            if let fraction = progress.fraction {
                ProgressView(value: fraction)
                    .accessibilityLabel(title)
            } else {
                ProgressView()
                    .progressViewStyle(.linear)
                    .accessibilityLabel(title)
            }
            Text(detail).font(.caption).foregroundStyle(.secondary)
        }
        .accessibilityElement(children: .contain)
    }

    private var title: String {
        switch progress.phase {
        case .download: "Скачивание обновления"
        case .inspect: "Проверка архива"
        case .install: "Установка обновления"
        case .restart: "Перезапуск AURA"
        }
    }

    private var detail: String {
        switch progress.phase {
        case .inspect: return "Проверяем формат архива…"
        case .restart: return "Сохраняем сессию и открываем новую версию…"
        default: break
        }
        if progress.fraction == 1 {
            return progress.phase == .install ? "Проверяем подготовленное приложение…" : "Скачивание завершено"
        }
        guard let seconds = progress.remaining, seconds.isFinite else { return "Оцениваем оставшееся время…" }
        let duration = Duration.seconds(max(1, min(3600, seconds.rounded(.up))))
        let units: Set<Duration.UnitsFormatStyle.Unit> = seconds >= 60 ? [.minutes, .seconds] : [.seconds]
        let formatted = duration.formatted(.units(allowed: units, width: .abbreviated,
                                                   maximumUnitCount: 2).locale(Locale(identifier: "ru")))
        return "Осталось около \(formatted)"
    }
}

struct FindBar: View {
    @ObservedObject private var model = AppModel.shared
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(AuraPaint.hint)
            TextField("Найти на странице", text: $model.findQuery)
                .textFieldStyle(.roundedBorder)
                .focused($focused)
                .onSubmit { model.runFind(forward: true) }
            Button("Далее") { model.runFind(forward: true) }.modifier(GlassButton())
            Button("Назад") { model.runFind(forward: false) }.modifier(GlassButton())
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
        .background(.bar)
        .onAppear { focused = true }
        .onExitCommand { model.toggleFind() }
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
                .disabled(model.vaultBusy)
                .modifier(GlassButton(prominent: true))
                .keyboardShortcut(.defaultAction)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.background)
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
        .tint(model.palette.map { Color(nsColor: $0.accent) } ?? .accentColor)
        .disabled(!model.unlocked)
        .onChange(of: tab) { _, next in
            if next == 1 && model.unlocked { model.meter.start() } else { model.meter.stop() }
        }
        .onDisappear { model.meter.stop() }
        .onChange(of: model.unlocked) { _, unlocked in
            if !unlocked { model.meter.stop() }
        }
    }
}

private struct GeneralSettings: View {
    @ObservedObject private var model = AppModel.shared
    @AppStorage("showMenuBarExtra") private var showMenuBarExtra = true
    @State private var serverDraft = ""
    @State private var invalidServer = false

    var body: some View {
        Form {
            HStack {
                TextField("Сервер", text: $serverDraft)
                    .onSubmit(applyServer)
                Button("Открыть", action: applyServer)
                    .disabled(serverDraft == model.settings.serverUrl)
            }
            Text(invalidServer ? "Укажите полный адрес HTTP или HTTPS." :
                    "Текущий сервер — \(model.settings.serverUrl)")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Toggle("Запускать при входе в систему", isOn: bind(\.launchAtLogin))
            Toggle("Показывать AURA в строке меню", isOn: $showMenuBarExtra)
            Toggle("Закрывать в строку меню", isOn: bind(\.closeToTray))
            Toggle("Запускать свёрнутым", isOn: bind(\.startMinimized))
            Toggle("Поверх других окон", isOn: bind(\.alwaysOnTop))
            Toggle("Проверка орфографии", isOn: bind(\.spellcheck))
            Picker("Графика", selection: bind(\.graphics)) {
                Text("Обычная").tag(GraphicsQuality.full)
                Text("Легче").tag(GraphicsQuality.balanced)
                Text("Примитивная").tag(GraphicsQuality.primitive)
            }
            Text("Режим «Легче» уменьшает размытие на сайте. «Примитивная» также отключает тени и живой фон.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            HStack {
                Button("Папка загрузок…") { chooseDownloads() }
                    .modifier(GlassButton())
                Text(model.settings.downloadDirectory.isEmpty ? "Спрашивать каждый раз" : model.settings.downloadDirectory)
                    .lineLimit(1)
                    .truncationMode(.middle)
            }
        }
        .padding(22)
        .font(.system(size: 14))
        .onAppear { serverDraft = model.settings.serverUrl }
    }

    private func applyServer() {
        let address = serverDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: address), let scheme = url.scheme?.lowercased(),
              ["http", "https"].contains(scheme), let host = url.host, !host.isEmpty,
              url.user == nil, url.password == nil else {
            invalidServer = true
            return
        }
        invalidServer = false
        serverDraft = address
        model.update { $0.serverUrl = address }
        model.host?.load(url)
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
                Button("Streaming Tools", systemImage: "slider.horizontal.3") { model.toggleStudio(tab: "audio") }
                    .disabled(!model.canUseWeb)
                Button("Разрешить микрофон") { DeviceService.requestMicrophone(); model.refreshDevices() }
                    .modifier(GlassButton())
                Button("Разрешить камеру") { DeviceService.requestCamera(); model.refreshDevices() }
                    .modifier(GlassButton())
                Button("Запись экрана") { CGRequestScreenCaptureAccess() }
                    .modifier(GlassButton())
            }
            Button("Обновить список устройств") { model.refreshDevices() }
                .modifier(GlassButton())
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
            Button("Разрешить системные уведомления", systemImage: "bell.badge") {
                model.notifications.requestAuthorization()
            }
            Text("Нажмите уведомление, чтобы открыть чат. Системные уведомления отображаются в Центре уведомлений macOS.")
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
                .modifier(GlassButton())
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
                .modifier(GlassButton(prominent: true))
            Button("Сброс") { shortcut = .unbound }
                .modifier(GlassButton())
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
                        .modifier(GlassButton())
                    Button("Выключить код") { turnOff() }
                        .modifier(GlassButton())
                }
            } else {
                SecureField("Новый код", text: $draft)
                SecureField("Ещё раз", text: $again)
                Button("Включить код-пароль") { turnOn() }
                    .modifier(GlassButton(prominent: true))
            }
            Stepper(value: bind(\.lockAfterMinutes), in: 0 ... 120) {
                Text(model.settings.lockAfterMinutes == 0 ? "Автоблокировка выключена" : "Блокировать через \(model.settings.lockAfterMinutes) мин без действий")
            }
            Toggle("Инструменты разработчика", isOn: bind(\.developerTools))
            Toggle("Скрывать окно в совместимых средствах захвата", isOn: bind(\.hideFromCapture))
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
            if let progress = model.updateProgress {
                UpdateProgressView(progress: progress)
            }
            TextField("Адрес манифеста", text: bind(\.updateManifestUrl))
                .disabled(model.updateBusy)
            HStack {
                Button(model.updateBusy && model.updateProgress == nil ? "Проверяю…" : "Проверить сейчас") {
                    Task { await model.checkForUpdates(interactive: true) }
                }
                .modifier(GlassButton(prominent: true))
                .disabled(model.updateBusy)
                Button("Скачать и установить") { model.downloadOfferedUpdate() }
                    .modifier(GlassButton(prominent: true))
                    .disabled(model.updateBusy || !model.updateLabel.hasPrefix("Доступна"))
            }
            Text("Обновления с сервера AURA устанавливаются после перезапуска. Ссылки из других каталогов открываются в браузере.")
                .font(.system(size: 13))
                .foregroundStyle(AuraPaint.hint)
                .fixedSize(horizontal: false, vertical: true)
            Button("Открыть журнал") { NSWorkspace.shared.open(Log.directory) }
                .modifier(GlassButton())
            Button("Скопировать сведения для поддержки") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(model.supportInfo, forType: .string)
            }
            .modifier(GlassButton())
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
