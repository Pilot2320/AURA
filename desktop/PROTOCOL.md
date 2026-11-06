# Протокол десктоп-клиента AURA

Один контракт для macOS и Windows. Страница не вызывает нативный код напрямую: она шлёт сообщения мосту, оболочка отвечает через `window.auraDesktop`.

Канонический скрипт: `bridge/aura-bridge.js`. Версия приложения: файл `VERSION` и константа `AppVersion` в `AuraCore` (Swift) и `Aura.Core` (C#). Эти три места поднимаются вместе.

## Сообщение страницы

```json
{ "id": "1", "method": "getSettings", "params": {} }
```

Ответ оболочки — вызов

```js
window.auraDesktop.__resolve(id, base64utf8json)
window.auraDesktop.__reject(id, "текст")
```

Событие оболочки:

```js
window.auraDesktop.__emit("hotkey", { "action": "toggle-mute" })
```

Перед скриптом оболочка задаёт `window.__AURA_DESKTOP_BOOT = { platform, version }`.
`platform`: `mac` или `windows`.

## Методы

Страница может звать только этот список. `updateSettings` со страницы принимает не все поля: адрес сервера, адрес обновлений, автозапуск и папку загрузок меняет только окно настроек.

| Метод | Параметры | Ответ |
|---|---|---|
| `ready` | `url`, `title` | `null` |
| `getInfo` | — | `platform`, `version`, `serverUrl` |
| `getSettings` | — | объект настроек |
| `updateSettings` | частичный объект | новые настройки |
| `listDevices` | — | `{ devices: [{ id, name, kind }] }` |
| `listCaptureTargets` | — | `{ targets: [{ id, name, kind: "screen" }] }` |
| `reportWebDevices` | `{ devices: [{ kind, label, deviceId }] }` | `null` |
| `devicesChanged` | — | `null`, оболочка перечитывает устройства |
| `notify` | `title`, `body`, `tag`, `url` | `null` |
| `setBadge` | `count`, `title` | `null` |
| `setPresence` | `presence` (`online`, `idle`, `dnd`, `invisible`) | `null` |
| `setActivity` | `text` | `null` |
| `openExternal` | `url` http(s) | `null` |
| `download` | `url`, `filename` | `null` |
| `windowControl` | `action`: `minimize`, `toggleMaximize`, `close`, `fullscreen` | `null` |
| `setZoom` | `delta` или `value` (0.7–1.6) | `{ zoom }` |
| `openFind` | — | `null` |
| `openSettings` | — | `null` |
| `checkForUpdates` | — | состояние проверки |
| `reload` | — | `null` |
| `flash` | — | `null` |
| `log` | `level`, `message` | `null` |

Поля, которые страница может менять через `updateSettings`: `microphoneName`, `speakerName`, `cameraName`, `inputMode` (`voiceActivity` или `pushToTalk`), `notifyEnabled`, `doNotDisturb`, `echoCancellation`, `noiseSuppression`, `autoGain`, `captureSurface` (`monitor`, `window`, `browser` или пусто), `captureTargetName`.

## LiveKit

Самого звонка в оболочке нет: голос, камера и демонстрация экрана пойдут через LiveKit на странице. Клиент готовит устройства.

`window.__AURA_MEDIA`:

- `preferences()` — выбранные имена устройств, обработка звука и предпочтение демонстрации
- `reopen(constraints)` — новый `getUserMedia` с этими устройствами, чтобы LiveKit заменил дорожку
- `shareScreen()` — `getDisplayMedia` с сохранённым `captureSurface`
- `listCaptureTargets()` — экраны этого компьютера

`getUserMedia` получает `deviceId` выбранного микрофона и камеры. Включённые эхоподавление, шумоподавление и автоуровень дописываются в аудио constraints, если страница их не задала. Выключенный флажок снимает обработку. `getDisplayMedia` получает `displaySurface` и `cursor: "always"`. Имя экрана страница читает из `preferences().captureTargetName`: системный диалог сам выбрать монитор по имени не умеет. Смена динамика вызывает `setSinkId` у `audio` и `video`, где браузер это поддерживает. Событие `capture`: `{ active, name }` в начале и конце демонстрации. `getInfo` отвечает `mediaTransport: "livekit"`.

## События

| Событие | Полезная нагрузка |
|---|---|
| `settings` | полный объект настроек |
| `hotkey` | `action`: `toggle-mute`, `toggle-deafen`, `toggle-screen`, `ptt-down`, `ptt-up`, `leave` |
| `capture` | `active`, `name` |
| `navigate` | `url` внутри сервера |
| `notification-click` | `url` (путь сайта, если есть) |
| `find` | `query`, `forward` |

Голос: если страница определила `window.__auraVoice.command(action)` и `snapshot()`, мост зовёт их. Иначе нажимает кнопки HUD (`Микрофон`, `Звук`, `Экран`, `Выйти`). Локальные аудиодорожки `getUserMedia` дополнительно включаются и выключаются по снимку.

Уведомления из ленты: если страница выставила `window.__auraDesktopNotifications`, мост не следит за `article.msg` сам (это делает веб-приложение). На уже выложенном сайте флага нет, и мост считает новые сообщения сам, пропуская пакеты истории длиннее двух.

## Настройки

Файл `settings.json`, схема `schema: 1`. Неизвестные поля сохраняются при следующем сохранении только если их понимает клиент; при чтении отсутствующие поля получают значения по умолчанию.

Сочетание клавиш:

```json
{ "key": "M", "command": true, "shift": true, "option": false, "control": false }
```

`command` — ⌘ на Mac и Ctrl на Windows. `key` — литера `A`–`Z`, цифра, `Space`, `F1`–`F12`, стрелки, `RightOption`, `RightCommand`, `RightControl`, `RightShift`, `Option`, `Command`, `Control`, `Shift`. Пустой `key` значит «не назначено».

## Обновления

Сервис `desktop` в ветке `main` публикует каталог файлов. Клиенты 2.x проверяют каталог при запуске и каждые 20 минут. Следующие примеры ленты и архивов относятся к macOS и клиентам Windows 1.x.

Проверка, по умолчанию `https://auraoff.space/desktop/updates/current?platform=darwin-arm64`:

```json
{ "current": "1.0.1", "update": null }
```

или, если сборка новее установленной:

```json
{
  "current": "1.0.1",
  "update": {
    "version": "1.0.1",
    "notes": "текст",
    "platform": "darwin-arm64",
    "url": "https://auraoff.space/desktop/updates/files/AURA-1.0.1-mac-arm64.zip"
  }
}
```

Старый файл тоже принимается:

```json
{
  "version": "1.0.1",
  "notes": "текст",
  "platforms": { "darwin-arm64": { "url": "https://…/Aura.zip" } }
}
```

Лента `GET /desktop/updates/feed?platform=darwin-arm64`, `Content-Type: text/event-stream`. Событие, на которое клиент показывает полоску и, если окно не активно, уведомление:

```
event: desktop-update
data: {"version":"1.0.1","notes":"текст","platform":"darwin-arm64","url":"https://…/Aura.zip"}

```

Комментарии `: ping` клиент пропускает. Если лента недоступна, он молча переподключается и не мешает работе. Скачивание начинается только по кнопке «Обновить». Ключи платформ: `darwin-arm64`, `darwin-x64`, `windows-x64`, `windows-arm64`. Архив — ZIP с `AURA.app` или с опубликованной папкой Windows. macOS 2.x скачивает ZIP из официального каталога по HTTPS без перенаправлений. Клиент проверяет формат архива, идентификатор, версию, архитектуру и целостность приложения перед заменой. Окно показывает прогресс скачивания и распаковки. Замена происходит после выхода процесса.

### Windows 2.x

- Каталог: `https://auraoff.space/desktop/updates/current?platform=windows-x64`.
- Пакет: `https://auraoff.space/desktop/updates/files/AURA-<версия>-win-x64.zip`. HTTP-перенаправления отклоняются.
- Архив содержит ровно два файла верхнего уровня: `setup.exe` и `setup.sig`. Подпись ECDSA P-256 / SHA-256 хранится в 64-байтном формате IEEE P1363.
- Подписываются UTF-8 байты строки `AURA-WINDOWS-UPDATE-V2\n<версия>\nwindows-x64\n<SHA-256 setup.exe, верхний регистр>\n`.
- Открытый ключ входит в подписанный клиент. После проверки подписи мастер запускается по нажатию «Обновить». Формат архива отличается от формата Windows 1.x.
- Скрипты и модели камеры доступны внутри WebView2 по точным путям `/__aura_streaming_v2/` на origin AURA. C# возвращает их из ресурсов сборки. CSP этого Worker разрешает загрузку только его локальных ресурсов. Фон и маска меняются без перепубликации дорожки.

Клиент читает семантические токены текущей темы (`--bg`, `--text`, `--text-muted`, `--theme-surface`, `--theme-dense`, `--surface-soft-border`, `--accent`, `--accent-contrast`). Студия наследует их в CSS. Сообщение `desktopPalette` передаёт нативному окну только проверяемые цвета `#RRGGBB`.

Ссылки `aura://invite/КОД` и `aura://home/dm/…` открывают тот же путь на настроенном сервере.

### macOS 2.x

Студия отправляет `studioOpen`, `studioSave` и `studioBackground` через основной мост. Параметры сохраняются в профиле AURA. Диагностика использует счётчики LiveKit/WebRTC и публичный endpoint сервиса desktop.

Два обработчика WebKit с ответом работают только для главного фрейма выбранного сервера. `auraVision` получает уменьшенный JPEG кадра для локального анализа и возвращает маску человека и координаты глаз. `auraDisplay` открывает системный диалог ScreenCaptureKit. Выбранный экран или окно попадает в видеодорожку LiveKit. При включённом системном звуке дорожка не включает звук самой AURA.
