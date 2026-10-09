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
3. **Фронтенд работает только с настоящими сервисами.** Моки были на старте (ADR 0003) и убраны к релизу 1;
   real-time идёт через абстракцию `RealtimeTransport`.
4. **Дизайн — через токены.** Компоненты не содержат «сырых» цветов, только переменные из
   `packages/design-tokens/tokens.css`. Новая тема = новый блок переменных.

## Real-time

Messaging-сервис публикует события в Phoenix Channels (`channel:<id>`). Имена и форма событий —
union `RealtimeEvent` в `packages/contracts/src/events.ts`. На фронте:

- `shared/api/phoenixApp.ts` — сокет Phoenix с ленивым входом в топики (`channel:<id>`, `guild:<id>`),
  экземпляр `realtime` в `shared/api/index.ts`; компоненты не знают, откуда пришло событие.
