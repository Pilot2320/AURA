# auth

Сервис аутентификации и безопасности AURA (локальный порт `4001`, БД `auth`).

## Ответственность

- Регистрация с подтверждением email 6-значным кодом
- Вход, обновление (`refresh`-cookie `httpOnly`) и отзыв сессий
- Выдача JWT (`RS256`) и публикация публичного ключа (`GET /auth/.well-known/jwks.json`)
- Двухфакторная аутентификация (2FA) и смена email
- Восстановление пароля по подтверждённой почте
- Баны и инкремент `security_version` для мгновенного отзыва старых сессий и кодов
- Rate-limiting и ограничение параллельных Argon2-операций

## События (NATS)

- `user.registered`

## Основные библиотеки

`phoenix`, `bandit`, `ecto_sql`, `argon2_elixir`, `joken`, `gnat`

## Восстановление пароля

Публичные маршруты доступны через шлюз с префиксом `/api`. Для восстановления нужны подтверждённая почта и локальный пароль.

| Запрос | JSON | Результат |
|---|---|---|
| `POST /auth/password/reset/request` | `{"email":"player@example.com"}` | `202 {"challengeId":"<UUID>","expiresAt":"...","resendAfter":60}` |
| `POST /auth/password/reset/confirm` | `{"challengeId":"<UUID>","code":"123456","newPassword":"example-password"}` | `204`. Прежние сеансы отозваны. |

Код из шести цифр действует 10 минут (до 5 попыток). Повторная отправка доступна через 60 секунд.

## Проверки

```bash
mix deps.get
mix format --check-formatted
mix compile --warnings-as-errors
mix test
```
