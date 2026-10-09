# Как поставить AURA

Один файл на систему. Исходники клиента лежат в `desktop/`, сами установщики — в `desktop/releases/`.

| Система | Файл | Что делает двойной щелчок |
|---|---|---|
| macOS 14 и новее | [AURA-1.0.0.pkg](releases/AURA-1.0.0.pkg) | Открывает «Установку программ» и кладёт AURA в «Программы» |
| macOS, если удобнее образ | [AURA-1.0.0.dmg](releases/AURA-1.0.0.dmg) | Окно с приложением и ссылкой на «Программы» |
| Windows 10/11, 64-bit | [AURA-1.0.0-win-x64-setup.exe](releases/AURA-1.0.0-win-x64-setup.exe) | Ставит программу в профиль пользователя, ярлык на рабочий стол и в «Пуск», ссылки `aura://` |

Интернет для установки не нужен: в Windows-файл уже входит среда .NET. На Windows 11 WebView2 уже есть; на Windows 10 он ставится вместе с обновлениями Edge. Если его нет, окно при первом запуске подскажет, что компоненту не хватает.

macOS при первом запуске спросит микрофон, камеру и, когда включите демонстрацию, запись экрана.

Сайт `https://auraoff.space` открывается внутри окна. Если сервер не ответит за 20 секунд, клиент пишет «Нет связи с AURA» и предлагает повторить.

Голос, видео и демонстрация экрана пойдут через LiveKit на стороне сайта. Клиент уже выбирает микрофон, динамики, камеру и экран и подставляет их в запрос страницы. Контракт — в [PROTOCOL.md](PROTOCOL.md).

## Снимки

Окно на macOS, пока идёт подключение:

![Подключение](../docs/screenshots/macos-connecting.png)

Если сервер не ответил:

![Нет связи](../docs/screenshots/macos-offline.png)

## Сборка заново

macOS, из `desktop/mac`:

```bash
swift test
scripts/bundle.sh
```

Появятся `dist/AURA-1.0.0.dmg` и `dist/AURA-1.0.0.pkg`.

Windows, из `desktop/windows` (нужны .NET 10 SDK и [NSIS](https://nsis.sourceforge.io/)):

```powershell
dotnet publish Aura\Aura.csproj -c Release -r win-x64 --self-contained true -p:DebugType=none -p:DebugSymbols=false
makensis -INPUTCHARSET UTF8 -DSTAGE=Aura\bin\Release\net10.0-windows10.0.17763.0\win-x64\publish installer\Aura.nsi
```

Готовый `AURA-1.0.0-win-x64-setup.exe` окажется рядом со скриптом.
