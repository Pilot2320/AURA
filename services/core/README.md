# core

Пользователи, серверы (кланы), каналы, роли, приглашения, турниры. REST API для фронтенда.

## Создание проекта

Из папки `services/`:

```bash
mix phx.new core --no-html --no-assets --no-mailer --database postgres --binary-id
```

Затем перенесите этот README внутрь созданного проекта.

## Библиотеки

ecto, open_api_spex (документация API), gnat (NATS)

## События (NATS)

guild.member_joined, channel.created, tournament.updated

## Контракты

Типы данных, которые сервис отдаёт фронтенду, описаны в `packages/contracts`.
Меняя ответ API, обновите контракт в том же pull request.
