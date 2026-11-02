# AURA Backend

Бэкенд игрового мессенджера AURA: аккаунты, кланы, чаты, голосовые комнаты, эфиры, турниры и внутренняя экономика.

**Текущая версия: 0.3.3** — источник версии: [`VERSION`](VERSION). Проект объединён с фронтендом из ветки `frontend` и обновлён до 3.1.0. Каталог магазина и кейсов публикует реализованные ресурсы этой версии; подробности и порядок обновления — в [описании управления магазином](../docs/team/shop-management-0.3.3.md). Для разработки и тестирования серверных сервисов запускать фронтенд не требуется.

## Содержание

- [Архитектура и сервисы](#архитектура-и-сервисы)
- [Локальный запуск](#локальный-запуск)
- [HTTP API](#http-api)
- [Авторизация и сессии](#авторизация-и-сессии)
- [Сообщения и WebSocket](#сообщения-и-websocket)
- [Голос и эфиры](#голос-и-эфиры)
- [Файлы](#файлы)
- [Экономика, магазин и Steam](#экономика-магазин-и-steam)
- [Настройки окружения](#настройки-окружения)
- [Тесты и проверки](#тесты-и-проверки)
- [Развёртывание и эксплуатация](#развёртывание-и-эксплуатация)
- [Диагностика](#диагностика)
- [Документация и изменения](#документация-и-изменения)

## Архитектура и сервисы

Это **пять самостоятельных Mix-приложений**, а не umbrella-проект. Команды `mix` выполняются внутри соответствующего сервиса. Общий пакет `aura_common` подключается локальной зависимостью.

Стек: Elixir, Phoenix 1.8, Bandit, Ecto/PostgreSQL, NATS JetStream, Joken/JWKS, LiveKit. Для разработки используйте Elixir 1.18+ с совместимой Erlang/OTP; проект проверялся на Elixir 1.20 / OTP 29. Dockerfile сервисов использует Elixir 1.18.

| Сервис | Порт локально | База | Ответственность |
|---|---:|---|---|
| [`auth`](auth) | 4001 | `auth` | Регистрация, почтовые коды, пароли, JWT/JWKS, refresh-сессии, баны |
| [`core`](core) | 4002 | `core` | Профили, кланы, роли, каналы, приглашения, дружба, турниры, Ауроны, магазин, Steam |
| [`messaging`](messaging) | 4003 | `messaging` | Сообщения, реакции, лички, прочитанное, места, Phoenix Channels, Presence |
| [`media`](media) | 4004 | `media` | Загрузки файлов, голосовые сессии, эфиры, подписки, доступ к LiveKit |
| [`desktop`](desktop) | 4005 | — | Установщики Mac/Windows, архивы обновлений, SSE-лента |
| [`aura_common`](aura_common) | — | — | Ошибки, параметры, проверка сессий, NATS, подписанные ссылки, представление пользователя |

```mermaid
flowchart LR
    Client[Клиент] -->|HTTP /api и WebSocket /socket| Gateway[Caddy]
    Gateway --> Auth[auth]
    Gateway --> Core[core]
    Gateway --> Messaging[messaging]
    Gateway --> Media[media]
    Gateway -->|/desktop| Desktop[desktop]
    Auth <--> NATS[NATS JetStream]
    Core <--> NATS
    Messaging <--> NATS
    Media <--> NATS
    Client <-->|Звук, видео, экран| LiveKit[LiveKit]
    LiveKit -->|Подписанные вебхуки| Media
```

Каждый сервис владеет своей БД. Чужие базы напрямую не читаются: взаимодействие идёт через NATS и внутренний HTTP API. `messaging` хранит локальные проекции пользователей, каналов, участников и файлов.

Файлы фактически хранятся **на диске media**, в production — в volume `uploads`. MinIO присутствует в инфраструктуре, но текущий код загрузок его не использует.

## Локальный запуск

Все команды ниже выполняются из **корня репозитория**, если не указан другой каталог. Их можно выполнять во встроенном терминале VS Code.

### 1. Инструменты

Нужны Elixir 1.18+ / совместимая Erlang/OTP, OpenSSL, PostgreSQL и NATS JetStream. Для инфраструктуры можно использовать Docker. Реальная регистрация требует SMTP, а звонки и эфиры — LiveKit. Node.js и pnpm нужны только для фронтенда и сборки production gateway.

```bash
elixir --version
mix --version
docker --version
```

### 2. PostgreSQL и NATS

Готовый [`infra/docker-compose.yml`](../infra/docker-compose.yml) ориентирован на production: PostgreSQL и NATS **не публикуют порты на хост**. Для Mix-сервисов, запущенных на компьютере, можно создать отдельные dev-контейнеры:

```bash
docker run -d --name aura-dev-postgres \
  -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=aura \
  -e POSTGRES_PASSWORD=aura \
  -v aura-dev-pg:/var/lib/postgresql/data \
  -v "$PWD/infra/postgres-init.sql:/docker-entrypoint-initdb.d/init.sql:ro" \
  postgres:17

docker run -d --name aura-dev-nats \
  -p 127.0.0.1:4222:4222 \
  -v aura-dev-nats:/data \
  nats:2 -js -sd /data

docker exec aura-dev-postgres pg_isready -U aura
```

Дождитесь `accepting connections`. При первом запуске на пустом volume SQL создаёт четыре базы. Пользователь/пароль `aura/aura` совпадают с dev/test-конфигурацией и предназначены для локальной разработки.

Контейнеры создаются один раз. После остановки запускайте существующие:

```bash
docker start aura-dev-postgres aura-dev-nats
```

Вместо Docker можно использовать локальный PostgreSQL: localhost:5432, пользователь `aura`, пароль `aura`, право создания БД. Не запускайте второй Postgres на занятом порту.

### 3. Ключ JWT и почта

```bash
mkdir -p services/auth/priv/keys
if [ ! -f services/auth/priv/keys/dev_jwt.pem ]; then
  openssl genrsa -out services/auth/priv/keys/dev_jwt.pem 2048
fi

if [ ! -f services/auth/.env ]; then
  cp services/auth/.env.example services/auth/.env
fi
```

Заполните `services/auth/.env` по [образцу](auth/.env.example): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM`, `SMTP_FROM_NAME`. Auth читает этот файл при запуске вне test; уже заданные переменные процесса имеют приоритет.

По умолчанию используется `smtp.gmail.com:587` с STARTTLS и проверкой сертификата; порт 465 использует TLS с начала соединения. Для SMTP указывайте пароль приложения. Без рабочей почты регистрация не завершится: код действительно отправляется на email. В тестах используется тестовый mailer.

`.env` и приватные ключи исключены из Git. Существующий RSA-ключ не перегенерируется командами выше.

### 4. Зависимости и базы

```bash
mix local.hex --force
mix local.rebar --force

for app in auth core messaging media desktop; do
  (cd "services/$app" && mix deps.get) || break
done

for app in auth core messaging media; do
  (cd "services/$app" && mix ecto.create && mix ecto.migrate) || break
done
```

При ошибке остановитесь и исправьте её перед следующим этапом. Зависимость `aura_common` подхватывается сервисами. У desktop нет Repo: команды создания БД и миграций к нему не применяются.

### 5. Запуск

```bash
sh services/dev.sh
```

Скрипт повторно применяет миграции и запускает пять приложений. Если порт NATS 4222 свободен, он попробует запустить установленный на хосте `nats-server`; при работающем dev-контейнере это не требуется. Скрипт не устанавливает зависимости и не запускает PostgreSQL.

Для отдельных терминалов VS Code:

```bash
cd services/auth  # либо core, messaging, media, desktop
mix phx.server
```

Сначала запускайте auth: остальные основные сервисы получают от него JWKS и проверяют сессии. Для интерактивной консоли: `iex -S mix phx.server`.

### 6. Проверка HTTP и gateway

```bash
for port in 4001 4002 4003 4004 4005; do
  curl --fail --silent --show-error "http://127.0.0.1:$port/health"
  echo
done
```

Ожидаемый ответ — `{"status":"ok"}`. Это проверка HTTP-процесса; она не подтверждает работу БД, NATS, SMTP или LiveKit.

Прямой запрос идёт **без `/api`**: `http://127.0.0.1:4001/auth/login`. Через gateway — `/api/auth/login`. Cookie refresh имеет путь `/api/auth`, поэтому браузерный сценарий проверяйте через общий gateway/прокси.

Если Caddy установлен на хосте, запустите его из корня:

```bash
AUTH_UPSTREAM=127.0.0.1:4001 \
CORE_UPSTREAM=127.0.0.1:4002 \
MESSAGING_UPSTREAM=127.0.0.1:4003 \
MEDIA_UPSTREAM=127.0.0.1:4004 \
DESKTOP_UPSTREAM=127.0.0.1:4005 \
caddy run --config infra/Caddyfile --adapter caddyfile
```

Gateway слушает `http://localhost:8080`. Явные upstream нужны потому, что значения по умолчанию используют `host.docker.internal` для Caddy в контейнере. Vite-прокси текущего фронтенда также поддерживает `/api` и `/socket`.

### LiveKit в разработке

LiveKit запускается отдельно. Его API key/secret должны совпадать с настройками media. Локальные значения по умолчанию находятся в [`media/config/config.exs`](media/config/config.exs).

- `LIVEKIT_URL` — адрес, доступный media для Admin API.
- `LIVEKIT_PUBLIC_URL` — адрес, доступный клиенту; возвращается в ответе API.
- LiveKit должен отправлять подписанные вебхуки на доступный ему `media /voice/webhook`.
- Базовый `/health` не требует работающего LiveKit; реальный звук/видео и отзыв допуска проверяются отдельно.

## HTTP API

Caddy снимает префикс `/api` и направляет запрос в сервис. Внутренние `/api/internal/*` закрыты на gateway; в самих сервисах требуется `X-Internal-Token`. Полный перечень методов и путей — в `lib/*_web/router.ex` каждого приложения.

| Область | Основные внешние пути | Сервис |
|---|---|---|
| Вход и регистрация | `/api/auth/register`, `/api/auth/login`, `/api/auth/email/verify`, `/api/auth/email/resend`, `/api/auth/refresh`, `/api/auth/logout` | auth |
| Настройки аккаунта | `/api/auth/settings`, `/api/auth/password`, `/api/auth/email/change`, `/api/auth/logout/all` | auth |
| Профили, дружба | `/api/users`, `/api/users/me`, `/api/users/by-nickname/:nickname`, `/api/users/me/relationships` | core |
| Кланы, роли, каналы | `/api/guilds`, `/api/guilds/:id/members`, `/api/guilds/:id/channels` | core |
| Приглашения | `/api/guilds/:id/invites`, `/api/invites/:code`, `/api/invites/:code/accept` | core |
| Турниры | `/api/guilds/:id/tournaments`, `/api/tournaments/:id/join`, `/api/tournaments/:id/finish` | core |
| Сообщения, реакции | `/api/channels/:id/messages`, `/api/messages/:id`, `/api/messages/:id/reactions` | messaging |
| Лички, прочитанное | `/api/dms`, `/api/channels/:id/read`, `/api/me/unread` | messaging |
| Места в чате | `/api/chats/:chat_id/places`, `/api/places/:id` | messaging |
| Загрузки | `/api/media/uploads`, `/api/media/files/:id` | media |
| Голос | `/api/voice/join`, `/api/voice/leave`, `/api/voice/current`, `/api/voice/state`, `/api/guilds/:id/voice` | media |
| Эфиры, подписки | `/api/streams`, `/api/streams/live`, `/api/guilds/:id/streams`, `/api/users/:id/follow`, `/api/me/following` | media |
| Экономика | `/api/economy/wallet`, `/api/economy/history`, `/api/economy/gifts`, `/api/economy/tasks/:id/claim`, `/api/economy/referrals` | core |
| Магазин | `/api/shop`, `/api/shop/inventory`, `/api/shop/items/:id/buy`, `/api/shop/cases/:id/open`, `/api/shop/equipment/:category` | core |
| Оформление, Steam | `/api/users/:id/appearance`, `/api/users/:id/steam`, `/api/users/me/steam` | core |
| Модерация | `/api/admin/users`, `/api/admin/users/:id/ban`, `/api/admin/actions` | core |
| Desktop | `/desktop/downloads`, `/desktop/updates/current`, `/desktop/updates/feed`, `/desktop/updates/files/:name` | desktop |

JSON-запросы используют camelCase; общий Plug переводит ключи в snake_case для серверной логики. Ответы формируются явно контроллерами/JSON-модулями. Успех обычно возвращает объект/массив напрямую; отдельные методы используют именованные поля `entries`, `items` и т. п.

Единый формат ошибок:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Проверьте поля",
    "fields": {"nickname": ["Этот ник уже занят"]}
  }
}
```

Основные статусы: `401` — нет действующей сессии; `403` — запрет; `404` — ресурс отсутствует/скрыт; `409` — конфликт состояния; `422` — некорректные параметры; `429` — лимит; `503` — временная недоступность зависимости. Клиент должен учитывать `error.code`.

## Авторизация и сессии

- Регистрация возвращает `202` с `challengeId`. Аккаунт создаётся после подтверждения email-кода; код действует 10 минут, разрешено 5 попыток.
- Вход по паролю возвращает сессию либо почтовый challenge, если пользователь включил код при входе.
- Access JWT подписан RS256 и действует 15 минут; claims включают `sub`, `sid`, `nickname`, issuer `aura-auth`, audience `aura`.
- Остальные сервисы проверяют подпись по JWKS и активность сессии через внутренний auth API. Ещё не истёкший JWT после отзыва сессии не открывает доступ.
- Refresh-токен хранится в БД как хеш, ротируется с сохранением session id и передаётся в HttpOnly-cookie `aura_refresh`: 30 дней, SameSite=Lax, путь `/api/auth`, Secure в production.
- Logout отзывает текущую сессию. `logout/all` и смена пароля отзывают остальные устройства, сохраняя текущую сессию. Бан отзывает все сессии.
- Открытые сокеты закрываются по сроку JWT, событиям отзыва и повторной проверке сессии раз в 30 секунд.

Для защищённых запросов нужен `Authorization: Bearer <accessToken>`. После обновления access-токена клиент переподключает WebSocket. Steam/Google OAuth в текущих роутерах не реализованы.

## Сообщения и WebSocket

WebSocket обслуживает messaging по `/socket`; Phoenix-клиент передаёт `{token: accessToken}`. Сообщения отправляются через HTTP, сокет доставляет изменения и typing.

| Топик | Доступ | Назначение |
|---|---|---|
| `channel:<id>` | По правам канала | Сообщения, реакции, typing, изменения мест |
| `guild:<id>` | Участник клана | Presence, участники/каналы, профиль, турниры, голос, эфиры |
| `user:<мой id>` | Только владелец | Лички, дружба, прочитанное, звонки, напоминания, эфиры подписок |
| `streams` | Авторизованный пользователь | Изменения публичной ленты эфиров |

Особенности:

- Новая личка разрешена с другом или участником общего клана; существующая сохраняется после прекращения дружбы.
- Сообщение содержит текст и/или свои загруженные файлы. `replyToId` — сообщение того же канала; удалённый оригинал обозначается `replyTo.deleted=true`.
- История: 50 сообщений по умолчанию, максимум 100, `before` — id сообщения. Первая страница автоматически отмечается прочитанной, пагинация назад — нет.
- `PUT /channels/:id/read` сохраняет курсор на аккаунт. Непрочитанное исключает свои/удалённые сообщения и ограничено 99.
- Сообщение лички может прийти и в канал, и в личный топик получателя; клиент объединяет его по id.
- Presence отражает подключения Phoenix. Говорящих участников LiveKit определяет SDK.
- Места — общие карточки текстового чата/лички; сервер напоминает за 2 часа и 15 минут до запланированного времени.

Межсервисные события идут в JetStream stream `AURA`, subjects `aura.>`, с полями `eventId`, `type`, `occurredAt`, `data`. Например, `guild.member_joined` обновляет проекцию messaging и превращается в клиентское `member:changed`. Имена NATS и Phoenix-событий различаются.

## Голос и эфиры

Media проверяет права и выдаёт токены. Звук/видео проходят через LiveKit, а не через Phoenix Channels.

### Голосовая комната

1. `POST /api/voice/join` с `channelId` возвращает `{session, token, url}`.
2. Клиент подключается через LiveKit SDK и включает микрофон.
3. Mute/deafen и screen state синхронизируются через `/api/voice/state` и `/api/voice/screen`; реальные треки включаются/выключаются SDK.
4. Выход: отключить LiveKit Room, затем вызвать `POST /api/voice/leave`.

Комната — `voice-<channelId>`. В БД хранится одна текущая голосовая сессия пользователя; `guildId` определяется сервером. `speakingIds` и `pingMs` в ответе не измеряют реальный звук/задержку — источник этих данных SDK.

Токен допуска действует **2 минуты**, identity имеет вид **`userId:sessionId`**. Это не ограничение длительности уже установленного звонка двумя минутами; новое подключение требует действующего токена. Поле identity нельзя целиком считать UUID пользователя.

На production signaling `/rtc*` проверяется через Caddy → media. Отзыв сессии и изменения прав запускают удаление недопущенных участников через LiveKit Admin API; дополнительная сверка — раз в 30 секунд.

### Эфиры

- `POST /api/streams` — самостоятельный эфир; `POST /api/guilds/:id/streams` — эфир клана.
- Комната — `stream-<streamId>`. Новый эфир ведущего завершает прежний.
- Отдельный чат эфира создаётся сервером в messaging с id эфира; произвольный `chatChannelId` клиента не выбирает чат.
- Ведущий публикует камеру/микрофон/экран; зритель получает токен `/api/streams/:id/token` без публикации.
- Подписанные вебхуки обрабатывают входы/выходы, зрителей и уход ведущего. Подписка хранится на ведущего, независимо от конкретного эфира.

Используйте `url` из ответа API. Внутренний `ws://livekit:7880` не является адресом браузера; в production используется `wss://lk.<домен>`.

## Файлы

`POST /api/media/uploads` принимает multipart-поле `file`. Авторизация и резерв бюджета выполняются до разбора тела. Заголовок `X-Upload-Size` указывает размер в байтах; без него резервируется максимальный размер файла.

| Ограничение | По умолчанию |
|---|---:|
| Изображение / аудио | 20 000 000 байт |
| Видео | 100 000 000 байт |
| Пользователь за московские сутки | 500 МиБ |
| Общее хранилище | 10 ГиБ |
| Параллельные загрузки пользователя / всего | 2 / 8 |
| Тайм-аут | 120 секунд |

Проверяются MIME и сигнатура; квоты сохраняются в PostgreSQL. Watchdog освобождает незавершённые резервы. Аватар/баннер дополнительно ограничен 8 МиБ и должен принадлежать пользователю.

Ответ содержит `fileId` и подписанный URL. В сообщениях передавайте fileId, а ссылку формирует сервер. `/api/media/files/:id?e=...&s=...` действует 7–8 дней; повторное чтение данных выдаёт свежую ссылку. Она предоставляет доступ без отдельной авторизации скачивающего до истечения срока.

## Экономика, магазин и Steam

Ауроны — внутренняя целочисленная валюта. Балансы, ledger, результаты операций и инвентарь хранятся в core.

- Первый вход за московские сутки — 100 Ауронов, отдельно от дейликов. Пять ежедневных заданий выбираются сервером; прогресс идёт от успешных серверных действий.
- Реферальный код фиксируется при регистрации. Возврат приглашённого спустя минимум 24 часа квалифицирует награду 150 Ауронов со следующего московского дня; worker проверяет аккаунты и выполняет выплату.
- Подарок списывается у отправителя и начисляется получателю атомарно.
- Смена ника: `POST /api/economy/nickname`, 350 Ауронов. Обычный `PATCH /api/users/me` не обходит оплату.
- Покупка/кейс проверяют `revision` каталога. Результат кейса определяется криптографическим генератором на сервере и сохраняется вместе со списанием и предметом.
- Экипировка проверяет принадлежность экземпляра и категорию.
- Обычный денежный приз турнира резервируется у создателя; отмена возвращает резерв, завершение платит зарегистрированному победителю. Спонсорские призы требуют прав магазина.

Операции, требующие идемпотентности, принимают **`Idempotency-Key`**: 16–100 символов `[A-Za-z0-9_-]`, например UUID. Повтор с тем же содержимым возвращает сохранённый результат; другой запрос с тем же ключом даёт конфликт. После сетевой ошибки повторяйте исходный ключ. Claim задания также передаёт серверный `day`.

Модерация аккаунтов требует членства в `AURA_TEAM`. Администратор магазина дополнительно должен входить в `AURA_SHOP_ADMIN_IDS`, иметь подтверждённую незабаненную identity и совпадение закреплённого хеша email. Клиент проверяет capability `manageShop`; сервер повторно проверяет права.

Steam показывает публичные данные по SteamID64/разрешённому URL с учётом `shared`. Это **не подтверждение владения** (`ownershipVerified=false`) и не OAuth. Нужен серверный `STEAM_WEB_API_KEY`. Кэш свежий 60 секунд; при сбое допустим снимок до 15 минут с `stale=true` и без устаревшей текущей игры.

Три стандартных кейса: Мэйк ап (50, без питомцев, 40/30/20/10%), Первый друг (50, питомцы blue/pink/red, 65/25/10%), Легендарный спутник (500, питомцы red/gold, 70/30%). При повторке возвращается половина стоимости, второй экземпляр не создаётся.

Сохранённая Steam-привязка читается через `GET /api/users/me/steam/link` без Valve и API key. Добавлены серверные черновики/публикации pixel-питомцев и отдельный слот `avatar` с фиксированными renderer keys; новые аватары автоматически не публикуются.

Актуальные дополнения, маршруты и ограничения фронтенд-интеграции: [backend 0.3.0, issues #31/#60/#61/#63/#64](../docs/team/backend-issues-2026-11-02.md). Базовые поля запросов и правила повторов: [экономика 0.2.0](../docs/team/economy-0.2.0.md).

Исправления безопасности 0.3.1, лимиты авторизации/сообщений и порядок применения миграции: [security-0.3.1](../docs/team/security-0.3.1.md).

## Настройки окружения

Dev-настройки находятся в `config/config.exs` / `config/dev.exs`, production — в `config/runtime.exs`. Не все production-переменные, например `DATABASE_URL` или `UPLOAD_DIR`, автоматически меняют dev-конфигурацию.

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | Собственная БД auth/core/messaging/media в prod |
| `SECRET_KEY_BASE` | Обязательный секрет Phoenix endpoint в prod |
| `INTERNAL_TOKEN` | Общий секрет внутреннего HTTP и файлов; prod: минимум 16 символов, dev-значение запрещено |
| `JWT_PRIVATE_KEY_PATH` | RSA PEM в auth/prod; локально `priv/keys/dev_jwt.pem` |
| `AUTH_URL`, `AUTH_JWKS_URL` | Проверка сессии и получение публичных ключей |
| `CORE_URL`, `MESSAGING_URL`, `MEDIA_URL` | Внутренние адреса для соответствующих HTTP-клиентов |
| `NATS_HOST` | Адрес NATS, порт в коде — 4222 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM`, `SMTP_FROM_NAME` | Отправка почты в auth |
| `LIVEKIT_URL`, `LIVEKIT_PUBLIC_URL` | Внутренний и клиентский адреса LiveKit |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Подпись токенов/вебхуков; prod-секрет минимум 32 символа |
| `UPLOAD_DIR` | Каталог файлов media в prod |
| `UPLOAD_DAILY_BYTES`, `UPLOAD_STORAGE_BYTES` | Суточный и общий бюджеты файлов в prod |
| `AURA_TEAM` | JSON: UUID аккаунта → массив разрешённых ролей команды |
| `AURA_SHOP_ADMIN_IDS` | JSON-массив 1–4 UUID; `[]` отключает допуск; пустое значение использует предусмотренный кодом список |
| `AURA_SHOP_ASSET_HOSTS` | Разрешённые HTTPS-хосты ассетов магазина через запятую |
| `STEAM_WEB_API_KEY` | Ключ Valve Web API, только в core |
| `DESKTOP_RELEASES_DIR`, `PUBLIC_BASE_URL` | Каталог сборок и внешний базовый URL desktop/prod |
| `PHX_HOST`, `PHX_SERVER`, `PORT`, `POOL_SIZE` | Host, запуск HTTP, внутренний порт, пул БД — по конфигурации сервиса/prod |

Compose также требует `DOMAIN`, `ACME_EMAIL`, `POSTGRES_PASSWORD`, `SERVER_IP` и параметры MinIO. Значения задаются в `infra/.env`; реальные секреты в репозиторий не добавляются.

## Тесты и проверки

Тестам auth/core/messaging/media нужен PostgreSQL на localhost:5432, пользователь `aura`, пароль `aura`, право создания БД `auth_test`, `core_test`, `messaging_test`, `media_test`. `MIX_TEST_PARTITION` добавляет суффикс.

```bash
# Из корня: тесты пяти сервисов, остановка цикла при первой ошибке.
for app in auth core messaging media desktop; do
  (cd "services/$app" && mix test) || break
done

# Из каталога конкретного сервиса:
mix format --check-formatted
mix test test/путь_к_тесту.exs
mix test --failed
```

В auth/core/messaging/media определён `mix precommit`: компиляция с warnings-as-errors, очистка неиспользуемых lock-записей, форматирование и тесты. Перед изменениями серверного кода выполняйте эту проверку; она может изменить форматирование и `mix.lock`. Отдельной зависимости Credo в текущих `mix.exs` нет.

Test-конфигурация отключает NATS/JWKS и часть фоновых проверок; внешние сервисы заменяются тестовыми адаптерами/upstream. Это не заменяет проверку реального SMTP, LiveKit и межсервисной доставки.

Тесты покрывают сессии, права, модерацию, сообщения/прочитанное, лички/места, файлы/квоты, голос/эфиры, экономику/идемпотентность, конкурентные списания, магазин, турниры, рефералов, Steam и desktop-каталог. Актуальные сценарии находятся в `*/test`.

## Развёртывание и эксплуатация

[`infra/docker-compose.yml`](../infra/docker-compose.yml) поднимает gateway, пять приложений, PostgreSQL, NATS, LiveKit и MinIO. В контейнерах Phoenix слушает **4000**; порты 4001–4005 относятся к локальному dev-запуску.

1. Подготовьте `infra/.env`, `infra/secrets/jwt.pem`, DNS основного домена и `lk.<домен>`, внешний IP и порты LiveKit.
2. Проверьте совпадение INTERNAL_TOKEN между сервисами/gateway и ключей media/LiveKit.
3. Перед обновлением сохраните БД, файлы, сборки и секреты.
4. Из корня репозитория:

```bash
docker compose -f infra/docker-compose.yml up -d --build
docker compose -f infra/docker-compose.yml ps
docker compose -f infra/docker-compose.yml logs --tail=100 auth core messaging media desktop
```

Dockerfile применяет миграции перед стартом приложений с БД. Desktop переопределяет команду. Запуск идёт через Mix, без собранного OTP release.

Caddy обслуживает HTTPS, маршрутизацию, лимиты тела, закрывает `/api/internal/*` и проверяет допуск LiveKit `/rtc*`. Внешние media-порты LiveKit — TCP 7881 / UDP 7882; signaling идёт через `lk.<домен>`.

[`infra/deploy.sh`](../infra/deploy.sh) рассчитан на конкретный сервер и **сбрасывает серверную копию на `origin/main`**. Он не развёртывает ветку `backend` и не предназначен для произвольной локальной папки. Публикация коммита в `backend` сама по себе не запускает этот скрипт.

### Desktop-сборки

Файлы кладутся в [`desktop/priv/releases`](desktop/priv/releases) и подхватываются без перезапуска:

| Назначение | Пример |
|---|---|
| Установщик Mac | `AURA-1.2.0.dmg` / `.pkg` |
| Установщик Windows | `AURA-1.2.0-win-x64-setup.exe` |
| Обновление Mac | `AURA-1.2.0-mac-arm64.zip` |
| Обновление Windows | `AURA-1.2.0-win-x64.zip` |
| Описание версии | `notes.txt` |

`/desktop/updates/current` возвращает обновления, `platform` уточняет платформу. `/desktop/updates/feed` — SSE-события `desktop-update`. Обновление приложения использует zip; сайт предпочитает установщик соответствующей версии, если он доступен.

### Данные и наблюдение

Сохраняйте четыре БД, особенно ledger/операции экономики, volume `uploads`, desktop-сборки, данные NATS и секреты. Наблюдайте ошибки consumers/публикаций, проверки сессий, HTTP-зависимостей, LiveKit Admin API, SMTP, Steam, свободное место и латентность БД.

JetStream использует explicit ack с ограничением повторов. Публикация события и commit БД не объединены outbox-механизмом: при сбоях возможны расхождения проекций. Денежные операции сериализуются общей advisory-блокировкой БД; HTTP-лимитаторы в памяти действуют в пределах экземпляра. Учитывайте это при масштабировании.

## Диагностика

| Симптом | Что проверить |
|---|---|
| Mix не видит проект | Текущий каталог `services/<app>` с `mix.exs` |
| БД недоступна | Готовность PostgreSQL, localhost:5432, опубликованный порт, пользователя и имя базы |
| Ошибка получения JWKS | Auth запущен первым, `AUTH_JWKS_URL` соответствует окружению |
| После входа приходит 503 | Доступность auth-проверки сессий и внутренних HTTP-зависимостей |
| Внутренний HTTP возвращает 401 | Совпадение INTERNAL_TOKEN и перезапуск после изменения env |
| Код не приходит на почту | SMTP auth, пароль приложения и сетевой доступ к SMTP |
| Refresh не отправляет cookie | Путь `/api/auth`, credentials браузерного клиента, HTTPS для Secure-cookie |
| Клан есть, но чат не обновился | NATS, stream AURA, consumer messaging и его логи |
| LiveKit не подключается | URL из API, DNS/TLS, ключи, срок токена, сессия и допуск `/rtc*` |
| Нет звука в подключённой комнате | Разрешения/треки SDK и доступность TCP/UDP LiveKit |
| Файл не открывается | Полный URL с `e`/`s`, срок подписи, общий INTERNAL_TOKEN и файл на диске |
| Экономика возвращает 409 | Баланс, revision/day, другой запрос с прежним Idempotency-Key |
| Steam возвращает 503 | Серверный API key, доступ к Valve API, срок кэша |

## Документация и изменения

- [Карта реализации и места для дополнительной проверки](../docs/backend-map.md).
- [Экономика, магазин, рефералы, турниры и Steam: 0.2.0](../docs/team/economy-0.2.0.md).
- [Сессии, допуск LiveKit и защита загрузок](../docs/team/security-0.1.14.md).
- [Общие соглашения бэкенда](../docs/team/backend.md).
- [Архитектура](../docs/architecture.md).
- [TypeScript-контракты клиента](../packages/contracts/src).
- [Правила участия](../CONTRIBUTING.md).

Часть исторических документов отстаёт от реализации. В частности, [`frontend-handoff.md`](../docs/team/frontend-handoff.md) описывает старые срок/identity LiveKit и модель чата эфира. TypeScript-контракты пока не описывают всю экономику 0.2.0. При интеграции сверяйтесь с роутерами, контроллерами, тестами и актуальными документами выше.

При изменении API обновляйте контракты и документацию вместе с кодом. Проверяйте авторизацию, отрицательные сценарии, конкурентные операции и повторы. Изменения БД оформляйте Ecto-миграциями. Версию серверного релиза поддерживайте в `services/VERSION`; версии отдельных Mix-приложений не являются общей версией бэкенда.
