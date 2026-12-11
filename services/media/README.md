# media

Сервис медиафайлов, голоса и прямых эфиров AURA (локальный порт `4004`, БД `media`).

## Ответственность

- Загрузка изображений, видео, голосовых сообщений и кружков с квотами
- Отдача файлов по подписанным ссылкам с проверкой доступа (том `uploads`)
- Выдача JWT-токенов LiveKit для голосовых комнат, звонков 1-на-1 и эфиров
- Управление прямыми эфирами, подписками на ведущих и приём подписанных вебхуков LiveKit

## События (NATS)

- `file.uploaded`, `stream.started`, `stream.ended`

## Основные библиотеки

`phoenix`, `bandit`, `ecto_sql`, `joken`, `gnat`, `req`

## Проверки

```bash
mix deps.get
mix format --check-formatted
mix compile --warnings-as-errors
mix test
```
