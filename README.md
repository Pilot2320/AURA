# AURA Desktop

Нативные клиенты мессенджера [auraoff.space](https://auraoff.space): macOS на Swift и Windows на C#. Окно открывает сам сайт, поэтому чаты, кланы и голос остаются общими с браузером. Оболочка добавляет установку в один щелчок, уведомления, шифрование локального профиля, выбор микрофона, камеры и экрана и подготовку к LiveKit.

Сайт и сервисы живут в ветках `main`, `frontend` и `backend`. Здесь только десктоп.

## Поставить

Подробно: [desktop/INSTALL.md](desktop/INSTALL.md).

- Mac: [desktop/releases/AURA-1.0.0.pkg](desktop/releases/AURA-1.0.0.pkg) — двойной щелчок, приложение оказывается в «Программах». Образ: [AURA-1.0.0.dmg](desktop/releases/AURA-1.0.0.dmg).
- Windows: [desktop/releases/AURA-1.0.0-win-x64-setup.exe](desktop/releases/AURA-1.0.0-win-x64-setup.exe) — двойной щелчок, ярлык на рабочем столе.

![Окно AURA, если сервер не ответил](docs/screenshots/macos-offline.png)

## Что внутри

Исходники: `desktop/mac` (Swift) и `desktop/windows` (C#). Общий мост страницы и оболочки — `desktop/bridge/aura-bridge.js`. Договорённость, как клиент говорит с сайтом, с обновлениями и с будущим LiveKit — [desktop/PROTOCOL.md](desktop/PROTOCOL.md).
