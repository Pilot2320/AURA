# Архитектура AURA

```text
Клиенты: Web (apps/web) · Desktop (Windows / macOS) · Android (apps/android)
   │  HTTP /api/*, /desktop/*      WebSocket /socket
   ▼                                ▼
Caddy — API Gateway (infra/gateway.caddy)
   │
   ├── auth       (:4001)  регистрация, вход, email-коды, JWT/JWKS, баны
   ├── core       (:4002)  профили, кланы, каналы, роли, турниры, экономика, магазин, Steam
   ├── messaging  (:4003)  сообщения, Phoenix Channels, Presence, места
   ├── media      (:4004)  файлы, клипы, голосовые комнаты и эфиры (LiveKit)
   └── desktop    (:4005)  установщики, архивы обновлений и SSE-лента
            │
     NATS JetStream (события) · PostgreSQL (БД на сервис) · Volume uploads · LiveKit (WebRTC)
```

## Принципы

1. **Контракты в одном месте.** Общие типы, которыми обмениваются фронт и сервисы, хранятся в `packages/contracts`.
   Изменили ответ API → обновили контракт → TypeScript подсветит нужные правки на фронте.
2. **Сервис владеет своими данными.** Никто не читает чужую базу напрямую; обмен данными идёт через события **NATS JetStream** и внутренний HTTP API. `messaging` держит локальные проекции пользователей, каналов, участников и файлов.
3. **Автономная аутентификация.** `auth` подписывает JWT ключом `RS256` и публикует `JWKS`. Остальные сервисы проверяют токены локально без синхронного запроса в `auth`.
4. **Фронтенд без моков.** Все экраны работают с реальными сервисами через `RealtimeTransport` и REST API.
5. **Дизайн через токены.** Компоненты используют переменные из `packages/design-tokens/tokens.css`, что позволяет переключать темы (Liquid Glass, HUD, пользовательские наборы) без переписывания UI.

## Real-time

Сервис `messaging` публикует события в Phoenix Channels (`channel:<id>`, `guild:<id>`, `user:<id>`). Имена и форма событий описаны в `packages/contracts/src/events.ts`. На фронтенде используется абстракция `shared/api/phoenixApp.ts` (экземпляр `realtime` в `shared/api/index.ts`).

## Файлы и медиа

Загружаемые файлы сохраняются сервисом `media` на диск (в production — Docker-том `uploads`) и отдаются по подписанным ссылкам с проверкой доступа. См. [services/README.md](../services/README.md).
