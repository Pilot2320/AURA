# messaging

Сообщения и real-time: Phoenix Channels, Presence (онлайн, «печатает…»), история.

## Создание проекта

Из папки `services/`:

```bash
mix phx.new messaging --no-html --no-assets --no-mailer --database postgres --binary-id
```

Затем перенесите этот README внутрь созданного проекта.

## Библиотеки

phoenix_pubsub, phoenix presence, oban (фоновые задачи), hammer (антиспам), gnat

## События (NATS)

message.created, typing.*, presence.changed — топики описаны в packages/contracts/src/events.ts

## Контракты

Типы данных, которые сервис отдаёт фронтенду, описаны в `packages/contracts`.
Меняя ответ API, обновите контракт в том же pull request.
