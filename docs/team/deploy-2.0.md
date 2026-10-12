# Выкатка AURA 2.0 на сервер

Для архитектора (Pilot2320). Задача на GitHub — #18. Всё ниже проверено по веткам `main` и `frontend` на 12.10.2026.

## Что выкатываем

| | Сейчас на `auraoff.space` (`main`) | Выкатываем (`frontend`) |
|---|---|---|
| Фронт | 1.7.0 | 2.0.1 (теги `v2.0.0`, `v2.0.1`) |
| Бэкенд | 0.1.6 | 0.1.8 (ветка `backend`, `cc04d9b`, влит без изменений) |
| LiveKit | не запускается `deploy.sh` | запускается (`deploy.sh` поднимает `livekit`) |

- `main` — предок `frontend`: слияние без конфликтов, можно fast-forward.
- Что нового для пользователей — `CHANGELOG.md`, разделы 1.7.1 … 2.0.1.
- **Push в `main` сразу запускает выкатку** (`.github/workflows/deploy.yml` → `infra/deploy.sh` на сервере).
  Поэтому сначала подготовьте сервер (шаги 1–3), и только потом вливайте.

## Изменения в `infra/` (main → frontend)

- `docker-compose.yml`:
  - core получил `AUTH_URL`, `MEDIA_URL`, `MESSAGING_URL`;
  - messaging — `CORE_URL`;
  - media — `LIVEKIT_PUBLIC_URL`, `MESSAGING_URL`;
  - у `livekit` теперь конфиг (`configs: livekit_config`): порты RTC и вебхук на `http://media:4000/voice/webhook`.
- `deploy.sh`: в `up -d` добавлен `livekit`.
- `gateway.caddy`: новые пути messaging (`/channels/*/read`, `/me/unread`) и media (`/guilds/*/voice`,
  `/guilds/*/streams`, `/streams`, `/me/following`).

## Шаг 1. `.env` на сервере (`/home/pilot/aura-secrets/.env`)

Через `env_file` его получают все сервисы на Elixir.

| Переменная | Кто читает | Что это |
|---|---|---|
| `DOMAIN` | gateway, все сервисы (`PHX_HOST`) | `auraoff.space` |
| `ACME_EMAIL` | gateway | почта для сертификатов Let's Encrypt |
| `SERVER_IP` | livekit (`--node-ip`) | **белый** IP сервера. Его LiveKit сообщает браузерам для медиа |
| `POSTGRES_PASSWORD` | postgres, все `DATABASE_URL` | уже есть |
| `SECRET_KEY_BASE` | auth, core, messaging, media, desktop | без него сервис падает при старте; `mix phx.gen.secret` |
| `JWT_PRIVATE_KEY_PATH` | auth | `/run/secrets/jwt.pem`. Без него auth падает при старте |
| `INTERNAL_TOKEN` | auth, core, messaging, media | **один и тот же у всех**, длинная случайная строка. messaging и media без него не стартуют, а при несовпадении сервисы не могут вызывать друг друга |
| `LIVEKIT_API_KEY` | livekit, media | любой идентификатор, например `aura` |
| `LIVEKIT_API_SECRET` | livekit, media | не короче 32 символов |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM`, `SMTP_FROM_NAME` | auth | письма с кодами; уже настроены |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MINIO_IMAGE` | minio | как сейчас; media хранит файлы на диске, а не в MinIO |
| `UPLOAD_DIR` | media | **рекомендую добавить:** `UPLOAD_DIR=/aura/services/media/priv/uploads` (ниже — почему) |

> ⚠️ **Загруженные файлы могут теряться при каждой выкатке.** В проде media по умолчанию пишет в
> `/var/lib/aura/uploads`, а volume `uploads` в compose примонтирован в `/aura/services/media/priv/uploads`.
> Если `UPLOAD_DIR` в `.env` нет, картинки из чата, аватары и баннеры живут внутри контейнера
> и пропадают при пересоздании. Проверьте:
> `docker compose -p infra -f infra/docker-compose.yml exec media sh -c 'echo $UPLOAD_DIR'`.
> Если пусто — добавьте переменную до выкатки. Старые файлы уже не вернуть, если контейнер пересоздавался.

Замечание без срочности. `INTERNAL_TOKEN` и `LIVEKIT_*` у messaging и media сейчас передаются ещё и как `build.args`.
Так они попадают в слои образа: их видно в `docker history`. Значения из `.env` всё равно перекрывают
эти аргументы во время работы, так что `build.args` с секретами можно убрать.

## Шаг 2. DNS

- `lk.auraoff.space` → IP сервера. Браузер подключается к `wss://lk.auraoff.space`, Caddy выпускает сертификат сам.
- `files.auraoff.space` уже есть в `Caddyfile.prod` (MinIO). Сейчас приложению он не нужен.

## Шаг 3. Файрвол

- Открыть **7881/tcp** и **7882/udp**. Голос и видео идут напрямую в LiveKit, мимо Caddy.
  Без этих портов вход в канал «зависает» или нет звука.
- 7880 наружу открывать не нужно: он идёт через `lk.` и Caddy. В compose он опубликован на все интерфейсы,
  можно закрыть файрволом.

## Шаг 4. Влить и выкатить

```bash
git fetch origin
git checkout main
git merge --ff-only origin/frontend    # или PR frontend → main (merge, не squash — чтобы теги остались на истории)
git push origin main                   # запустит deploy.yml → deploy.sh
```

Миграции накатятся сами при старте контейнеров (`mix ecto.migrate` в `service.Dockerfile`). Все три миграции
только добавляют таблицы и колонки, существующие данные не трогают:
- messaging `20261010160000_replies_and_read_states` — ответы и прочитанное;
- media `20261010160000_voice_and_streams` — голос, эфиры, подписки;
- core `20261012100000_profile_guild_tournaments` — профиль, оформление клана, ник в клане, счётчик приглашений,
  турниры.

## Шаг 5. Проверка после выкатки

Сервисы:
```bash
docker compose -p infra -f infra/docker-compose.yml ps         # все healthy, livekit Up
curl -fsS https://auraoff.space/api/health/auth   # и core, messaging, media
curl -s https://lk.auraoff.space                  # ответ: OK
```

В браузере. Нужны два аккаунта на **двух разных компьютерах или сетях**: проверка на одном ПК не покажет проблемы
с портами и IP.

- [ ] Вход, регистрация, письмо с кодом приходит.
- [ ] Лички открываются, сообщения доходят, у собеседника вы «в сети».
- [ ] Клан → голосовой канал → «Войти в канал»: в нижней панели «пинг N мс», вы слышите друг друга.
- [ ] «Экран» — второй видит вашу демонстрацию.
- [ ] Эфир: «Выйти в эфир» → второй открывает и смотрит; **счётчик зрителей растёт**. Если он стоит на 0,
      вебхук LiveKit не доходит до media (`docker compose ... logs livekit | grep -i webhook`).
- [ ] Звонок в личке: у второго появляется окно «входящий звонок» с мелодией, «Принять» соединяет.
- [ ] Профиль: аватар и баннер сохраняются и **остаются после следующей выкатки** (см. `UPLOAD_DIR`).
- [ ] Настройки клана: название, значок, роли, приглашения. Турнир: создать, записаться.
- [ ] Ссылка-приглашение в окне инкогнито (без входа) показывает клан и кнопки входа.

Если LiveKit не поднялся, сайт не ломается. «Войти в канал» покажет «Не удалось войти в канал», эфир
не начнётся и выдаст понятную ошибку, а всё остальное работает.

## Если auth падает или не поднимается

Пока auth не `healthy`, core, messaging и media не стартуют: у них `depends_on: auth: service_healthy`.
`restart: unless-stopped` перезапускает только **упавший** контейнер. Зависший в `unhealthy` так и висит.
Возможные причины по частоте:

1. **Нехватка памяти.** Сервисы запускаются через `mix phx.server`, а не собранным релизом: это
   компиляция и dev-инструменты в памяти. Каждый хеш пароля argon2 занимает около 64 МБ, так что несколько
   входов одновременно дают всплеск. OOM-killer убивает BEAM.
2. **Нет переменной:** `SECRET_KEY_BASE`, `JWT_PRIVATE_KEY_PATH`, `DATABASE_URL`. Сервис падает сразу,
   причина видна в логе.
3. **`jwt.pem` стал папкой.** Если в момент первого `up` файла `infra/secrets/jwt.pem` не было,
   Docker создаёт на его месте пустую директорию.
4. **Миграция при старте** упала или ждёт блокировку в базе.

Диагностика:
```bash
docker compose -p infra -f infra/docker-compose.yml ps auth
docker inspect -f '{{.State.Status}} oom={{.State.OOMKilled}} exit={{.State.ExitCode}} restarts={{.RestartCount}}' infra-auth-1
docker compose -p infra -f infra/docker-compose.yml logs --tail=200 auth
free -h; dmesg -T | grep -iE 'out of memory|killed process' | tail
ls -la infra/secrets/ /home/pilot/aura-secrets/      # jwt.pem — файл (или ссылка на файл), не директория
docker stats --no-stream
```

Что можно сделать:
- swap на 2–4 ГБ, если памяти мало;
- `mem_limit` на сервисы, чтобы падал один контейнер, а не соседи;
- healthcheck с `autoheal` или перезапуск unhealthy по cron;
- со временем — `mix release` вместо `mix phx.server`.

## Что пока не работает (и это не ошибка выкатки)

- Голосовые сообщения: media не принимает аудиофайлы (только картинки и видео mp4, webm, mov).
- Кружки (короткое видео с камеры) и видеозвонки с камерой в голосе и личках: в интерфейсе их ещё нет.
  Камера есть только в эфирах.
- Вход через Steam и Google скрыт (флаг `OAUTH_ENABLED` во фронте выключен).
