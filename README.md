# AURA

Мессенджер для игроков: кланы, каналы, голосовые лобби, стримы и турниры.
Учебный проект, аналог Discord по функциям, но со своим интерфейсом (Liquid Glass, HUD-стиль).

## Быстрый старт

Моков нет: фронт всегда работает с настоящими сервисами. Нужны Node.js 22+ и pnpm (`npm i -g pnpm`),
плюс запущенный бэкенд — см. «Запуск проекта целиком» ниже.

```bash
pnpm install
pnpm dev          # http://localhost:5173, Vite проксирует /api и /socket в сервисы 4001–4004
```

Другие команды: `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format`.

## Запуск проекта целиком

Версия бэкенда: **0.1.6** (файл [`services/VERSION`](services/VERSION)). При каждом изменении бэкенда номер в этом файле поднимается.

Нужны запущенный Docker, Elixir 1.18+ (проверяли на 1.20 / OTP 29), Node.js 22+ и pnpm. Порты 5432 и 4222 должны быть свободны. Вставьте блок в терминал из любой папки: он скачает ветку `backend`, поднимет Postgres и NATS, четыре сервиса и фронт. Сайт откроется на http://localhost:5173. Первый запуск долгий: Elixir скачивает зависимости и компилирует их. Ctrl+C останавливает и фронт, и сервисы.

```bash
bash <<'EOF'
set -e
if [ ! -f services/dev.sh ]; then
  git clone -b backend https://github.com/Pilot2320/AURA.git
  cd AURA
fi

docker compose -f infra/docker-compose.yml up -d postgres nats

echo "Жду Postgres..."
ready=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do
  if docker compose -f infra/docker-compose.yml exec -T postgres pg_isready -U aura >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
[ "$ready" = 1 ]

mkdir -p services/auth/priv/keys
[ -f services/auth/priv/keys/dev_jwt.pem ] || openssl genrsa -out services/auth/priv/keys/dev_jwt.pem 2048
[ -f apps/web/.env ] || cp apps/web/.env.example apps/web/.env

pnpm install
for app in auth core messaging media; do
  (cd "services/$app" && mix deps.get && mix ecto.create && mix ecto.migrate)
done

set -m
(cd services && exec sh dev.sh) &
backend_pid=$!
trap 'kill -TERM -$backend_pid 2>/dev/null || true' INT TERM EXIT

echo "Фронт: http://localhost:5173"
pnpm dev
EOF
```

| Сервис | Порт |
|---|---|
| auth | 4001 |
| core | 4002 |
| messaging | 4003 |
| media | 4004 |
| desktop | 4005 |
| фронт | 5173 |

Сейчас работают регистрация, кланы, каналы, личные сообщения, фото и видео в чате. Голос, демонстрация экрана и стримы оставлены заготовками: `POST /voice/token` отвечает `not_ready`, текущий звонок и плитка стрима отдают `null`.

## Что где лежит

```
apps/web/              фронтенд (React 19, Vite 8, TypeScript, Feature-Sliced Design)
packages/contracts/    общие типы данных и real-time событий (фронт ↔ сервисы)
packages/design-tokens/ цвета, стекло, отступы для обеих тем + логотипы
services/              микросервисы на Elixir/Phoenix (версия в services/VERSION), включая desktop — скачивание и обновления приложения
infra/                 Docker Compose: Postgres, NATS, MinIO, LiveKit, Caddy (API Gateway)
docs/                  архитектура, правила фронтенда, решения (ADR), HTML-прототип дизайна
```

## Документация

- [Архитектура системы](docs/architecture.md)
- [Как устроен фронтенд и как его расширять](docs/frontend.md)
- [Решения (ADR)](docs/adr)
- [Как работаем: ветки, pull request, проверки](CONTRIBUTING.md)
- [План на 8 недель](docs/plan.md) · [план фронтенда](docs/frontend-roadmap.md)
- [Дизайн: что утверждено](docs/design.md)
- Вводные: [архитектор и DevOps](docs/team/architect-devops.md) · [бэкенд](docs/team/backend.md)
