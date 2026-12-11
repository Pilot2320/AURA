# messaging

Сервис сообщений и real-time коммуникации AURA (локальный порт `4003`, БД `messaging`).

## Ответственность

- Phoenix Channels (`channel:<id>`, `guild:<id>`, `user:<id>`) и Presence (онлайн, «печатает…»)
- История сообщений с курсорной пагинацией, ответы (reply), редактирование, удаление, реакции
- Личные сообщения (direct channels) и счётчики непрочитанного (`read_states`)
- Раздел «Места» и напоминания
- Локальные проекции пользователей, каналов, участников и файлов из NATS JetStream
- Защита от спама и лимиты частоты отправки/редактирования

## События (NATS)

- `message.created`, `reaction.added` (подробно — в `packages/contracts/src/events.ts`)

## Основные библиотеки

`phoenix`, `phoenix_pubsub`, `bandit`, `ecto_sql`, `joken`, `gnat`

## Проверки

```bash
mix deps.get
mix format --check-formatted
mix compile --warnings-as-errors
mix test
```
