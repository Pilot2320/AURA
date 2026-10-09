import AppKit
import AuraCore
import Carbon.HIToolbox
import GameController

final class HotkeyService {
    var onEvent: ((String) -> Void)?
    private var settings = Settings()
    private var hotKeys: [UInt32: EventHotKeyRef] = [:]
    private var handler: EventHandlerRef?
    private var handlerReady = false
    private var globalMonitor: Any?
    private var localMonitor: Any?
    private var pttDown = false
    private var capturingShortcut = false

    func setCapturing(_ value: Bool) {
        capturingShortcut = value
    }

    func apply(_ settings: Settings) {
        self.settings = settings
        installHandler()
        for (id, ref) in hotKeys {
            UnregisterEventHotKey(ref)
            hotKeys[id] = nil
        }
        if settings.globalMuteEnabled, let code = KeyMap.macKeyCode(settings.muteShortcut.key),
           !KeyMap.modifierKeys.contains(settings.muteShortcut.key) {
            register(id: 1, keyCode: code, shortcut: settings.muteShortcut)
        }
        if settings.globalDeafenEnabled, let code = KeyMap.macKeyCode(settings.deafenShortcut.key),
           !KeyMap.modifierKeys.contains(settings.deafenShortcut.key) {
            register(id: 2, keyCode: code, shortcut: settings.deafenShortcut)
        }
        installMonitors()
    }

    private func installHandler() {
        guard !handlerReady else { return }
        var types = [
            EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed)),
        ]
        let pointer = Unmanaged.passUnretained(self).toOpaque()
        InstallEventHandler(GetApplicationEventTarget(), { _, event, user -> OSStatus in
            guard let event, let user else { return OSStatus(eventNotHandledErr) }
            Unmanaged<HotkeyService>.fromOpaque(user).takeUnretainedValue().handle(event)
            return noErr
        }, 1, &types, pointer, &handler)
        handlerReady = true
    }

    private func register(id: UInt32, keyCode: UInt32, shortcut: Shortcut) {
        var ref: EventHotKeyRef?
        let hotKeyID = EventHotKeyID(signature: OSType(0x4155_5241), id: id)
        var modifiers: UInt32 = 0
        if shortcut.command { modifiers |= UInt32(cmdKey) }
        if shortcut.shift { modifiers |= UInt32(shiftKey) }
        if shortcut.option { modifiers |= UInt32(optionKey) }
        if shortcut.control { modifiers |= UInt32(controlKey) }
        let status = RegisterEventHotKey(keyCode, modifiers, hotKeyID, GetApplicationEventTarget(), 0, &ref)
        if status == noErr, let ref {
            hotKeys[id] = ref
        } else {
            Log.error("Не удалось занять сочетание \(shortcut.macDisplay): \(status)")
        }
    }

    private func handle(_ event: EventRef) {
        var hotKeyID = EventHotKeyID()
        let status = GetEventParameter(
            event,
            EventParamName(kEventParamDirectObject),
            EventParamType(typeEventHotKeyID),
            nil,
            MemoryLayout<EventHotKeyID>.size,
            nil,
            &hotKeyID
        )
        guard status == noErr else { return }
        let action = hotKeyID.id == 1 ? "toggle-mute" : "toggle-deafen"
        DispatchQueue.main.async { [weak self] in self?.onEvent?(action) }
    }

    private func installMonitors() {
        guard globalMonitor == nil else { return }
        globalMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.keyDown, .keyUp, .flagsChanged]) { [weak self] event in
            self?.handlePushToTalk(event)
        }
        localMonitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .keyUp, .flagsChanged]) { [weak self] event in
            self?.handlePushToTalk(event)
            return event
        }
    }

    private func handlePushToTalk(_ event: NSEvent) {
        guard settings.pushToTalkEnabled, !capturingShortcut else { return }
        guard let code = KeyMap.macKeyCode(settings.pushToTalkShortcut.key) else { return }
        if event.keyCode != code || event.isARepeat { return }
        let down: Bool
        if KeyMap.modifierKeys.contains(settings.pushToTalkShortcut.key) {
            guard event.type == .flagsChanged else { return }
            down = modifierDown(event, key: settings.pushToTalkShortcut.key)
        } else {
            guard modifiersMatch(event, settings.pushToTalkShortcut) else { return }
            if event.type == .keyDown { down = true }
            else if event.type == .keyUp { down = false }
            else { return }
        }
        guard down != pttDown else { return }
        pttDown = down
        let action = down ? "ptt-down" : "ptt-up"
        DispatchQueue.main.async { [weak self] in self?.onEvent?(action) }
    }

    private func modifierDown(_ event: NSEvent, key: String) -> Bool {
        switch key {
        case "Option", "RightOption": return event.modifierFlags.contains(.option)
        case "Command", "RightCommand": return event.modifierFlags.contains(.command)
        case "Shift", "RightShift": return event.modifierFlags.contains(.shift)
        case "Control", "RightControl": return event.modifierFlags.contains(.control)
        default: return false
        }
    }

    private func modifiersMatch(_ event: NSEvent, _ shortcut: Shortcut) -> Bool {
        let flags = event.modifierFlags.intersection(.deviceIndependentFlagsMask)
        func ok(_ flag: NSEvent.ModifierFlags, _ enabled: Bool) -> Bool {
            enabled ? flags.contains(flag) : !flags.contains(flag)
        }
        return ok(.command, shortcut.command) && ok(.shift, shortcut.shift)
            && ok(.option, shortcut.option) && ok(.control, shortcut.control)
    }
}

final class GamepadService {
    var onPress: ((Bool) -> Void)?
    private var down = false

    func start() {
        NotificationCenter.default.addObserver(self, selector: #selector(rebind), name: .GCControllerDidConnect, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(rebind), name: .GCControllerDidDisconnect, object: nil)
        rebind()
    }

    @objc private func rebind() {
        for controller in GCController.controllers() {
            if let pad = controller.extendedGamepad {
                pad.buttonA.pressedChangedHandler = { [weak self] _, _, pressed in self?.edge(pressed) }
                pad.rightTrigger.pressedChangedHandler = { [weak self] _, _, pressed in self?.edge(pressed) }
            } else if let pad = controller.microGamepad {
                pad.buttonA.pressedChangedHandler = { [weak self] _, _, pressed in self?.edge(pressed) }
            }
        }
    }

    private func edge(_ pressed: Bool) {
        DispatchQueue.main.async { [weak self] in
            guard let self, pressed != self.down else { return }
            self.down = pressed
            self.onPress?(pressed)
        }
    }
}
