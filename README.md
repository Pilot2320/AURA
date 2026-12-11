# AURA

**Игровой мессенджер с кланами, голосовыми лобби, стримами, турнирами и кастомизацией.**

AURA — кроссплатформенная альтернатива Discord с собственным интерфейсом в стилях **Liquid Glass** и **HUD**. Построена на микросервисной событийной архитектуре (Elixir/Phoenix + NATS JetStream + PostgreSQL) и современном веб-фронтенде (React 19 + TypeScript + Feature-Sliced Design).

| Компонент | Версия | Стек |
|---|---|---|
| Web | `3.11.1` | React 19, Vite 8, TypeScript, TanStack Router/Query, Zustand, Tailwind CSS 4 |
| Backend | `0.3.3` | 5 сервисов на Elixir / Phoenix 1.8, Bandit, Ecto / PostgreSQL 17, NATS JetStream |
| Voice & Video | — | LiveKit (WebRTC) |
| Desktop | — | Windows & macOS клиенты с автообновлением через сервис `desktop` |
| Android | — | Kotlin, AndroidX, WebView-оболочка (`apps/android`) |

---

## Возможности

- **Аккаунты и безопасность:** регистрация с подтверждением email кодом, вход по JWT (`RS256` / JWKS) + `refresh`-токен в `httpOnly` cookie, 2FA, сброс пароля по подтверждённой почте, управление сессиями, привязка Steam, защита от брутфорса и rate-limiting.
- **Кланы, каналы и роли:** создание серверов (кланов), текстовые и голосовые каналы, роли и права доступа, ссылки-приглашения с превью без входа, список участников со статусом онлайн.
- **Real-time чат:** Phoenix Channels + Presence, мгновенная доставка сообщений, история с пагинацией, ответы (reply/thread), реакции-эмодзи, индикатор «печатает…», редактирование/удаление сообщений, счётчики непрочитанного, личные сообщения и заявки в друзья, «Места» с напоминаниями.
- **Голос и стримы:** голосовые каналы и звонки 1-на-1 через LiveKit (WebRTC), демонстрация экрана и прямые эфиры с отдельным чатом и подписками на ведущих, индикатор говорящего в HUD.
- **Медиа:** загрузка изображений, видео, голосовых сообщений и кружков через `media` с квотами и подписанными ссылками.
- **Турниры:** создание турниров, запись команд, призовой фонд в Auron, статусы и таймер отсчёта.
- **Экономика, магазин и питомцы:** внутренняя валюта **Auron**, ежедневные награды, рефералы, кейсы и каталог кастомизации (темы оформления, рамки профиля, анимированные питомцы), встроенный редактор пиксельных питомцев (`/shop/pets/editor`).
- **Художественная коллекция:** **20 паков · 640 скинов · 1 920 анимаций · 1 920 звуков** от **Design by Lease** и **Agugis** — см. [`AURA Collection/README.md`](AURA%20Collection/README.md).

---

## Архитектура

```mermaid
flowchart LR
    Client["Web / Desktop / Android"] -->|HTTP /api/* и WS /socket| Gateway["Caddy API Gateway"]
    Gateway --> Auth["auth :4001"]
    Gateway --> Core["core :4002"]
    Gateway --> Messaging["messaging :4003"]
    Gateway --> Media["media :4004"]
    Gateway -->|/desktop/*| Desktop["desktop :4005"]

    Auth <--> NATS["NATS JetStream"]
    Core <--> NATS
    Messaging <--> NATS
    Media <--> NATS

    Auth --> PG1[("PostgreSQL: auth")]
    Core --> PG2[("PostgreSQL: core")]
    Messaging --> PG3[("PostgreSQL: messaging")]
    Media --> PG4[("PostgreSQL: media")]
    Media --> Uploads[("Volume: uploads")]

    Client <-->|WebRTC| LiveKit["LiveKit :7880"]
    LiveKit -->|Webhooks| Media
```

Каждый микросервис владеет собственной базой данных PostgreSQL. Межсервисное взаимодействие строится через события **NATS JetStream** и внутренние HTTP-запросы. Аутентификация выполняется автономно: `auth` подписывает JWT ключом `RS256` и публикует `JWKS`, остальные сервисы проверяют токены локально.

Подробнее: [docs/architecture.md](docs/architecture.md) · [services/README.md](services/README.md).

---

## Структура репозитория

```text
apps/
  web/                Фронтенд (React 19, Vite 8, TypeScript, FSD)
  android/            Android-клиент (Kotlin, AndroidX, WebView)
packages/
  contracts/          Общие TypeScript-типы API и real-time событий
  design-tokens/      Цвета, эффекты Liquid Glass, отступы, логотипы
  email-templates/    HTML/text-шаблоны писем
services/
  auth/               Аутентификация, сессии, email-коды, JWT/JWKS (:4001)
  core/               Профили, кланы, каналы, турниры, экономика, магазин, Steam (:4002)
  messaging/          Сообщения, Phoenix Channels, Presence, места (:4003)
  media/              Загрузка файлов, голос и эфиры LiveKit (:4004)
  desktop/            Раздача сборок и автообновлений Windows/macOS (:4005)
  aura_common/        Общая библиотека для Elixir-сервисов
infra/                Docker Compose, Caddyfile, Dockerfile, postgres-init.sql
tests/                Браузерные e2e-тесты (Playwright)
docs/                 Архитектура, ADR, описания фронтенда и тестирования
AURA Collection/      Коллекция персонажей (20 паков, 640 скинов, анимации и звуки)
AURA Profile/         Материалы и превью оформления профиля
AURA Themes/          Пак тем оформления и документация к ним
```

---

## Быстрый старт

### Требования

- **Node.js 22+** и **pnpm** (`corepack enable` или `npm i -g pnpm`)
- **Elixir 1.18+** / Erlang OTP 27+ (для локального запуска бэкенда)
- **Docker** (для PostgreSQL, NATS и production-сборки)

### Фронтенд

```bash
pnpm install
cp apps/web/.env.example apps/web/.env
pnpm dev          # http://localhost:5173
```

### Бэкенд и инфраструктура

```bash
# 1. PostgreSQL и NATS для локальной разработки
docker run -d --name aura-dev-postgres \
  -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=aura -e POSTGRES_PASSWORD=aura \
  -v aura-dev-pg:/var/lib/postgresql/data \
  -v "$PWD/infra/postgres-init.sql:/docker-entrypoint-initdb.d/init.sql:ro" \
  postgres:17

docker run -d --name aura-dev-nats \
  -p 127.0.0.1:4222:4222 \
  -v aura-dev-nats:/data \
  nats:2 -js -sd /data

# 2. Dev JWT-ключ
mkdir -p services/auth/priv/keys
openssl genrsa -out services/auth/priv/keys/dev_jwt.pem 2048

# 3. Зависимости и миграции
for app in auth core messaging media; do
  (cd "services/$app" && mix deps.get && mix ecto.create && mix ecto.migrate)
done

# 4. Запуск всех сервисов (порты 4001–4005)
cd services && sh dev.sh
```

Подробная инструкция по переменным окружения, SMTP, LiveKit и продакшн-деплою — в [`services/README.md`](services/README.md).

### Production (Docker Compose)

```bash
cp infra/.env.example infra/.env   # заполните секреты, DOMAIN, SMTP, LiveKit
mkdir -p infra/secrets
openssl genrsa -out infra/secrets/jwt.pem 2048
docker compose -p infra -f infra/docker-compose.yml up -d --build
```

### Android

Инструкция по сборке — в [`apps/android/README.md`](apps/android/README.md).

---

## Проверки и тесты

```bash
# Фронтенд и пакеты
pnpm lint
pnpm typecheck
pnpm test
pnpm build

# Отдельный Elixir-сервис (например, services/auth)
mix format --check-formatted
mix compile --warnings-as-errors
mix test
```

E2E-тестирование (Playwright): [docs/system-testing.md](docs/system-testing.md) · [docs/mobile-testing.md](docs/mobile-testing.md).

---

## Документация

- [Архитектура системы](docs/architecture.md)
- [Бэкенд: сервисы, запуск, API](services/README.md) · [Карта бэкенда](docs/backend-map.md)
- [Фронтенд: структура и расширение](docs/frontend.md)
- [Дизайн-система](docs/design.md) · [Темы и профиль](docs/frontend-design.md) · [Коллекция](docs/frontend-collection.md) · [Экономика](docs/frontend-economy.md)
- [Архитектурные решения (ADR)](docs/adr)
- [История изменений](CHANGELOG.md)

### Художественные материалы

- [AURA Collection — 20 паков, 640 персонажей](AURA%20Collection/README.md) · [Галерея](AURA%20Collection/GALLERY.md) · [Интеграция](AURA%20Collection/INTEGRATION.md)
- [AURA Profile — превью оформления профиля](AURA%20Profile/PREVIEWS.md)
- [AURA Themes — превью тем оформления](AURA%20Themes/PREVIEWS.md)
