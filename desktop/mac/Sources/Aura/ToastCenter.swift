import AppKit

final class ToastCenter {
    static let shared = ToastCenter()

    private var toasts: [ToastPanel] = []
    private let width: CGFloat = 372
    private let margin: CGFloat = 16

    func present(title: String, body: String, url: String, sound: Bool) {
        if sound { NSSound(named: "Glass")?.play() }
        let panel = ToastPanel(title: title, body: body)
        panel.onClose = { [weak self, weak panel] in
            guard let self, let panel else { return }
            self.dismiss(panel)
        }
        panel.onOpen = { [weak self, weak panel] in
            AppModel.shared.openFromNotification(url)
            guard let panel else { return }
            self?.dismiss(panel)
        }
        toasts.append(panel)
        while toasts.count > 3 {
            let extra = toasts.removeFirst()
            extra.orderOut(nil)
        }
        layout()
        panel.alphaValue = 0
        panel.orderFrontRegardless()
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.18
            panel.animator().alphaValue = 1
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self, weak panel] in
            guard let self, let panel else { return }
            self.dismiss(panel)
        }
    }

    private func dismiss(_ panel: ToastPanel) {
        guard let index = toasts.firstIndex(where: { $0 === panel }) else { return }
        toasts.remove(at: index)
        NSAnimationContext.runAnimationGroup({ context in
            context.duration = 0.16
            panel.animator().alphaValue = 0
        }, completionHandler: {
            panel.orderOut(nil)
            self.layout()
        })
    }

    private func layout() {
        guard let screen = NSScreen.main else { return }
        let area = screen.visibleFrame
        var top = area.maxY - margin
        for toast in toasts.reversed() {
            let height = toast.frame.height
            top -= height
            toast.setFrameOrigin(NSPoint(x: area.maxX - width - margin, y: top))
            top -= 10
        }
    }
}

final class ToastPanel: NSPanel {
    var onClose: (() -> Void)?
    var onOpen: (() -> Void)?

    init(title: String, body: String) {
        let root = ToastCard(title: title, body: body)
        let height = root.fittedHeight
        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 372, height: height),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        isFloatingPanel = true
        level = .statusBar
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        hidesOnDeactivate = false
        isMovable = false
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient]
        root.onClose = { [weak self] in self?.onClose?() }
        root.onOpen = { [weak self] in self?.onOpen?() }
        contentView = root
    }

    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

private final class ToastCard: NSView {
    var onClose: (() -> Void)?
    var onOpen: (() -> Void)?
    private let titleField = NSTextField(wrappingLabelWithString: "")
    private let bodyField = NSTextField(wrappingLabelWithString: "")
    private let close = NSTextField(labelWithString: "✕")
    let fittedHeight: CGFloat

    init(title: String, body: String) {
        let textWidth: CGFloat = 372 - 16 - 4 - 12 - 36
        let safeTitle = title.isEmpty ? "AURA" : title
        let titleFont = NSFont.systemFont(ofSize: 15, weight: .semibold)
        let bodyFont = NSFont.systemFont(ofSize: 13)
        let titleHeight = (safeTitle as NSString).boundingRect(
            with: NSSize(width: textWidth, height: 80),
            options: [.usesLineFragmentOrigin, .usesFontLeading],
            attributes: [.font: titleFont]
        ).height
        let bodyHeight = body.isEmpty ? 0 : (body as NSString).boundingRect(
            with: NSSize(width: textWidth, height: 120),
            options: [.usesLineFragmentOrigin, .usesFontLeading],
            attributes: [.font: bodyFont]
        ).height
        let height = max(78, 16 + 16 + ceil(titleHeight) + (body.isEmpty ? 0 : 4 + ceil(bodyHeight)) + 16)
        fittedHeight = height
        super.init(frame: NSRect(x: 0, y: 0, width: 372, height: height))
        titleField.stringValue = safeTitle
        titleField.font = titleFont
        titleField.textColor = NSColor(srgbRed: 0.97, green: 0.96, blue: 0.99, alpha: 1)
        titleField.maximumNumberOfLines = 2
        titleField.drawsBackground = false
        titleField.isBordered = false
        titleField.isBezeled = false
        bodyField.stringValue = body
        bodyField.font = bodyFont
        bodyField.textColor = NSColor(srgbRed: 0.89, green: 0.87, blue: 0.95, alpha: 1)
        bodyField.maximumNumberOfLines = 4
        bodyField.drawsBackground = false
        bodyField.isBordered = false
        bodyField.isBezeled = false
        bodyField.isHidden = body.isEmpty
        wantsLayer = true
        layer?.backgroundColor = NSColor(srgbRed: 22 / 255, green: 18 / 255, blue: 34 / 255, alpha: 0.98).cgColor
        layer?.cornerRadius = 16
        layer?.borderWidth = 1
        layer?.borderColor = NSColor.white.withAlphaComponent(0.12).cgColor

        let accent = NSView(frame: NSRect(x: 16, y: 16, width: 4, height: fittedHeight - 32))
        accent.wantsLayer = true
        accent.layer?.backgroundColor = NSColor(srgbRed: 0.545, green: 0.361, blue: 1, alpha: 1).cgColor
        accent.layer?.cornerRadius = 2
        addSubview(accent)

        let eyebrow = NSTextField(labelWithString: "AURA")
        eyebrow.font = .systemFont(ofSize: 11, weight: .semibold)
        eyebrow.textColor = NSColor(srgbRed: 0.77, green: 0.71, blue: 1, alpha: 1)
        eyebrow.frame = NSRect(x: 32, y: fittedHeight - 16 - 14, width: textWidth, height: 14)
        addSubview(eyebrow)

        titleField.frame = NSRect(x: 32, y: eyebrow.frame.minY - 2 - titleHeight, width: textWidth, height: titleHeight)
        addSubview(titleField)
        if !body.isEmpty {
            bodyField.frame = NSRect(x: 32, y: titleField.frame.minY - 4 - bodyHeight, width: textWidth, height: bodyHeight)
            addSubview(bodyField)
        }

        close.font = .systemFont(ofSize: 13, weight: .medium)
        close.textColor = NSColor(srgbRed: 0.86, green: 0.84, blue: 0.93, alpha: 1)
        close.alignment = .center
        close.frame = NSRect(x: 372 - 16 - 22, y: fittedHeight - 16 - 22, width: 22, height: 22)
        addSubview(close)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func hitTest(_ point: NSPoint) -> NSView? {
        bounds.contains(point) ? self : nil
    }

    override func mouseUp(with event: NSEvent) {
        let point = convert(event.locationInWindow, from: nil)
        if close.frame.insetBy(dx: -6, dy: -6).contains(point) {
            onClose?()
        } else {
            onOpen?()
        }
    }
}
