# Архитектура AURA

```
Браузер (apps/web)
   │  HTTP /api/*         WebSocket /socket
   ▼                       ▼
Caddy — API Gateway (infra/Caddyfile)
   │
   ├── auth       регистрация, вход, JWT
   ├── core       пользователи, серверы, каналы, роли, турниры
   ├── messaging  сообщения, Phoenix Channels, Presence
   └── media      файлы, клипы, токены LiveKit
            │
     NATS (события между сервисами) · Postgres (база на сервис) · MinIO (файлы) · LiveKit (голос)
```

## Принципы

1. **Контракты в одном месте.** Все типы, которыми обмениваются фронт и сервисы, — в `packages/contracts`.
   Изменили ответ API → обновили контракт → TypeScript покажет, что поправить на фронте.
2. **Сервис владеет своими данными.** Никто не читает чужую базу; нужны данные другого сервиса —
   событие в NATS или HTTP-запрос.
3. **Фронтенд не зависит от готовности бэкенда.** Каждый запрос имеет мок-реализацию
   (`VITE_USE_MOCKS=true`), real-time идёт через абстракцию `RealtimeTransport`.
4. **Дизайн — через токены.** Компоненты не содержат «сырых» цветов, только переменные из
   `packages/design-tokens/tokens.css`. Новая тема = новый блок переменных.

## Real-time

Messaging-сервис публикует события в Phoenix Channels (`channel:<id>`). Имена и форма событий —
union `RealtimeEvent` в `packages/contracts/src/events.ts`. На фронте:

- сейчас: `createLocalTransport()` — локальная шина для моков;
- потом: `createPhoenixTransport(token, topics)` — замена в `shared/api/index.ts`, компоненты не меняются.
