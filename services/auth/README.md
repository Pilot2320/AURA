# auth

Регистрация, вход, выдача JWT, публичный ключ (JWKS) для остальных сервисов.

## Создание проекта

Из папки `services/`:

```bash
mix phx.new auth --no-html --no-assets --no-mailer --database postgres --binary-id
```

Затем перенесите этот README внутрь созданного проекта.

## Библиотеки

phx.gen.auth (адаптировать под API), argon2_elixir, joken, assent (OAuth)

## События (NATS)

user.registered

## Контракты

Типы данных, которые сервис отдаёт фронтенду, описаны в `packages/contracts`.
Меняя ответ API, обновите контракт в том же pull request.
