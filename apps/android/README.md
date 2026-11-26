# AURA для Android

Клиент написан на Kotlin и использует AndroidX и системный WebView. Он открывает
интерфейс AURA на `https://auraoff.space/` и использует его сессию, API и сокеты.
После обновления сайта изменения веб-интерфейса становятся доступны в клиенте.

## Локальная сборка

Нужны JDK 17 и Android SDK 36. Android Studio может установить SDK
и открыть каталог `apps/android` как отдельный проект. У командной строки должен
быть настроен `ANDROID_HOME` либо `sdk.dir` в локальном `local.properties`.

```powershell
.\apps\android\gradlew.bat -p apps/android :app:assembleDebug :app:lintDebug
adb install -r apps/android/app/build/outputs/apk/debug/app-debug.apk
```

Проверка рассчитана на Android 8 и новее. Основные сценарии описаны в
[памятке мобильной проверки](../../docs/mobile-testing.md). Тестовая сборка открывает рабочий
сайт, поэтому для ручных проверок нужен тестовый аккаунт.

## Распространение

Для публикации нужна подписанная release-сборка. Сайт подхватит её при появлении
поля `android: { version, filename, url }` в ответе `GET /desktop/downloads`.
Публикация ведётся в [#85](https://github.com/Pilot2320/AURA/issues/85).
Отсутствие поля совместимо с текущим каталогом Windows и macOS.

Фоновые уведомления и системный экран входящего звонка зависят от задач
[#83](https://github.com/Pilot2320/AURA/issues/83) и
[#84](https://github.com/Pilot2320/AURA/issues/84).
