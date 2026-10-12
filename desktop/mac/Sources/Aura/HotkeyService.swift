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
        guard value != capturingShortcut else { return }
        capturingShortcut = value
        apply(settings)
    }

    func apply(_ settings: Settings) {
        self.settings = settings
        installHandler()
        unregisterAll()
        if !capturingShortcut {
            if settings.globalMuteEnabled, let code = KeyMap.macKeyCode(settings.muteShortcut.key),
               !KeyMap.modifierKeys.contains(settings.muteShortcut.key) {
                register(id: 1, keyCode: code, shortcut: settings.muteShortcut)
            }
            if settings.globalDeafenEnabled, let code = KeyMap.macKeyCode(settings.deafenShortcut.key),
               !KeyMap.modifierKeys.contains(settings.deafenShortcut.key) {
                register(id: 2, keyCode: code, shortcut: settings.deafenShortcut)
            }
        }
        installMonitors()
    }

    private func unregisterAll() {
        for (_, ref) in hotKeys {
            UnregisterEventHotKey(ref)
        }
        hotKeys.removeAll()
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
        guard !capturingShortcut else { return }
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
        if !settings.pushToTalkEnabled {
            if let globalMonitor { NSEvent.removeMonitor(globalMonitor) }
            if let localMonitor { NSEvent.removeMonitor(localMonitor) }
            self.globalMonitor = nil
            self.localMonitor = nil
            releasePushToTalk()
            return
        }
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
            if event.type == .keyUp, pttDown {
                down = false
            } else {
                guard modifiersMatch(event, settings.pushToTalkShortcut) else { return }
                if event.type == .keyDown { down = true }
                else if event.type == .keyUp { down = false }
                else { return }
            }
        }
        guard down != pttDown else { return }
        pttDown = down
        let action = down ? "ptt-down" : "ptt-up"
        DispatchQueue.main.async { [weak self] in self?.onEvent?(action) }
    }

    private func releasePushToTalk() {
        guard pttDown else { return }
        pttDown = false
        DispatchQueue.main.async { [weak self] in self?.onEvent?("ptt-up") }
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
    private var held = Set<ObjectIdentifier>()

    func start() {
        NotificationCenter.default.addObserver(self, selector: #selector(rebind), name: .GCControllerDidConnect, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(rebind), name: .GCControllerDidDisconnect, object: nil)
        rebind()
    }

    @objc private func rebind() {
        let apply = { [weak self] in
            guard let self else { return }
            var alive = Set<ObjectIdentifier>()
            for controller in GCController.controllers() {
                if let pad = controller.extendedGamepad {
                    alive.insert(ObjectIdentifier(pad.buttonA))
                    alive.insert(ObjectIdentifier(pad.rightTrigger))
                    pad.buttonA.pressedChangedHandler = { [weak self] button, _, pressed in
                        self?.setHeld(ObjectIdentifier(button), pressed)
                    }
                    pad.rightTrigger.pressedChangedHandler = { [weak self] button, _, pressed in
                        self?.setHeld(ObjectIdentifier(button), pressed)
                    }
                } else if let pad = controller.microGamepad {
                    alive.insert(ObjectIdentifier(pad.buttonA))
                    pad.buttonA.pressedChangedHandler = { [weak self] button, _, pressed in
                        self?.setHeld(ObjectIdentifier(button), pressed)
                    }
                }
            }
            self.held = self.held.intersection(alive)
            self.publish()
        }
        if Thread.isMainThread { apply() } else { DispatchQueue.main.async(execute: apply) }
    }

    private func setHeld(_ id: ObjectIdentifier, _ pressed: Bool) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if pressed { self.held.insert(id) } else { self.held.remove(id) }
            self.publish()
        }
    }

    private func publish() {
        let next = !held.isEmpty
        guard next != down else { return }
        down = next
        onPress?(next)
    }
}
