# AURA: инструкция для архитектора / DevOps (бэк 1)

Этот файл — рабочая инструкция для тебя и твоего ИИ-ассистента. Сошлись на него из своего `CLAUDE.md`.
Соглашения по коду сервисов и спецификации `auth` и `media` (их пишешь тоже ты) — в [backend.md](backend.md).
Общий план и сроки — в [../plan.md](../plan.md).

## Твоя зона

| Что | Где | Когда |
|---|---|---|
| Репозиторий, GitHub, правила работы | корень, `.github/` | неделя 1 |
| CI для фронта и всех сервисов | `.github/workflows/ci.yml` | неделя 1 |
| Локальная инфраструктура и gateway | `infra/` | неделя 1, дальше по ходу |
| ADR по ключевым решениям | `docs/adr/` | неделя 1 |
| Сервис `auth` | `services/auth` | неделя 2 |
| Staging на VPS | `infra/*.prod.*`, сервер | неделя 3 |
| Сервис `media` (файлы, голос) | `services/media` | недели 4–5 |
| Логи, демо отказоустойчивости, e2e в CI | везде | недели 6–7 |

Ты отвечаешь не за «всё самому», а за то, чтобы у остальных **ничего не стопорилось**: репозиторий, CI,
окружение и gateway должны быть готовы к концу недели 1, иначе бэк 2 и бэк 3 потеряют неделю.

## 1. Как устроена система

```
Браузер ──► Caddy (gateway) ──┬── /api/auth/*                              → auth
                              ├── /api/channels/*/messages, /api/messages/*,
                              │   /api/dms, /api/dms/*                      → messaging
                              ├── /api/media/*, /api/voice/*,
                              │   /api/guilds/*/streams/*, /api/guilds/*/voice → media
                              ├── /socket/*  (WebSocket, Phoenix Channels)  → messaging
                              ├── /api/health/<сервис>                      → GET /health сервиса
                              └── остальное /api/*                          → core
auth · core · messaging · media ◄──► NATS JetStream (поток AURA, субъекты aura.>)
Postgres (своя база на сервис) · MinIO (файлы) · LiveKit (голос, медиа идёт напрямую по UDP)
```

**Правило путей (главное, что нужно запомнить всем):** gateway снимает только префикс `/api`.
Дальше путь в контракте = путь в роутере сервиса. Фронт зовёт `/api/auth/login` → `auth` получает
`/auth/login`. Фронт зовёт `/api/channels/42/messages` → `messaging` получает `/channels/42/messages`.

Текущий `infra/Caddyfile` этому правилу не соответствует (всё, кроме `/auth` и `/media`, уходит в `core`,
и для `/auth`, `/media` снимается лишний кусок пути). Готовая замена — в [приложении A](#приложение-a-конфиги-gateway):
три файла, маршрутизация проверена на всех путях из API v0. Маршруты лежат в `infra/gateway.caddy` и подключаются
в двух местах: `infra/Caddyfile` — локально и в docker compose, `infra/Caddyfile.prod` — на staging.
Новый маршрут в другой сервис = путь в нужном `@матчере` в `gateway.caddy`. Всё, что не попало
ни в один матчер, уходит в `core`.

**Порты**

| Что | Локально (сервис на хосте) | В Docker |
|---|---|---|
| auth / core / messaging / media | 4001 / 4002 / 4003 / 4004 | все 4000 |
| gateway (Caddy) | 8080 | 8080 (staging: 80/443) |
| фронт (Vite) | 5173, проксирует `/api` и `/socket` на 8080 | — |
| Postgres / NATS / мониторинг NATS | 5432 / 4222 / 8222 | — |
| MinIO API / консоль | 9000 / 9001 | — |
| LiveKit | 7880 (сигнал), 7881/tcp, 7882/udp (медиа) | — |

## 2. Неделя 1 по шагам (контрольная точка M0)

### 2.1. Репозиторий и GitHub

```bash
cd aura-app
git init -b main
git add . && git commit -m "Каркас монорепо: фронтенд, контракты, инфраструктура, документация"
gh repo create <org>/aura --private --source . --push   # или создать на github.com и git remote add
```

**Защита `main`** (Settings → Rules → Rulesets → New branch ruleset, цель `main`):
- Require a pull request before merging, 1 approval, dismiss stale approvals.
- Require status checks to pass: **`ci-ok`** (одна итоговая проверка, см. 2.3).
- Block force pushes.

> Ловушка: на **приватном** репозитории бесплатного аккаунта правила веток не работают. Варианты:
> GitHub Pro через [GitHub Student Developer Pack](https://education.github.com/pack) (бесплатно для студентов)
> или публичный репозиторий.

**`.github/CODEOWNERS`** (подставь ники):

```
*                       @architect
/apps/                  @frontend
/packages/              @frontend
/services/auth/         @architect
/services/media/        @architect
/services/core/         @backend2
/services/messaging/    @backend3
/infra/                 @architect
/packages/contracts/    @frontend @backend2 @backend3 @architect
```

**`.github/pull_request_template.md`:**

```markdown
## Что сделано (своими словами)

## Почему так

## Как проверить
<!-- команды, curl, шаги в браузере -->

## Чек-лист
- [ ] Тесты: успех и отказ для каждого нового эндпоинта
- [ ] Поменялся API или событие → обновлены `packages/contracts` и `docs/contracts.md`
- [ ] Могу объяснить каждую строчку, которую написал ИИ
```

**Доска:** GitHub Projects, колонки «Бэклог / В работе / На ревью / Готово». Задачи — по неделям из `plan.md`,
у каждой один исполнитель.

### 2.2. Окружение разработчика

**Решение: бэкендеры работают в WSL2 (Ubuntu), не в «голой» Windows.** Причины: `argon2_elixir` и другие
NIF-библиотеки на Windows требуют Visual Studio Build Tools; `mix release`, Docker и CI — Linux;
инструкции и ИИ-подсказки почти всегда под Linux. Это твоё решение недели 1, оформи его в `services/README.md`.

Что написать в `services/README.md` (инструкция для бэкендеров):

1. Windows: `wsl --install -d Ubuntu`, перезагрузка. Docker Desktop → Settings → Resources → WSL integration → включить Ubuntu.
2. В Ubuntu: `sudo apt install -y build-essential git curl inotify-tools`, затем [mise](https://mise.jdx.dev)
   (`curl https://mise.run | sh`), затем в корне репозитория `mise install` — он прочитает `.tool-versions`.
3. **Клонировать репозиторий внутрь WSL** (`~/code/aura`), а не в `/mnt/c/...` — иначе компиляция в разы медленнее.
4. VS Code / Cursor: расширение WSL, открыть папку из WSL. Расширение ElixirLS или Lexical.

**`.tool-versions` в корне** (одни версии у всех и в CI). Ориентир — Elixir 1.20 на Erlang/OTP 28
(Elixir 1.20 вышел в июне 2026). Точные патчи посмотри командой `mise ls-remote erlang` и
`mise ls-remote elixir` и зафиксируй, например:

```
erlang 28.1.1
elixir 1.20.4-otp-28
```

Phoenix — 1.8 (`mix archive.install hex phx_new`).

### 2.3. CI

Один workflow, фильтр по путям, в конце итоговая проверка `ci-ok`. Именно её ставим обязательной:
если сделать обязательными отдельные jobs, PR без изменений в сервисе будет вечно ждать пропущенную проверку.

```yaml
# .github/workflows/ci.yml
name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      web: ${{ steps.web.outputs.web }}
      services: ${{ steps.services.outputs.changes }}
    steps:
      - uses: actions/checkout@v4
      - uses: dorny/paths-filter@v3
        id: web
        with:
          filters: |
            web: [apps/**, packages/**, package.json, pnpm-lock.yaml, biome.json, turbo.json]
      - uses: dorny/paths-filter@v3
        id: services
        with:
          filters: |
            auth: [services/auth/**, .tool-versions]
            core: [services/core/**, .tool-versions]
            messaging: [services/messaging/**, .tool-versions]
            media: [services/media/**, .tool-versions]

  web:
    needs: changes
    if: needs.changes.outputs.web == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test
      - run: pnpm build

  elixir:
    needs: changes
    if: needs.changes.outputs.services != '[]'
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service: ${{ fromJSON(needs.changes.outputs.services) }}
    defaults:
      run:
        working-directory: services/${{ matrix.service }}
    services:
      postgres:
        image: postgres:17
        env: { POSTGRES_USER: aura, POSTGRES_PASSWORD: aura }
        ports: ['5432:5432']
        options: --health-cmd pg_isready --health-interval 5s --health-timeout 5s --health-retries 10
    env:
      MIX_ENV: test
    steps:
      - uses: actions/checkout@v4
      - uses: erlef/setup-beam@v1
        with:
          version-file: .tool-versions
          version-type: strict
      - uses: actions/cache@v4
        with:
          path: |
            services/${{ matrix.service }}/deps
            services/${{ matrix.service }}/_build
          key: mix-${{ matrix.service }}-${{ hashFiles(format('services/{0}/mix.lock', matrix.service)) }}
      - run: mix deps.get
      - run: mix format --check-formatted
      - run: mix compile --warnings-as-errors
      - run: mix credo --strict
      - run: mix test

  ci-ok:
    if: always()
    needs: [web, elixir]
    runs-on: ubuntu-latest
    steps:
      - run: |
          if [ "${{ contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') }}" = "true" ]; then
            exit 1
          fi
```

Пользователь базы везде один — `aura/aura@localhost` (локальный compose, CI). В `config/dev.exs` и
`config/test.exs` каждого сервиса меняем `postgres/postgres` на `aura/aura` (см. backend.md, раздел 1).
Пока сервисы не сгенерированы, job `elixir` просто пропускается.

### 2.4. Локальная инфраструктура

Сейчас в `infra/docker-compose.yml` поднимаются Postgres, NATS, MinIO, LiveKit (dev-режим) и Caddy.
Что доделать на неделе 1:

1. **Поток NATS создаётся автоматически.** Одноразовый контейнер после старта NATS:
   ```yaml
   nats-init:
     image: natsio/nats-box
     depends_on: [nats]
     restart: on-failure
     environment: { NATS_URL: "nats://nats:4222" }
     command:
       - sh
       - -c
       - |
         nats stream info AURA >/dev/null 2>&1 ||
           nats stream add AURA --subjects 'aura.>' --storage file --retention limits --max-age 30d --replicas 1 --discard old --defaults
         for c in core messaging media; do
           nats consumer info AURA $$c >/dev/null 2>&1 ||
             nats consumer add AURA $$c --pull --deliver all --ack explicit --max-deliver 10 --defaults
         done
   ```
   Поток `AURA` хранит все события 30 дней, у каждого сервиса-слушателя свой durable-консьюмер (имя = имя
   сервиса). Сервис, запущенный позже других, дочитает всё, что пропустил. `$$` — экранирование `$` для compose.
   И у самого `nats` добавь хранилище: `command: ["-js", "-sd", "/data", "-m", "8222"]` + volume.
2. **База для `media`**, если ей понадобится Ecto: строка `CREATE DATABASE media;` в `postgres-init.sql`.
   Скрипт выполняется только на пустом томе: после правки — `docker compose down -v` (данные удалятся).
3. **Healthcheck у Postgres**, чтобы сервисы ждали базу: `pg_isready -U aura`.
4. **Сервисы в compose** (раскомментировать по мере готовности) с `build: ../services/<имя>`,
   `depends_on: { postgres: { condition: service_healthy }, nats: { condition: service_started } }`.
   Dockerfile генерирует сам Phoenix: `mix phx.gen.release --docker` в папке сервиса.
5. **Gateway в compose:** смонтировать оба файла — `./Caddyfile:/etc/caddy/Caddyfile:ro` и
   `./gateway.caddy:/etc/caddy/gateway.caddy:ro` — и убрать его в профиль `full` (`profiles: ["full"]`). Он нужен, когда сервисы тоже запущены в Docker.
   `docker compose --profile full up -d --build` поднимает всё целиком (так проверяем M0 и так запускается
   демо на одном ноутбуке).

**Как разработчик запускает свой сервис с gateway (dev-режим).** Сервисы идут через `mix phx.server` в WSL,
инфраструктура — в Docker, а Caddy запускается прямо в WSL (это один бинарник, `sudo apt install caddy`),
потому что из контейнера сложно достучаться до процессов внутри WSL. Сделай скрипт `infra/dev-gateway.sh`:

```bash
#!/usr/bin/env bash
# Gateway для локальной разработки: сервисы на хосте, порты 4001–4004
export AUTH_UPSTREAM=localhost:4001 CORE_UPSTREAM=localhost:4002
export MESSAGING_UPSTREAM=localhost:4003 MEDIA_UPSTREAM=localhost:4004
exec caddy run --config "$(dirname "$0")/Caddyfile"
```

Фронт на Windows ходит на `localhost:8080` — WSL2 пробрасывает localhost из Windows сам.

### 2.5. ADR (по одному на решение, коротко: контекст, решение, последствия)

| Номер | Решение |
|---|---|
| 0004 | JWT RS256, публичные ключи через JWKS, каждый сервис проверяет токен сам |
| 0005 | События между сервисами — NATS JetStream, поток `AURA`, формат событий (см. backend.md) |
| 0006 | Формат HTTP API: camelCase, единый формат ошибок, пагинация курсором |
| 0007 | Real-time: Phoenix Channels в `messaging`, топики `channel:` / `guild:` / `user:` |
| 0008 | Gateway снимает только `/api`, путь в контракте = путь в роутере |
| 0009 | Разработка бэкенда в WSL2, версии в `.tool-versions` |

На защите ADR — готовый ответ на вопрос «почему так, а не иначе».

### 2.6. Проверка M0

```bash
docker compose -f infra/docker-compose.yml --profile full up -d --build
for s in auth core messaging media; do curl -s localhost:8080/api/health/$s; echo; done
# у всех четырёх: {"status":"ok"}
```

Плюс CI зелёный на первом PR каждого бэкендера.

## 3. Сервис `auth` (неделя 2) и `media` (недели 4–5)

Полные спецификации — в [backend.md](backend.md), разделы «auth» и «media». Здесь — что важно именно тебе.

- **`auth` — фундамент для всех.** Как только есть `POST /auth/login` и JWKS, бэк 2 и бэк 3 могут проверять токены.
  Поэтому порядок на неделе 2: ключи и JWKS → вход и регистрация → refresh и выход.
  До этого бэкендеры тестируют с токеном, который выдаёт `mix auth.dev_token <userId>` (сделай такую задачу).
- **`media`** в основном «склеивает» внешние системы: presigned URL в MinIO и токены LiveKit. Своей логики мало,
  поэтому он у тебя вместе с инфраструктурой.

## 4. Staging на VPS (неделя 3)

### Хватит ли сервера

2 vCPU и 12 ГБ памяти хватает с большим запасом. Ожидаемое потребление (оценка, проверить `docker stats`):

| Что | Память |
|---|---|
| 4 сервиса Phoenix | 0,3–0,6 ГБ на все |
| Postgres 17 | 0,2–0,4 ГБ |
| MinIO | 0,2–0,3 ГБ |
| NATS, LiveKit, Caddy | около 0,2 ГБ |
| **Итого** | **около 1,5–2 ГБ** |

Узкие места не процессор и память, а: **сборка** (не собирать на сервере), **четыре BEAM на двух ядрах**
(отключить холостое ожидание планировщиков), **сеть для голоса** (UDP-порты и публичный IP) и **диск** под клипы
(от 40 ГБ SSD).

### Схема

- Домен, например `aura.example.ru`, и три DNS-записи A на IP сервера: `aura.…`, `lk.aura.…` (LiveKit), `files.aura.…` (MinIO).
- **Образы собирает CI** при пуше в `main` и кладёт в GitHub Container Registry: `ghcr.io/<org>/aura-<сервис>`.
  Фронт собирается в образ gateway: `node` собирает `apps/web/dist` → кладём в образ `caddy` в `/srv/web`
  вместе с `Caddyfile.prod` и `gateway.caddy`. Один образ — фронт и маршрутизация всегда одной версии.
- На сервере только `docker compose pull && docker compose up -d`.

### Сервер

```bash
# Ubuntu 24.04, от root один раз
adduser deploy && usermod -aG sudo,docker deploy        # docker ставим по docs.docker.com/engine/install/ubuntu
ufw allow OpenSSH && ufw allow 80,443/tcp && ufw allow 443/udp && ufw allow 7881/tcp && ufw allow 7882/udp
ufw allow from 172.16.0.0/12 to any port 7880 proto tcp   # gateway из Docker → LiveKit на хосте
ufw enable
mkdir -p /opt/aura && chown deploy /opt/aura
```

> Ловушка: Docker обходит `ufw`. Любой `ports: ["5432:5432"]` в compose открывает базу всему интернету,
> даже если ufw «закрыт». На staging у Postgres, NATS, MinIO и сервисов **нет секции `ports`** (или только `127.0.0.1:…`).

В `/opt/aura` лежат: `docker-compose.prod.yml`, `livekit.yaml`, `env/*.env` (секреты, **не в git**),
`secrets/jwt.pem`.

### `infra/docker-compose.prod.yml` (каркас)

```yaml
x-beam: &beam
  restart: unless-stopped
  mem_limit: 512m
  depends_on:
    postgres: { condition: service_healthy }
    nats: { condition: service_started }

services:
  gateway:
    image: ghcr.io/<org>/aura-gateway:${TAG:-latest}
    restart: unless-stopped
    ports: ["80:80", "443:443", "443:443/udp"]
    env_file: [env/gateway.env]            # DOMAIN, ACME_EMAIL
    extra_hosts: ["host.docker.internal:host-gateway"]   # чтобы достучаться до LiveKit в сети хоста
    volumes: [caddy_data:/data]

  auth:
    <<: *beam
    image: ghcr.io/<org>/aura-auth:${TAG:-latest}
    command: sh -c "bin/migrate && bin/server"
    env_file: [env/common.env, env/auth.env]
    volumes: ["./secrets/jwt.pem:/run/secrets/jwt.pem:ro"]
  core:
    <<: *beam
    image: ghcr.io/<org>/aura-core:${TAG:-latest}
    command: sh -c "bin/migrate && bin/server"
    env_file: [env/common.env, env/core.env]
  messaging:
    <<: *beam
    image: ghcr.io/<org>/aura-messaging:${TAG:-latest}
    command: sh -c "bin/migrate && bin/server"
    env_file: [env/common.env, env/messaging.env]
  media:
    <<: *beam
    image: ghcr.io/<org>/aura-media:${TAG:-latest}
    env_file: [env/common.env, env/media.env]
    ports: ["127.0.0.1:4004:4000"]          # только для вебхуков LiveKit с хоста

  postgres:
    image: postgres:17
    restart: unless-stopped
    env_file: [env/postgres.env]            # POSTGRES_USER, POSTGRES_PASSWORD
    command: ["postgres", "-c", "shared_buffers=256MB", "-c", "max_connections=100"]
    volumes: [pg:/var/lib/postgresql/data, ./postgres-init.sql:/docker-entrypoint-initdb.d/init.sql:ro]
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U aura"], interval: 5s, retries: 10 }

  nats:
    image: nats:2
    restart: unless-stopped
    command: ["-js", "-sd", "/data", "-m", "8222"]
    volumes: [nats:/data]
  # nats-init — как в dev (раздел 2.4)

  minio:
    image: minio/minio
    restart: unless-stopped
    command: server /data --console-address ":9001"
    env_file: [env/minio.env]               # MINIO_ROOT_USER, MINIO_ROOT_PASSWORD, MINIO_API_CORS_ALLOW_ORIGIN
    volumes: [minio:/data]
  # minio-init (minio/mc): mc alias set … && mc mb -p local/aura-media

  livekit:
    image: livekit/livekit-server
    restart: unless-stopped
    network_mode: host                      # так рекомендует LiveKit: UDP без NAT Docker
    command: --config /etc/livekit.yaml
    env_file: [env/livekit.env]             # LIVEKIT_KEYS="<api-key>: <api-secret>"
    volumes: ["./livekit.yaml:/etc/livekit.yaml:ro"]

volumes: { pg: {}, nats: {}, minio: {}, caddy_data: {} }
```

**`env/common.env`** — общее для всех BEAM-сервисов:

```
PHX_SERVER=true
PORT=4000
NATS_HOST=nats
AUTH_JWKS_URL=http://auth:4000/auth/.well-known/jwks.json
# 4 виртуальные машины Erlang на 2 ядрах: не крутить планировщики вхолостую
ERL_FLAGS=+sbwt none +sbwtdcpu none +sbwtdio none
POOL_SIZE=10
```

В `env/<сервис>.env`: `DATABASE_URL=ecto://aura:<пароль>@postgres/<сервис>`, `SECRET_KEY_BASE`
(`openssl rand -base64 48`), `PHX_HOST=<домен>`.

### `infra/Caddyfile.prod`

Текст — в [приложении A](#приложение-a-конфиги-gateway) (проверен): основной домен отдаёт фронт с fallback на `index.html` и маршруты из
`gateway.caddy`; `lk.<домен>` → LiveKit; `files.<домен>` → MinIO. HTTPS Caddy получает сам.

### `livekit.yaml`

```yaml
port: 7880
rtc:
  tcp_port: 7881          # запасной путь, если UDP режут
  udp_port: 7882          # один UDP-порт для всего медиа
  use_external_ip: true
webhook:
  api_key: <api-key>      # тот же ключ, что в LIVEKIT_KEYS
  urls: ["http://127.0.0.1:4004/voice/webhook"]
```

Фронт подключается к `wss://lk.<домен>`. Если на защите сеть режет UDP и нестандартные TCP-порты — включи
TURN в LiveKit (`turn.enabled`, `udp_port: 3478`, `tls_port: 5349` с сертификатом). **Проверь сеть защиты заранее.**

### MinIO

- Бакет `aura-media`, создаётся init-контейнером `minio/mc`.
- `MINIO_API_CORS_ALLOW_ORIGIN=https://<домен>,http://localhost:5173` — браузер делает PUT напрямую в MinIO.
- **Presigned URL подписывается под публичный адрес** `https://files.<домен>`: подпись S3 включает хост, поэтому
  URL с внутренним `minio:9000` из браузера не откроется. В `media` два конфига S3: внутренний (`minio:9000`)
  для операций сервиса и публичный — только для подписи ссылок.

### Деплой и бэкапы

```bash
# на сервере, от deploy
cd /opt/aura
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps        # все healthy?
```

Потом можно добавить job `deploy` в CI (ssh на сервер после сборки образов). Бэкап раз в сутки, cron:

```
0 4 * * * docker exec aura-postgres-1 pg_dumpall -U aura | gzip > /opt/aura/backups/pg-$(date +\%F).sql.gz && find /opt/aura/backups -mtime +7 -delete
```

## 5. Недели 4–7: поддержка команды и надёжность

- **Логи.** Gateway ставит каждому запросу `X-Request-Id` (это есть в `gateway.caddy` из приложения A), Phoenix подхватывает его
  через `Plug.RequestId` и пишет в метаданные логов. Добавь `request_id` в формат логов всех сервисов
  (`config :logger, :default_formatter, metadata: [:request_id, :user_id]`) — один запрос видно во всех сервисах.
- **Healthcheck в compose** у каждого сервиса: `wget -qO- localhost:4000/health`.
- **Сид-данные для демо** вместе с `core`: клан «Night Raid», каналы, история переписки, турнир.
- **Демо отказоустойчивости:** `docker compose stop messaging` → фронт показывает «Переподключение…»
  → `start` → чат восстанавливается, пропущенные события `messaging` дочитывает из JetStream.
- **e2e в CI** (неделя 7): job поднимает `docker compose --profile full`, фронт гоняет сценарий Playwright.

## 6. Частые ловушки

| Проблема | Решение |
|---|---|
| Тест `curl /api/core/health` даёт 404 | Health через gateway — `/api/health/core`. У самого сервиса — `/health` |
| Сервис получает путь с `/api` или без `/auth` | Gateway снимает только `/api`. Роутер `auth` начинается с `/auth/...` |
| Фронт не видит refresh-cookie | Cookie ставит `auth` с `Path=/api/auth` (внешний путь!), `HttpOnly`, `SameSite=Lax`, `Secure` на staging |
| В CI висит «Expected — Waiting for status» | Обязательной сделана не та проверка. Нужна только `ci-ok` |
| `postgres-init.sql` не применился | Он работает только на пустом томе: `docker compose down -v` |
| Голос работает локально, но не на staging | Не открыты 7881/tcp и 7882/udp или LiveKit не в `network_mode: host` |
| Загрузка файла: ошибка подписи (SignatureDoesNotMatch) | URL подписан под `minio:9000`, а браузер идёт на `files.<домен>` |
| Сервер «тормозит» при четырёх сервисах | Нет `ERL_FLAGS=+sbwt none …` или идёт сборка на сервере |

## 7. Готово, если

- [ ] M0: все четыре `/api/health/<сервис>` отвечают через gateway, CI зелёный, `main` защищён.
- [ ] Каждый бэкендер поднял свой сервис в WSL за полчаса по `services/README.md`, без твоей помощи.
- [ ] Staging: открываешь `https://<домен>`, входишь, пишешь в чат с телефона и ноутбука одновременно.
- [ ] ADR 0004–0009 в `docs/adr`, каждый можешь объяснить устно.

## Приложение A. Конфиги gateway

Проверены на Caddy 2.10: `caddy validate`, маршрутизация всех путей API v0 и `/socket`, fallback фронта на
`index.html`, проброс `X-Request-Id`. Положить в `infra/` вместо текущего `Caddyfile`.

### `infra/gateway.caddy`

```caddyfile
# Маршруты gateway. Подключаются в Caddyfile (dev) и Caddyfile.prod (staging) через import.
# Адреса сервисов — из переменных окружения, по умолчанию имена контейнеров в docker compose.
# Сервисы запущены не в Docker (dev)? AUTH_UPSTREAM=localhost:4001, CORE_UPSTREAM=localhost:4002 и т. д.
# Правило путей: снимаем только /api, дальше путь = путь из контракта = путь в роутере сервиса.

# Сквозной id запроса: Phoenix (Plug.RequestId) подхватит его и напишет в логи — так один запрос
# видно во всех сервисах
request_header X-Request-Id {http.request.uuid}

# Проверка каждого сервиса через gateway: GET /api/health/<сервис> → GET /health сервиса
handle /api/health/auth {
	rewrite * /health
	reverse_proxy {$AUTH_UPSTREAM:auth:4000}
}
handle /api/health/core {
	rewrite * /health
	reverse_proxy {$CORE_UPSTREAM:core:4000}
}
handle /api/health/messaging {
	rewrite * /health
	reverse_proxy {$MESSAGING_UPSTREAM:messaging:4000}
}
handle /api/health/media {
	rewrite * /health
	reverse_proxy {$MEDIA_UPSTREAM:media:4000}
}

# WebSocket (Phoenix Channels) — путь не меняется: /socket/websocket
handle /socket/* {
	reverse_proxy {$MESSAGING_UPSTREAM:messaging:4000}
}

# REST: снимаем /api, дальше путь совпадает с путём из контракта и роутера сервиса
handle /api/* {
	uri strip_prefix /api

	@auth path /auth/*
	@messaging path /channels/*/messages /messages/* /dms /dms/*
	@media path /media/* /voice/* /guilds/*/streams/* /guilds/*/voice

	handle @auth {
		reverse_proxy {$AUTH_UPSTREAM:auth:4000}
	}
	handle @messaging {
		reverse_proxy {$MESSAGING_UPSTREAM:messaging:4000}
	}
	handle @media {
		reverse_proxy {$MEDIA_UPSTREAM:media:4000}
	}
	handle {
		reverse_proxy {$CORE_UPSTREAM:core:4000}
	}
}
```

### `infra/Caddyfile`

```caddyfile
# API Gateway для локальной разработки и docker compose: http://localhost:8080
# Маршруты — в gateway.caddy (общие с Caddyfile.prod).
{
	admin off
}

:8080 {
	import gateway.caddy
}
```

### `infra/Caddyfile.prod`

```caddyfile
# Staging/прод на VPS. DOMAIN=aura.example.ru — HTTPS-сертификаты Caddy получит сам.
# Нужны DNS-записи A для DOMAIN, lk.DOMAIN и files.DOMAIN на IP сервера.
{
	email {$ACME_EMAIL}
}

{$DOMAIN} {
	encode zstd gzip
	import gateway.caddy

	# Фронтенд: собранный apps/web/dist; SPA-маршруты (/login, /g/...) отдают index.html
	handle {
		root * /srv/web
		try_files {path} /index.html
		file_server
	}
}

# LiveKit: сигнальный WebSocket. Медиа идёт мимо Caddy: UDP 7882 и TCP 7881 напрямую
lk.{$DOMAIN} {
	reverse_proxy {$LIVEKIT_UPSTREAM:host.docker.internal:7880}
}

# MinIO: браузер загружает файлы сюда по presigned URL из media
files.{$DOMAIN} {
	reverse_proxy minio:9000
}
```
