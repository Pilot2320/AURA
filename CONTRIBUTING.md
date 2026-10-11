# Как работаем

## Ветки 

- `main` — то, что показываем. Всегда собирается и проходит CI. Напрямую не пушим.
- `frontend`, `backend` — ветки направлений. В них сливаются задачи и раз в несколько дней (минимум раз в неделю
  и перед каждой контрольной точкой из `docs/plan.md`) они вливаются в `main` через pull request.
- Задача = короткая ветка от своей ветки направления: `web/auth-screen`, `core/guilds`, `messaging/typing`.
  Готово — pull request обратно в `frontend` или `backend`.
- После каждого слияния в `main` подтягиваем `main` к себе: `git pull origin main` в своей ветке направления.
  Так фронт и бэк видят общие контракты (`packages/contracts`) и инфраструктуру.

## Pull request

- Одна задача — один PR. В описании своими словами: что сделано, почему так, как проверить.
- Изменился ответ API или real-time событие — правка `packages/contracts` в том же PR, фронтенд в ревьюерах.
- CI зелёный, есть апрув от другого человека.

## Перед коммитом

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build   # фронтенд и пакеты
mix format --check-formatted && mix credo --strict && mix test   # в своём сервисе
```

`pnpm format` правит форматирование фронта автоматически.

## Коммиты

Коротко, по-русски, в повелительном наклонении: «Добавить экран входа», «Починить переподключение сокета».

## Окружение

- Node.js 22+ и pnpm (версия зафиксирована в `package.json`). Фронт: `pnpm install`, `pnpm dev`.
- Переводы строк — LF (зафиксировано в `.gitattributes`). Если после клонирования `pnpm lint` ругается на форматирование
  всех файлов: `git rm --cached -r . && git reset --hard`.
- Инфраструктура: `docker compose -f infra/docker-compose.yml up -d`. Сервисы и порты — `docs/team/architect-devops.md`.
