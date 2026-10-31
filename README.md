# AURA

Мессенджер для игроков: кланы, каналы, голосовые лобби, стримы и турниры.

В этом README объединены документация основного проекта и каталог дизайна для фронтендера. В поставке **25 тем интерфейса, 72 рамки, 72 аватара и 640 персонажей из первоначальной коллекции**.

## Оглавление

- [Документация основного проекта](#project-documentation)
- [Как передать и подключить дизайн](#frontend-handoff)
- [640 персонажей из первого README](#original-characters)
- [25 тем интерфейса](#interface-themes)
  - [01. Графитовый штиль](#theme-graphite-still)
  - [02. Полярный фарфор](#theme-polar-porcelain)
  - [03. Чайный лист](#theme-tea-leaf)
  - [04. Тёплый песок](#theme-warm-sand)
  - [05. Лавандовый час](#theme-lavender-hour)
  - [06. Морская соль](#theme-sea-salt)
  - [07. Черничный вечер](#theme-blueberry-evening)
  - [08. Терракотовый свет](#theme-terracotta-light)
  - [09. Фисташковый крем](#theme-pistachio-cream)
  - [10. Вишнёвый бархат](#theme-cherry-velvet)
  - [11. Медный закат](#theme-copper-sunset)
  - [12. Тропический шёлк](#theme-tropical-silk)
  - [13. Северный опал](#theme-northern-opal)
  - [14. Сливовый нектар](#theme-plum-nectar)
  - [15. Бензиновый перламутр](#theme-petrol-pearl)
  - [16. Полярное сияние](#theme-polar-aurora)
  - [17. Лунная лагуна](#theme-moon-lagoon)
  - [18. Лес светлячков](#theme-firefly-grove)
  - [19. Аметистовый сон](#theme-amethyst-dream)
  - [20. Звёздная пыль](#theme-stardust)
  - [21. Сны Эдо](#theme-edo)
  - [22. Тушь и пепел](#theme-ink-dragon)
  - [23. Неоновый Киберпанк](#theme-neon-cyberpunk)
  - [24. Розовая Нежность](#theme-pink-tenderness)
  - [25. Яблочный Маньяк](#theme-apple-maniac)
- [18 серий рамок и аватаров](#profile-series)
  - [Профессии](#profile-default)
  - [Космос и сияние](#profile-aurora)
  - [Неоновый город](#profile-cyberpunk)
  - [Сокровища океана](#profile-ocean)
  - [Зачарованный лес](#profile-forest)
  - [Строгие костюмы](#profile-formal-suits)
  - [Ниндзя](#profile-ninja)
  - [Хакеры](#profile-hackers)
  - [Электрические](#profile-electric)
  - [Гонки](#profile-racing)
  - [Пузыри](#profile-bubbles)
  - [Кристаллы](#profile-crystals)
  - [Стихии](#profile-elements)
  - [Аниме · без звериных мотивов](#profile-anime_animal_girls)
  - [Военная техника](#profile-military)
  - [Историческая военная](#profile-ww2)
  - [Космические операции](#profile-space_operation)
  - [Рисованная сказка](#profile-storybook)

<a id="project-documentation"></a>
## Документация основного проекта

Ниже сохранён прежний раздел документации AURA: описание, быстрый старт, запуск сервисов, структура репозитория и ссылки. Он относится к основному приложению; дизайн подключается по отдельной инструкции ниже.

<details>
<summary>Открыть прежнюю документацию проекта целиком</summary>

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

Версия бэкенда: **0.1.8** (файл [`services/VERSION`](services/VERSION)). При каждом изменении бэкенда номер в этом файле поднимается.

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

Сейчас работают регистрация и аккаунт, профиль, кланы и их настройки, каналы, личные сообщения, непрочитанное, приглашения без входа, турниры, голос, звонки в личке и эфиры через LiveKit.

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

</details>

<a id="frontend-handoff"></a>
## Как передать и подключить дизайн

Передайте фронтендеру эту ветку или скачайте её через **Code → Download ZIP**. Начать работу следует с [подробной инструкции](handoff/FRONTEND-HANDOFF.md). Она описывает точные пути копирования, патч тем, SVG-геометрию, экипировку, серверные доработки и проверки.

| Материалы | Где находятся |
|---|---|
| Модуль 25 тем | [AURA Themes/theme-pack](AURA%20Themes/theme-pack) |
| Патч к frontend v2.23.0 | [frontend-integration.patch](AURA%20Themes/integration/frontend-integration.patch) |
| Каталог тем | [catalog.json](AURA%20Themes/theme-pack/catalog.json) |
| Оригиналы 72 рамок и 72 аватаров | [AURA Profile](AURA%20Profile) |
| Каталог профильных предметов | [catalog.json](AURA%20Profile/catalog.json) |
| Пример React-компонента и allowlist | [AURA Profile/integration](AURA%20Profile/integration) |
| Проверки и контрольные суммы | [VALIDATION.md](handoff/VALIDATION.md) |

Для живого просмотра выполните из корня `python3 -m http.server 8080 --bind 127.0.0.1` и откройте [галерею](http://127.0.0.1:8080/handoff/index.html). Скриншоты ниже показывают демонстрационную оболочку, а SVG сохраняют оригинальную анимацию.

Патч тем проверен на frontend-коммите `af048b8` (v2.23.0). В магазине рамки используют категорию `avatar_frame`; отдельного слота покупного аватара пока нет. Порядок согласования серверного слота описан в инструкции.

<a id="interface-themes"></a>
## 25 тем интерфейса

Темы меняют оформление всего интерфейса. У каждой — собственная палитра и renderer key. 10 редких и 5 эпических тем статичны; 5 мифических и 5 легендарных анимированы. У всех стекло включено по умолчанию с учётом предпочтений пользователя.

<a id="theme-graphite-still"></a>
### 01. Графитовый штиль

Графитовый фон, серебристое стекло и стальной акцент.

**Детали оформления:** Графит; серебро; сталь.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#171d24` / `#acbecd` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-graphite-still-v1` |
| Исходный рисунок | [assets/graphite-still.svg](AURA%20Themes/theme-pack/assets/graphite-still.svg) |

**Скриншоты: Графитовый штиль**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Графитовый штиль — desktop](AURA%20Themes/previews/themes/graphite-still-desktop.png) | ![Графитовый штиль — mobile](AURA%20Themes/previews/themes/graphite-still-mobile.png) |

**Подключение:** используйте ключ `theme-graphite-still-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-polar-porcelain"></a>
### 02. Полярный фарфор

Светлый фарфор, прохладный синий и мягкий серо-голубой.

**Детали оформления:** Фарфор; полярный синий; серый лёд.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#eaf0f5` / `#365e83` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-polar-porcelain-v1` |
| Исходный рисунок | [assets/polar-porcelain.svg](AURA%20Themes/theme-pack/assets/polar-porcelain.svg) |

**Скриншоты: Полярный фарфор**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Полярный фарфор — desktop](AURA%20Themes/previews/themes/polar-porcelain-desktop.png) | ![Полярный фарфор — mobile](AURA%20Themes/previews/themes/polar-porcelain-mobile.png) |

**Подключение:** используйте ключ `theme-polar-porcelain-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-tea-leaf"></a>
### 03. Чайный лист

Молочно-зелёный фон, чайный акцент и спокойная олива.

**Детали оформления:** Молочный; чайный зелёный; олива.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#edf0e4` / `#49633e` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-tea-leaf-v1` |
| Исходный рисунок | [assets/tea-leaf.svg](AURA%20Themes/theme-pack/assets/tea-leaf.svg) |

**Скриншоты: Чайный лист**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Чайный лист — desktop](AURA%20Themes/previews/themes/tea-leaf-desktop.png) | ![Чайный лист — mobile](AURA%20Themes/previews/themes/tea-leaf-mobile.png) |

**Подключение:** используйте ключ `theme-tea-leaf-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-warm-sand"></a>
### 04. Тёплый песок

Тёплый песочный фон, карамельные акценты и мягкий бежевый.

**Детали оформления:** Песочный; карамель; бежевый.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#f3ebdd` / `#7a5434` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-warm-sand-v1` |
| Исходный рисунок | [assets/warm-sand.svg](AURA%20Themes/theme-pack/assets/warm-sand.svg) |

**Скриншоты: Тёплый песок**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тёплый песок — desktop](AURA%20Themes/previews/themes/warm-sand-desktop.png) | ![Тёплый песок — mobile](AURA%20Themes/previews/themes/warm-sand-mobile.png) |

**Подключение:** используйте ключ `theme-warm-sand-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-lavender-hour"></a>
### 05. Лавандовый час

Тёмный сливовый фон и два спокойных оттенка лаванды.

**Детали оформления:** Тёмная слива; лаванда; дымчатый лиловый.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#211c33` / `#c0addf` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-lavender-hour-v1` |
| Исходный рисунок | [assets/lavender-hour.svg](AURA%20Themes/theme-pack/assets/lavender-hour.svg) |

**Скриншоты: Лавандовый час**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лавандовый час — desktop](AURA%20Themes/previews/themes/lavender-hour-desktop.png) | ![Лавандовый час — mobile](AURA%20Themes/previews/themes/lavender-hour-mobile.png) |

**Подключение:** используйте ключ `theme-lavender-hour-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-sea-salt"></a>
### 06. Морская соль

Глубокий морской фон, солёная мята и приглушённая бирюза.

**Детали оформления:** Морской; мята; бирюзовый серый.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#102a30` / `#a7d9d0` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-sea-salt-v1` |
| Исходный рисунок | [assets/sea-salt.svg](AURA%20Themes/theme-pack/assets/sea-salt.svg) |

**Скриншоты: Морская соль**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Морская соль — desktop](AURA%20Themes/previews/themes/sea-salt-desktop.png) | ![Морская соль — mobile](AURA%20Themes/previews/themes/sea-salt-mobile.png) |

**Подключение:** используйте ключ `theme-sea-salt-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-blueberry-evening"></a>
### 07. Черничный вечер

Черничный фон, светлый деним и сдержанный серо-синий.

**Детали оформления:** Черничный; деним; серо-синий.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#191e35` / `#adbbe3` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-blueberry-evening-v1` |
| Исходный рисунок | [assets/blueberry-evening.svg](AURA%20Themes/theme-pack/assets/blueberry-evening.svg) |

**Скриншоты: Черничный вечер**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Черничный вечер — desktop](AURA%20Themes/previews/themes/blueberry-evening-desktop.png) | ![Черничный вечер — mobile](AURA%20Themes/previews/themes/blueberry-evening-mobile.png) |

**Подключение:** используйте ключ `theme-blueberry-evening-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-terracotta-light"></a>
### 08. Терракотовый свет

Светлая глина, тёплый кирпичный акцент и пудровый песок.

**Детали оформления:** Светлая глина; кирпичный; пудровый песок.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#f3e8e0` / `#914b37` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-terracotta-light-v1` |
| Исходный рисунок | [assets/terracotta-light.svg](AURA%20Themes/theme-pack/assets/terracotta-light.svg) |

**Скриншоты: Терракотовый свет**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Терракотовый свет — desktop](AURA%20Themes/previews/themes/terracotta-light-desktop.png) | ![Терракотовый свет — mobile](AURA%20Themes/previews/themes/terracotta-light-mobile.png) |

**Подключение:** используйте ключ `theme-terracotta-light-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-pistachio-cream"></a>
### 09. Фисташковый крем

Кремовый фон, фисташковое стекло и глубокая олива.

**Детали оформления:** Кремовый; фисташка; глубокая олива.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#eef1df` / `#52602c` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-pistachio-cream-v1` |
| Исходный рисунок | [assets/pistachio-cream.svg](AURA%20Themes/theme-pack/assets/pistachio-cream.svg) |

**Скриншоты: Фисташковый крем**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Фисташковый крем — desktop](AURA%20Themes/previews/themes/pistachio-cream-desktop.png) | ![Фисташковый крем — mobile](AURA%20Themes/previews/themes/pistachio-cream-mobile.png) |

**Подключение:** используйте ключ `theme-pistachio-cream-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-cherry-velvet"></a>
### 10. Вишнёвый бархат

Тёмная вишня, пыльная роза и мягкая сливовая кромка.

**Детали оформления:** Тёмная вишня; пыльная роза; сливовый.

| Параметр | Значение |
|---|---|
| Редкость | Редкая · `blue` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#2d1926` / `#deb2c2` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-cherry-velvet-v1` |
| Исходный рисунок | [assets/cherry-velvet.svg](AURA%20Themes/theme-pack/assets/cherry-velvet.svg) |

**Скриншоты: Вишнёвый бархат**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Вишнёвый бархат — desktop](AURA%20Themes/previews/themes/cherry-velvet-desktop.png) | ![Вишнёвый бархат — mobile](AURA%20Themes/previews/themes/cherry-velvet-mobile.png) |

**Подключение:** используйте ключ `theme-cherry-velvet-v1` и редкость `blue` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-copper-sunset"></a>
### 11. Медный закат

Статичный перелив меди, ночного индиго и приглушённого розового.

**Детали оформления:** Медно-розовый градиент; ночной индиго; без анимаций.

| Параметр | Значение |
|---|---|
| Редкость | Эпическая · `pink` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#171d31` / `#e6b293` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-copper-sunset-v1` |
| Исходный рисунок | [assets/copper-sunset.svg](AURA%20Themes/theme-pack/assets/copper-sunset.svg) |

**Скриншоты: Медный закат**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Медный закат — desktop](AURA%20Themes/previews/themes/copper-sunset-desktop.png) | ![Медный закат — mobile](AURA%20Themes/previews/themes/copper-sunset-mobile.png) |

**Подключение:** используйте ключ `theme-copper-sunset-v1` и редкость `pink` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-tropical-silk"></a>
### 12. Тропический шёлк

Глубокая лагуна с растянутыми мятными и тёплыми золотистыми градиентами.

**Детали оформления:** Мята и лагуна; тёплое золото; без анимаций.

| Параметр | Значение |
|---|---|
| Редкость | Эпическая · `pink` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#0d272c` / `#a4dac1` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-tropical-silk-v1` |
| Исходный рисунок | [assets/tropical-silk.svg](AURA%20Themes/theme-pack/assets/tropical-silk.svg) |

**Скриншоты: Тропический шёлк**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тропический шёлк — desktop](AURA%20Themes/previews/themes/tropical-silk-desktop.png) | ![Тропический шёлк — mobile](AURA%20Themes/previews/themes/tropical-silk-mobile.png) |

**Подключение:** используйте ключ `theme-tropical-silk-v1` и редкость `pink` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-northern-opal"></a>
### 13. Северный опал

Светлый опал с мягкими переходами между ледяным голубым, лавандой и жемчужным.

**Детали оформления:** Опаловый градиент; ледяной голубой; без анимаций.

| Параметр | Значение |
|---|---|
| Редкость | Эпическая · `pink` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#edf0f7` / `#3c527e` / `#293036` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-northern-opal-v1` |
| Исходный рисунок | [assets/northern-opal.svg](AURA%20Themes/theme-pack/assets/northern-opal.svg) |

**Скриншоты: Северный опал**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Северный опал — desktop](AURA%20Themes/previews/themes/northern-opal-desktop.png) | ![Северный опал — mobile](AURA%20Themes/previews/themes/northern-opal-mobile.png) |

**Подключение:** используйте ключ `theme-northern-opal-v1` и редкость `pink` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-plum-nectar"></a>
### 14. Сливовый нектар

Сливовое стекло и спокойные растяжки персикового, сиреневого и тёмного винограда.

**Детали оформления:** Слива и персик; сиреневый перелив; без анимаций.

| Параметр | Значение |
|---|---|
| Редкость | Эпическая · `pink` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#271c30` / `#e2b5a3` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-plum-nectar-v1` |
| Исходный рисунок | [assets/plum-nectar.svg](AURA%20Themes/theme-pack/assets/plum-nectar.svg) |

**Скриншоты: Сливовый нектар**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Сливовый нектар — desktop](AURA%20Themes/previews/themes/plum-nectar-desktop.png) | ![Сливовый нектар — mobile](AURA%20Themes/previews/themes/plum-nectar-mobile.png) |

**Подключение:** используйте ключ `theme-plum-nectar-v1` и редкость `pink` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-petrol-pearl"></a>
### 15. Бензиновый перламутр

Статичный перламутровый переход от морской бирюзы к приглушённому пурпуру.

**Детали оформления:** Бирюза и пурпур; перламутровый градиент; без анимаций.

| Параметр | Значение |
|---|---|
| Редкость | Эпическая · `pink` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#11232e` / `#a4dcd6` / `#f0f4f6` |
| Движение | Статичный фон; отдельный анимационный canvas не создаётся |
| Renderer key | `theme-petrol-pearl-v1` |
| Исходный рисунок | [assets/petrol-pearl.svg](AURA%20Themes/theme-pack/assets/petrol-pearl.svg) |

**Скриншоты: Бензиновый перламутр**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Бензиновый перламутр — desktop](AURA%20Themes/previews/themes/petrol-pearl-desktop.png) | ![Бензиновый перламутр — mobile](AURA%20Themes/previews/themes/petrol-pearl-mobile.png) |

**Подключение:** используйте ключ `theme-petrol-pearl-v1` и редкость `pink` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-polar-aurora"></a>
### 16. Полярное сияние

Цветные занавесы северного сияния медленно переливаются, а время от времени над ними проходит падающая звезда.

**Детали оформления:** Цветные занавесы сияния; редкие падающие звёзды; медленное движение.

| Параметр | Значение |
|---|---|
| Редкость | Мифическая · `gold` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#0b2030` / `#a2dfcf` / `#f0f4f6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-polar-aurora-v1` |
| Исходный рисунок | [assets/polar-aurora.svg](AURA%20Themes/theme-pack/assets/polar-aurora.svg) |

**Скриншоты: Полярное сияние**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Полярное сияние — desktop](AURA%20Themes/previews/themes/polar-aurora-desktop.png) | ![Полярное сияние — mobile](AURA%20Themes/previews/themes/polar-aurora-mobile.png) |

**Подключение:** используйте ключ `theme-polar-aurora-v1` и редкость `gold` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-moon-lagoon"></a>
### 17. Лунная лагуна

По лунной дорожке медленно плывёт бумажный кораблик. Он слегка покачивается и оставляет расходящиеся круги.

**Детали оформления:** Плывущий бумажный кораблик; покачивание на воде; лунная дорожка.

| Параметр | Значение |
|---|---|
| Редкость | Мифическая · `gold` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#102838` / `#acd7e3` / `#f0f4f6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-moon-lagoon-v1` |
| Исходный рисунок | [assets/moon-lagoon.svg](AURA%20Themes/theme-pack/assets/moon-lagoon.svg) |

**Скриншоты: Лунная лагуна**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лунная лагуна — desktop](AURA%20Themes/previews/themes/moon-lagoon-desktop.png) | ![Лунная лагуна — mobile](AURA%20Themes/previews/themes/moon-lagoon-mobile.png) |

**Подключение:** используйте ключ `theme-moon-lagoon-v1` и редкость `gold` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-firefly-grove"></a>
### 18. Лес светлячков

Светлячки дрейфуют по лесному фону, периодически собираются в светящееся кольцо и снова разлетаются.

**Детали оформления:** Рой собирается в кольцо; плавное разлетание; мягкое свечение.

| Параметр | Значение |
|---|---|
| Редкость | Мифическая · `gold` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#10281f` / `#c1d9a0` / `#f0f4f6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-firefly-grove-v1` |
| Исходный рисунок | [assets/firefly-grove.svg](AURA%20Themes/theme-pack/assets/firefly-grove.svg) |

**Скриншоты: Лес светлячков**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лес светлячков — desktop](AURA%20Themes/previews/themes/firefly-grove-desktop.png) | ![Лес светлячков — mobile](AURA%20Themes/previews/themes/firefly-grove-mobile.png) |

**Подключение:** используйте ключ `theme-firefly-grove-v1` и редкость `gold` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-amethyst-dream"></a>
### 19. Аметистовый сон

Один крупный аметистовый кристалл парит и медленно вращается. Его грани меняют свет, а из центра расходятся мягкие лучи.

**Детали оформления:** Парящий вращающийся кристалл; свет на гранях; преломлённые лучи.

| Параметр | Значение |
|---|---|
| Редкость | Мифическая · `gold` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#24182f` / `#d9b7e8` / `#f0f4f6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-amethyst-dream-v1` |
| Исходный рисунок | [assets/amethyst-dream.svg](AURA%20Themes/theme-pack/assets/amethyst-dream.svg) |

**Скриншоты: Аметистовый сон**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Аметистовый сон — desktop](AURA%20Themes/previews/themes/amethyst-dream-desktop.png) | ![Аметистовый сон — mobile](AURA%20Themes/previews/themes/amethyst-dream-mobile.png) |

**Подключение:** используйте ключ `theme-amethyst-dream-v1` и редкость `gold` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-stardust"></a>
### 20. Звёздная пыль

Среди звёзд парит небольшая планета с тонким кольцом. Спутник движется по наклонной орбите и скрывается за планетой.

**Детали оформления:** Планета с кольцом; орбитальный спутник; живое звёздное поле.

| Параметр | Значение |
|---|---|
| Редкость | Мифическая · `gold` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#111e35` / `#b9cce7` / `#f0f4f6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-stardust-v1` |
| Исходный рисунок | [assets/stardust.svg](AURA%20Themes/theme-pack/assets/stardust.svg) |

**Скриншоты: Звёздная пыль**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Звёздная пыль — desktop](AURA%20Themes/previews/themes/stardust-desktop.png) | ![Звёздная пыль — mobile](AURA%20Themes/previews/themes/stardust-mobile.png) |

**Подключение:** используйте ключ `theme-stardust-v1` и редкость `gold` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-edo"></a>
### 21. Сны Эдо

Путешествие в Эдо: многоярусная пагода, алое солнце, сакура и парящие фонари.

**Детали оформления:** Лепестки сакуры; фонари; туман; речные отражения.

| Параметр | Значение |
|---|---|
| Редкость | Легендарная · `red` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#22151d` / `#e8ad95` / `#f4f4f2` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-edo-v1` |
| Исходный рисунок | [assets/edo.svg](AURA%20Themes/theme-pack/assets/edo.svg) |

**Скриншоты: Сны Эдо**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Сны Эдо — desktop](AURA%20Themes/previews/themes/edo-desktop.png) | ![Сны Эдо — mobile](AURA%20Themes/previews/themes/edo-mobile.png) |

**Подключение:** используйте ключ `theme-edo-v1` и редкость `red` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-ink-dragon"></a>
### 22. Тушь и пепел

Минималистичный азиатский дракон медленно проплывает справа налево, извиваясь, и уходит за край экрана. Между пролётами фон остаётся спокойным.

**Детали оформления:** Медленный пролёт; извивание тела; паузы между пролётами; жидкое стекло.

| Параметр | Значение |
|---|---|
| Редкость | Легендарная · `red` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#151719` / `#c4c9ce` / `#f4f4f2` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-ink-dragon-v1` |
| Исходный рисунок | [assets/ink-dragon.svg](AURA%20Themes/theme-pack/assets/ink-dragon.svg) |

Для движущегося дракона дополнительно используется [локальная PNG-текстура](AURA%20Themes/theme-pack/assets/ink-dragon-minimal.png) и `warp.js`. [Описание художественного решения](AURA%20Themes/docs/ART-DIRECTION.md).

**Скриншоты: Тушь и пепел**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тушь и пепел — desktop](AURA%20Themes/previews/themes/ink-dragon-desktop.png) | ![Тушь и пепел — mobile](AURA%20Themes/previews/themes/ink-dragon-mobile.png) |

**Подключение:** используйте ключ `theme-ink-dragon-v1` и редкость `red` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-neon-cyberpunk"></a>
### 23. Неоновый Киберпанк

Настоящий OLED-чёрный #000000 и кислотный лайм. Световые кромки, живые вывески и летающий транспорт вспыхивают на абсолютно чёрном фоне.

**Детали оформления:** OLED-чёрный × кислотный лайм; летающий транспорт; живые вывески; световой сканер города.

| Параметр | Значение |
|---|---|
| Редкость | Легендарная · `red` |
| Режим | Тёмный |
| Фон / акцент / основной текст | `#000000` / `#d7f35d` / `#f0f3e6` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-neon-cyberpunk-v1` |
| Исходный рисунок | [assets/neon-cyberpunk.svg](AURA%20Themes/theme-pack/assets/neon-cyberpunk.svg) |

В OLED-версии фон остаётся чёрным `#000000`; не заменяйте его серой подложкой при подключении. [Заметки по неоновой теме](AURA%20Themes/docs/NEON-REDESIGN.md).

**Скриншоты: Неоновый Киберпанк**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Неоновый Киберпанк — desktop](AURA%20Themes/previews/themes/neon-cyberpunk-desktop.png) | ![Неоновый Киберпанк — mobile](AURA%20Themes/previews/themes/neon-cyberpunk-mobile.png) |

**Подключение:** используйте ключ `theme-neon-cyberpunk-v1` и редкость `red` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-pink-tenderness"></a>
### 24. Розовая Нежность

Молочно-розовый свет, воздушное стекло и перламутровая розетка. Лепестки медленно раскрываются, над фоном плывут мягкие блики.

**Детали оформления:** Перламутровые лепестки; медленное раскрытие; световая пыль; жидкое стекло.

| Параметр | Значение |
|---|---|
| Редкость | Легендарная · `red` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#faeff4` / `#9c3b66` / `#322730` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-pink-tenderness-v1` |
| Исходный рисунок | [assets/pink-tenderness.svg](AURA%20Themes/theme-pack/assets/pink-tenderness.svg) |

**Скриншоты: Розовая Нежность**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Розовая Нежность — desktop](AURA%20Themes/previews/themes/pink-tenderness-desktop.png) | ![Розовая Нежность — mobile](AURA%20Themes/previews/themes/pink-tenderness-mobile.png) |

**Подключение:** используйте ключ `theme-pink-tenderness-v1` и редкость `red` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="theme-apple-maniac"></a>
### 25. Яблочный Маньяк

Тёплая ретропалитра, графит и шесть насыщенных цветов. Оригинальные радужные ленты перетекают за светлым стеклом.

**Детали оформления:** Шесть ретроцветов; живые радужные ленты; пиксельные искры; жидкое стекло.

| Параметр | Значение |
|---|---|
| Редкость | Легендарная · `red` |
| Режим | Светлый |
| Фон / акцент / основной текст | `#eeece5` / `#285d49` / `#282e30` |
| Движение | Анимированная сцена; отключается по настройкам движения |
| Renderer key | `theme-apple-maniac-v1` |
| Исходный рисунок | [assets/apple-maniac.svg](AURA%20Themes/theme-pack/assets/apple-maniac.svg) |

**Скриншоты: Яблочный Маньяк**

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Яблочный Маньяк — desktop](AURA%20Themes/previews/themes/apple-maniac-desktop.png) | ![Яблочный Маньяк — mobile](AURA%20Themes/previews/themes/apple-maniac-mobile.png) |

**Подключение:** используйте ключ `theme-apple-maniac-v1` и редкость `red` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).

[↑ К списку тем](#interface-themes)

<a id="profile-series"></a>
## 18 серий рамок и аватаров

Это профильная графика, отдельная от 25 тем интерфейса. В каждой серии четыре редкости: редкая, эпическая, мифическая и легендарная. На каждую редкость приходятся один аватар и одна рамка. Всего 72 аватара и 72 рамки.

Все оригиналы — анимированные SVG с `viewBox="0 0 256 256"`. Рамки имеют прозрачный центр; буква A на превью — тестовая заглушка. Для каждого предмета есть отдельные тёмное и светлое превью, а также [статичный прозрачный постер](AURA%20Profile/posters) для режима без движения.

[Инструкция подключения профильной графики](handoff/FRONTEND-HANDOFF.md#5-подключить-аватары-и-рамки).

<a id="profile-default"></a>
### 01. Профессии

Серия **«Профессии»** содержит четыре варианта оформления: Чертёжник; Оптика мастера; Конструктор времени; Город создателей. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/default`](AURA%20Profile/default). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Чертёжник | [Оригинальный SVG](AURA%20Profile/default/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/default/rare/frame.svg) |
| Эпический · `pink` | Оптика мастера | [Оригинальный SVG](AURA%20Profile/default/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/default/epic/frame.svg) |
| Мифический · `gold` | Конструктор времени | [Оригинальный SVG](AURA%20Profile/default/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/default/mythic/frame.svg) |
| Легендарный · `red` | Город создателей | [Оригинальный SVG](AURA%20Profile/default/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/default/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-default-<rarity>-v1` и `frame-aura-default-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Профессии»**

#### Редкий · Чертёжник

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/default/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/default/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/default/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/default/rare-frame-light.png) |

#### Эпический · Оптика мастера

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/default/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/default/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/default/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/default/epic-frame-light.png) |

#### Мифический · Конструктор времени

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/default/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/default/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/default/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/default/mythic-frame-light.png) |

#### Легендарный · Город создателей

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/default/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/default/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/default/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/default/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-aurora"></a>
### 02. Космос и сияние

Серия **«Космос и сияние»** содержит четыре варианта оформления: Лунная обсерватория; Полярная лента; Солнечный парус; Гравитационная линза. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/aurora`](AURA%20Profile/aurora). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Лунная обсерватория | [Оригинальный SVG](AURA%20Profile/aurora/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/aurora/rare/frame.svg) |
| Эпический · `pink` | Полярная лента | [Оригинальный SVG](AURA%20Profile/aurora/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/aurora/epic/frame.svg) |
| Мифический · `gold` | Солнечный парус | [Оригинальный SVG](AURA%20Profile/aurora/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/aurora/mythic/frame.svg) |
| Легендарный · `red` | Гравитационная линза | [Оригинальный SVG](AURA%20Profile/aurora/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/aurora/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-aurora-<rarity>-v1` и `frame-aura-aurora-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Космос и сияние»**

#### Редкий · Лунная обсерватория

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/aurora/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/aurora/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/aurora/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/aurora/rare-frame-light.png) |

#### Эпический · Полярная лента

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/aurora/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/aurora/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/aurora/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/aurora/epic-frame-light.png) |

#### Мифический · Солнечный парус

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/aurora/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/aurora/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/aurora/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/aurora/mythic-frame-light.png) |

#### Легендарный · Гравитационная линза

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/aurora/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/aurora/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/aurora/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/aurora/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-cyberpunk"></a>
### 03. Неоновый город

Серия **«Неоновый город»** содержит четыре варианта оформления: Ночной автомат; Маглев; Кассетный горизонт; Вертикальный мегаполис. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/cyberpunk`](AURA%20Profile/cyberpunk). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Ночной автомат | [Оригинальный SVG](AURA%20Profile/cyberpunk/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/cyberpunk/rare/frame.svg) |
| Эпический · `pink` | Маглев | [Оригинальный SVG](AURA%20Profile/cyberpunk/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/cyberpunk/epic/frame.svg) |
| Мифический · `gold` | Кассетный горизонт | [Оригинальный SVG](AURA%20Profile/cyberpunk/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/cyberpunk/mythic/frame.svg) |
| Легендарный · `red` | Вертикальный мегаполис | [Оригинальный SVG](AURA%20Profile/cyberpunk/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/cyberpunk/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-cyberpunk-<rarity>-v1` и `frame-aura-cyberpunk-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Неоновый город»**

#### Редкий · Ночной автомат

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/cyberpunk/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/cyberpunk/rare-frame-light.png) |

#### Эпический · Маглев

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/cyberpunk/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/cyberpunk/epic-frame-light.png) |

#### Мифический · Кассетный горизонт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/cyberpunk/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/cyberpunk/mythic-frame-light.png) |

#### Легендарный · Вертикальный мегаполис

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/cyberpunk/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/cyberpunk/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-ocean"></a>
### 04. Сокровища океана

Серия **«Сокровища океана»** содержит четыре варианта оформления: Приливный маяк; Батисфера; Затонувшая арка; Механизм бездны. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/ocean`](AURA%20Profile/ocean). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Приливный маяк | [Оригинальный SVG](AURA%20Profile/ocean/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ocean/rare/frame.svg) |
| Эпический · `pink` | Батисфера | [Оригинальный SVG](AURA%20Profile/ocean/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ocean/epic/frame.svg) |
| Мифический · `gold` | Затонувшая арка | [Оригинальный SVG](AURA%20Profile/ocean/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ocean/mythic/frame.svg) |
| Легендарный · `red` | Механизм бездны | [Оригинальный SVG](AURA%20Profile/ocean/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ocean/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-ocean-<rarity>-v1` и `frame-aura-ocean-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Сокровища океана»**

#### Редкий · Приливный маяк

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ocean/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ocean/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ocean/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ocean/rare-frame-light.png) |

#### Эпический · Батисфера

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ocean/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ocean/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ocean/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ocean/epic-frame-light.png) |

#### Мифический · Затонувшая арка

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ocean/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ocean/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ocean/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ocean/mythic-frame-light.png) |

#### Легендарный · Механизм бездны

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ocean/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ocean/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ocean/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ocean/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-forest"></a>
### 05. Зачарованный лес

Серия **«Зачарованный лес»** содержит четыре варианта оформления: Гербарий; Грибная станция; Лесной витраж; Сердце секвойи. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/forest`](AURA%20Profile/forest). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Гербарий | [Оригинальный SVG](AURA%20Profile/forest/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/forest/rare/frame.svg) |
| Эпический · `pink` | Грибная станция | [Оригинальный SVG](AURA%20Profile/forest/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/forest/epic/frame.svg) |
| Мифический · `gold` | Лесной витраж | [Оригинальный SVG](AURA%20Profile/forest/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/forest/mythic/frame.svg) |
| Легендарный · `red` | Сердце секвойи | [Оригинальный SVG](AURA%20Profile/forest/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/forest/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-forest-<rarity>-v1` и `frame-aura-forest-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Зачарованный лес»**

#### Редкий · Гербарий

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/forest/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/forest/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/forest/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/forest/rare-frame-light.png) |

#### Эпический · Грибная станция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/forest/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/forest/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/forest/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/forest/epic-frame-light.png) |

#### Мифический · Лесной витраж

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/forest/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/forest/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/forest/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/forest/mythic-frame-light.png) |

#### Легендарный · Сердце секвойи

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/forest/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/forest/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/forest/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/forest/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-formal-suits"></a>
### 06. Строгие костюмы

Серия **«Строгие костюмы»** содержит четыре варианта оформления: Чёрный галстук; Полночный смокинг; Часы ателье; Архитектура лацканов. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/formal-suits`](AURA%20Profile/formal-suits). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Чёрный галстук | [Оригинальный SVG](AURA%20Profile/formal-suits/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/formal-suits/rare/frame.svg) |
| Эпический · `pink` | Полночный смокинг | [Оригинальный SVG](AURA%20Profile/formal-suits/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/formal-suits/epic/frame.svg) |
| Мифический · `gold` | Часы ателье | [Оригинальный SVG](AURA%20Profile/formal-suits/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/formal-suits/mythic/frame.svg) |
| Легендарный · `red` | Архитектура лацканов | [Оригинальный SVG](AURA%20Profile/formal-suits/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/formal-suits/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-formal-suits-<rarity>-v1` и `frame-aura-formal-suits-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Строгие костюмы»**

#### Редкий · Чёрный галстук

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/formal-suits/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/formal-suits/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/formal-suits/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/formal-suits/rare-frame-light.png) |

#### Эпический · Полночный смокинг

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/formal-suits/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/formal-suits/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/formal-suits/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/formal-suits/epic-frame-light.png) |

#### Мифический · Часы ателье

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/formal-suits/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/formal-suits/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/formal-suits/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/formal-suits/mythic-frame-light.png) |

#### Легендарный · Архитектура лацканов

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/formal-suits/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/formal-suits/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/formal-suits/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/formal-suits/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-ninja"></a>
### 07. Ниндзя

Серия **«Ниндзя»** содержит четыре варианта оформления: Складной кунай; Дождь над крышами; Лента разведчика; Сад тихих клинков. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/ninja`](AURA%20Profile/ninja). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Складной кунай | [Оригинальный SVG](AURA%20Profile/ninja/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ninja/rare/frame.svg) |
| Эпический · `pink` | Дождь над крышами | [Оригинальный SVG](AURA%20Profile/ninja/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ninja/epic/frame.svg) |
| Мифический · `gold` | Лента разведчика | [Оригинальный SVG](AURA%20Profile/ninja/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ninja/mythic/frame.svg) |
| Легендарный · `red` | Сад тихих клинков | [Оригинальный SVG](AURA%20Profile/ninja/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ninja/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-ninja-<rarity>-v1` и `frame-aura-ninja-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Ниндзя»**

#### Редкий · Складной кунай

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ninja/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ninja/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ninja/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ninja/rare-frame-light.png) |

#### Эпический · Дождь над крышами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ninja/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ninja/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ninja/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ninja/epic-frame-light.png) |

#### Мифический · Лента разведчика

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ninja/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ninja/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ninja/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ninja/mythic-frame-light.png) |

#### Легендарный · Сад тихих клинков

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ninja/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ninja/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ninja/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ninja/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-hackers"></a>
### 08. Хакеры

Серия **«Хакеры»** содержит четыре варианта оформления: Терминал 01; Пакетный маршрут; Ключ шифрования; Собор данных. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/hackers`](AURA%20Profile/hackers). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Терминал 01 | [Оригинальный SVG](AURA%20Profile/hackers/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/hackers/rare/frame.svg) |
| Эпический · `pink` | Пакетный маршрут | [Оригинальный SVG](AURA%20Profile/hackers/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/hackers/epic/frame.svg) |
| Мифический · `gold` | Ключ шифрования | [Оригинальный SVG](AURA%20Profile/hackers/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/hackers/mythic/frame.svg) |
| Легендарный · `red` | Собор данных | [Оригинальный SVG](AURA%20Profile/hackers/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/hackers/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-hackers-<rarity>-v1` и `frame-aura-hackers-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Хакеры»**

#### Редкий · Терминал 01

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/hackers/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/hackers/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/hackers/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/hackers/rare-frame-light.png) |

#### Эпический · Пакетный маршрут

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/hackers/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/hackers/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/hackers/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/hackers/epic-frame-light.png) |

#### Мифический · Ключ шифрования

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/hackers/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/hackers/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/hackers/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/hackers/mythic-frame-light.png) |

#### Легендарный · Собор данных

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/hackers/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/hackers/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/hackers/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/hackers/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-electric"></a>
### 09. Электрические

Серия **«Электрические»** содержит четыре варианта оформления: Небесный пробой; Встречный разряд; Плазменное ядро; Грозовой фронт. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/electric`](AURA%20Profile/electric). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Небесный пробой | [Оригинальный SVG](AURA%20Profile/electric/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/electric/rare/frame.svg) |
| Эпический · `pink` | Встречный разряд | [Оригинальный SVG](AURA%20Profile/electric/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/electric/epic/frame.svg) |
| Мифический · `gold` | Плазменное ядро | [Оригинальный SVG](AURA%20Profile/electric/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/electric/mythic/frame.svg) |
| Легендарный · `red` | Грозовой фронт | [Оригинальный SVG](AURA%20Profile/electric/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/electric/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-electric-<rarity>-v1` и `frame-aura-electric-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Электрические»**

#### Редкий · Небесный пробой

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/electric/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/electric/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/electric/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/electric/rare-frame-light.png) |

#### Эпический · Встречный разряд

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/electric/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/electric/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/electric/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/electric/epic-frame-light.png) |

#### Мифический · Плазменное ядро

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/electric/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/electric/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/electric/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/electric/mythic-frame-light.png) |

#### Легендарный · Грозовой фронт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/electric/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/electric/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/electric/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/electric/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-racing"></a>
### 10. Гонки

Серия **«Гонки»** содержит четыре варианта оформления: Пит-лейн; Апекс; Турбина; Кольцо Ле-Ман. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/racing`](AURA%20Profile/racing). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Пит-лейн | [Оригинальный SVG](AURA%20Profile/racing/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/racing/rare/frame.svg) |
| Эпический · `pink` | Апекс | [Оригинальный SVG](AURA%20Profile/racing/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/racing/epic/frame.svg) |
| Мифический · `gold` | Турбина | [Оригинальный SVG](AURA%20Profile/racing/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/racing/mythic/frame.svg) |
| Легендарный · `red` | Кольцо Ле-Ман | [Оригинальный SVG](AURA%20Profile/racing/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/racing/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-racing-<rarity>-v1` и `frame-aura-racing-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Гонки»**

#### Редкий · Пит-лейн

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/racing/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/racing/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/racing/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/racing/rare-frame-light.png) |

#### Эпический · Апекс

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/racing/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/racing/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/racing/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/racing/epic-frame-light.png) |

#### Мифический · Турбина

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/racing/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/racing/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/racing/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/racing/mythic-frame-light.png) |

#### Легендарный · Кольцо Ле-Ман

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/racing/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/racing/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/racing/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/racing/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-bubbles"></a>
### 11. Пузыри

Серия **«Пузыри»** содержит четыре варианта оформления: Капля и круги; Мыльная мембрана; Спираль невесомости; Перламутровая арка. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/bubbles`](AURA%20Profile/bubbles). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Капля и круги | [Оригинальный SVG](AURA%20Profile/bubbles/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/bubbles/rare/frame.svg) |
| Эпический · `pink` | Мыльная мембрана | [Оригинальный SVG](AURA%20Profile/bubbles/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/bubbles/epic/frame.svg) |
| Мифический · `gold` | Спираль невесомости | [Оригинальный SVG](AURA%20Profile/bubbles/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/bubbles/mythic/frame.svg) |
| Легендарный · `red` | Перламутровая арка | [Оригинальный SVG](AURA%20Profile/bubbles/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/bubbles/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-bubbles-<rarity>-v1` и `frame-aura-bubbles-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Пузыри»**

#### Редкий · Капля и круги

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/bubbles/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/bubbles/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/bubbles/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/bubbles/rare-frame-light.png) |

#### Эпический · Мыльная мембрана

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/bubbles/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/bubbles/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/bubbles/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/bubbles/epic-frame-light.png) |

#### Мифический · Спираль невесомости

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/bubbles/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/bubbles/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/bubbles/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/bubbles/mythic-frame-light.png) |

#### Легендарный · Перламутровая арка

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/bubbles/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/bubbles/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/bubbles/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/bubbles/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-crystals"></a>
### 12. Кристаллы

Серия **«Кристаллы»** содержит четыре варианта оформления: Срез кварца; Геода; Призматический веер; Кристаллический собор. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/crystals`](AURA%20Profile/crystals). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Срез кварца | [Оригинальный SVG](AURA%20Profile/crystals/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/crystals/rare/frame.svg) |
| Эпический · `pink` | Геода | [Оригинальный SVG](AURA%20Profile/crystals/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/crystals/epic/frame.svg) |
| Мифический · `gold` | Призматический веер | [Оригинальный SVG](AURA%20Profile/crystals/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/crystals/mythic/frame.svg) |
| Легендарный · `red` | Кристаллический собор | [Оригинальный SVG](AURA%20Profile/crystals/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/crystals/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-crystals-<rarity>-v1` и `frame-aura-crystals-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Кристаллы»**

#### Редкий · Срез кварца

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/crystals/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/crystals/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/crystals/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/crystals/rare-frame-light.png) |

#### Эпический · Геода

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/crystals/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/crystals/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/crystals/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/crystals/epic-frame-light.png) |

#### Мифический · Призматический веер

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/crystals/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/crystals/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/crystals/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/crystals/mythic-frame-light.png) |

#### Легендарный · Кристаллический собор

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/crystals/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/crystals/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/crystals/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/crystals/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-elements"></a>
### 13. Стихии

Серия **«Стихии»** содержит четыре варианта оформления: Невесомая вода; Живое пламя; Плетение ветра; Парящий сад. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/elements`](AURA%20Profile/elements). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Невесомая вода | [Оригинальный SVG](AURA%20Profile/elements/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/elements/rare/frame.svg) |
| Эпический · `pink` | Живое пламя | [Оригинальный SVG](AURA%20Profile/elements/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/elements/epic/frame.svg) |
| Мифический · `gold` | Плетение ветра | [Оригинальный SVG](AURA%20Profile/elements/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/elements/mythic/frame.svg) |
| Легендарный · `red` | Парящий сад | [Оригинальный SVG](AURA%20Profile/elements/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/elements/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-elements-<rarity>-v1` и `frame-aura-elements-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Стихии»**

#### Редкий · Невесомая вода

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/elements/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/elements/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/elements/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/elements/rare-frame-light.png) |

#### Эпический · Живое пламя

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/elements/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/elements/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/elements/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/elements/epic-frame-light.png) |

#### Мифический · Плетение ветра

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/elements/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/elements/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/elements/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/elements/mythic-frame-light.png) |

#### Легендарный · Парящий сад

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/elements/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/elements/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/elements/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/elements/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-anime_animal_girls"></a>
### 14. Аниме · без звериных мотивов

Серия **«Аниме · без звериных мотивов»** содержит четыре варианта оформления: Сакура на школьной крыше; Переезд на закате; Класс под звёздами; Ночь летнего фестиваля. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/anime_animal_girls`](AURA%20Profile/anime_animal_girls). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Сакура на школьной крыше | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/rare/frame.svg) |
| Эпический · `pink` | Переезд на закате | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/epic/frame.svg) |
| Мифический · `gold` | Класс под звёздами | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/mythic/frame.svg) |
| Легендарный · `red` | Ночь летнего фестиваля | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/anime_animal_girls/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-anime_animal_girls-<rarity>-v1` и `frame-aura-anime_animal_girls-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Аниме · без звериных мотивов»**

#### Редкий · Сакура на школьной крыше

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/rare-frame-light.png) |

#### Эпический · Переезд на закате

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/epic-frame-light.png) |

#### Мифический · Класс под звёздами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/mythic-frame-light.png) |

#### Легендарный · Ночь летнего фестиваля

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-military"></a>
### 15. Военная техника

Серия **«Военная техника»** содержит четыре варианта оформления: Мобильная радиолокационная станция; Колёсный бронетранспортёр; Основной боевой танк; Патрульный вертолёт. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/military`](AURA%20Profile/military). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Мобильная радиолокационная станция | [Оригинальный SVG](AURA%20Profile/military/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/military/rare/frame.svg) |
| Эпический · `pink` | Колёсный бронетранспортёр | [Оригинальный SVG](AURA%20Profile/military/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/military/epic/frame.svg) |
| Мифический · `gold` | Основной боевой танк | [Оригинальный SVG](AURA%20Profile/military/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/military/mythic/frame.svg) |
| Легендарный · `red` | Патрульный вертолёт | [Оригинальный SVG](AURA%20Profile/military/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/military/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-military-<rarity>-v1` и `frame-aura-military-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Военная техника»**

#### Редкий · Мобильная радиолокационная станция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/military/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/military/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/military/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/military/rare-frame-light.png) |

#### Эпический · Колёсный бронетранспортёр

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/military/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/military/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/military/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/military/epic-frame-light.png) |

#### Мифический · Основной боевой танк

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/military/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/military/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/military/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/military/mythic-frame-light.png) |

#### Легендарный · Патрульный вертолёт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/military/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/military/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/military/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/military/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-ww2"></a>
### 16. Историческая военная

Серия **«Историческая военная»** содержит четыре варианта оформления: Полевая радиостанция; Карта маршрута; Аэродром на рассвете; Мост между двумя берегами. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/ww2`](AURA%20Profile/ww2). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Полевая радиостанция | [Оригинальный SVG](AURA%20Profile/ww2/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ww2/rare/frame.svg) |
| Эпический · `pink` | Карта маршрута | [Оригинальный SVG](AURA%20Profile/ww2/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ww2/epic/frame.svg) |
| Мифический · `gold` | Аэродром на рассвете | [Оригинальный SVG](AURA%20Profile/ww2/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ww2/mythic/frame.svg) |
| Легендарный · `red` | Мост между двумя берегами | [Оригинальный SVG](AURA%20Profile/ww2/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/ww2/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-ww2-<rarity>-v1` и `frame-aura-ww2-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Историческая военная»**

#### Редкий · Полевая радиостанция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ww2/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ww2/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ww2/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ww2/rare-frame-light.png) |

#### Эпический · Карта маршрута

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ww2/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ww2/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ww2/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ww2/epic-frame-light.png) |

#### Мифический · Аэродром на рассвете

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ww2/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ww2/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ww2/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ww2/mythic-frame-light.png) |

#### Легендарный · Мост между двумя берегами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/ww2/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/ww2/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/ww2/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/ww2/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-space_operation"></a>
### 17. Космические операции

Серия **«Космические операции»** содержит четыре варианта оформления: Орбитальный модуль; Стыковочный узел; Выход за борт; Станция на терминаторе. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/space_operation`](AURA%20Profile/space_operation). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Орбитальный модуль | [Оригинальный SVG](AURA%20Profile/space_operation/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/space_operation/rare/frame.svg) |
| Эпический · `pink` | Стыковочный узел | [Оригинальный SVG](AURA%20Profile/space_operation/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/space_operation/epic/frame.svg) |
| Мифический · `gold` | Выход за борт | [Оригинальный SVG](AURA%20Profile/space_operation/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/space_operation/mythic/frame.svg) |
| Легендарный · `red` | Станция на терминаторе | [Оригинальный SVG](AURA%20Profile/space_operation/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/space_operation/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-space_operation-<rarity>-v1` и `frame-aura-space_operation-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Космические операции»**

#### Редкий · Орбитальный модуль

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/space_operation/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/space_operation/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/space_operation/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/space_operation/rare-frame-light.png) |

#### Эпический · Стыковочный узел

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/space_operation/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/space_operation/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/space_operation/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/space_operation/epic-frame-light.png) |

#### Мифический · Выход за борт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/space_operation/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/space_operation/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/space_operation/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/space_operation/mythic-frame-light.png) |

#### Легендарный · Станция на терминаторе

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/space_operation/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/space_operation/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/space_operation/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/space_operation/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="profile-storybook"></a>
### 18. Рисованная сказка

Серия **«Рисованная сказка»** содержит четыре варианта оформления: Бумажный корабль; Пекарня облаков; Театр теней; Город в раскрытой книге. Для каждого варианта подготовлены самостоятельные аватар и рамка.

Оригиналы находятся в [`AURA Profile/storybook`](AURA%20Profile/storybook). В серии **4 аватара и 4 рамки**.

| Редкость | Вариант | Аватар | Рамка |
|---|---|---|---|
| Редкий · `blue` | Бумажный корабль | [Оригинальный SVG](AURA%20Profile/storybook/rare/avatar.svg) | [Оригинальный SVG](AURA%20Profile/storybook/rare/frame.svg) |
| Эпический · `pink` | Пекарня облаков | [Оригинальный SVG](AURA%20Profile/storybook/epic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/storybook/epic/frame.svg) |
| Мифический · `gold` | Театр теней | [Оригинальный SVG](AURA%20Profile/storybook/mythic/avatar.svg) | [Оригинальный SVG](AURA%20Profile/storybook/mythic/frame.svg) |
| Легендарный · `red` | Город в раскрытой книге | [Оригинальный SVG](AURA%20Profile/storybook/legendary/avatar.svg) | [Оригинальный SVG](AURA%20Profile/storybook/legendary/frame.svg) |

**Ключи рендеринга:** `avatar-aura-storybook-<rarity>-v1` и `frame-aura-storybook-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).

**Превью аватаров и рамок серии «Рисованная сказка»**

#### Редкий · Бумажный корабль

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/storybook/rare-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/storybook/rare-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/storybook/rare-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/storybook/rare-frame-light.png) |

#### Эпический · Пекарня облаков

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/storybook/epic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/storybook/epic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/storybook/epic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/storybook/epic-frame-light.png) |

#### Мифический · Театр теней

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/storybook/mythic-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/storybook/mythic-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/storybook/mythic-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/storybook/mythic-frame-light.png) |

#### Легендарный · Город в раскрытой книге

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аватар, тёмный фон](AURA%20Profile/previews/storybook/legendary-avatar-dark.png) | ![Аватар, светлый фон](AURA%20Profile/previews/storybook/legendary-avatar-light.png) |
| Рамка | ![Рамка, тёмный фон](AURA%20Profile/previews/storybook/legendary-frame-dark.png) | ![Рамка, светлый фон](AURA%20Profile/previews/storybook/legendary-frame-light.png) |


[↑ К сериям рамок и аватаров](#profile-series)

<a id="original-characters"></a>
## 640 персонажей из первого README

# AURA Design

**20 паков · 640 персонажей · 1 920 анимаций · 1 920 звуков.**

Коллекция работ **Design by Lease** и **Agugis**. Для каждого животного подготовлены четыре редкости: редкая, эпическая, мифическая и легендарная. Каждый скин имеет собственные движения прыжка, приземления и реакции на поглаживание, частицы и три звуковых реакции. Рука поверх персонажа не появляется.

Актуальная версия находится в папке **[AURA Collection](AURA%20Collection/README.md)**. Чтобы посмотреть анимации со звуком, скачайте ветку и откройте `AURA Collection/index.html` в браузере. На GitHub ниже показаны статичные PNG всех скинов и общие изображения каждого пака; они созданы из исходных SVG.

- **Design by Lease:** 11 паков, включая новые «Механические питомцы» — 352 скина.
- **Agugis:** 9 паков — 288 скинов.
- Сохранён «Гламур» Design by Lease; второй «Гламур» и «Блёстки» в коллекцию не входят.
- Голоса восьми животных взяты из фронтенда AURA и дополнены обработкой и предметными эффектами каждого образа. [Источники и авторы звуков](AURA%20Collection/tools/animal_sources/README.md).

[Устройство коллекции и интеграция](AURA%20Collection/README.md) · [Все данные](AURA%20Collection/catalog.json) · [Проверка материалов](AURA%20Collection/validation.json) · [Проверка звуков](AURA%20Collection/audio-qa.json)

## Как использовать материалы

**[Полная инструкция по интеграции в проект](AURA%20Collection/INTEGRATION.md)** — структура папки, подключение в AURA/Vite, готовый просмотр, управление персонажем, загрузка JSON, синхронизация звука и обновление материалов.

Под каждым изображением ниже указаны **папка скина** и относительные пути ко всем трём звукам и трём анимациям. Например, для легендарной киберсвинки полный путь к поглаживанию: `AURA Collection/packs/cyberpunk/skins/legendary/piglet/audio/pet.wav`.

Для интеграции скопируйте содержимое `AURA Collection` в `apps/web/public/aura/`. Готовый просмотр выбранного скина доступен по `/aura/packs/cyberpunk/skins/legendary/piglet/preview.html`. Общий каталог — `/aura/index.html`. В инструкции есть вариант с iframe и вариант с управляемым проигрывателем `AuraPlayer.mount(...)`.

<a id="pack-index"></a>

## Оглавление · 20 паков

1. [Милитари](#pack-military) · Design by Lease · 32 скина
2. [Вторая мировая](#pack-ww2) · Design by Lease · 32 скина
3. [Пузырьки](#pack-bubbles) · Design by Lease · 32 скина
4. [Кристаллы](#pack-crystals) · Design by Lease · 32 скина
5. [Хроники стихий](#pack-elements) · Design by Lease · 32 скина
6. [Гламур](#pack-glamour) · Design by Lease · 32 скина
7. [Мультсказка](#pack-storybook) · Design by Lease · 32 скина
8. [Автогонщики](#pack-racing) · Design by Lease · 32 скина
9. [Космонавты мира](#pack-space_operation) · Design by Lease · 32 скина
10. [Аниме · зверокостюмы](#pack-anime_animal_girls) · Design by Lease · 32 скина
11. [Профессии и костюмы](#pack-default) · Agugis · 32 скина
12. [Полярное сияние](#pack-aurora) · Agugis · 32 скина
13. [Неоновый город](#pack-cyberpunk) · Agugis · 32 скина
14. [Океан](#pack-ocean) · Agugis · 32 скина
15. [Лесные духи](#pack-forest) · Agugis · 32 скина
16. [Классические костюмы](#pack-formal-suits) · Agugis · 32 скина
17. [Хакеры](#pack-hackers) · Agugis · 32 скина
18. [Ниндзя](#pack-ninja) · Agugis · 32 скина
19. [Электрические питомцы](#pack-electric) · Agugis · 32 скина
20. [Механические питомцы](#pack-mechanical) · Design by Lease · 32 скина

![Все 20 паков](AURA%20Collection/preview-all-packs.png)

<a id="pack-military"></a>

## 01. Милитари

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Современный милитари: форма, снаряжение, оружие и собственные роли — от кадета до командира.

![Милитари — обзор всех 32 скинов](AURA%20Collection/packs/military/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/military/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/military/skins/rare/bunny/portrait.png" width="112" height="112" alt="Кадет «Клевер»">](AURA%20Collection/packs/military/skins/rare/bunny/skin.svg)<br>Кадет «Клевер»<br>Папка: <code>AURA Collection/packs/military/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/bunny/portrait.png" width="112" height="112" alt="Рейдер «Олива»">](AURA%20Collection/packs/military/skins/epic/bunny/skin.svg)<br>Рейдер «Олива»<br>Папка: <code>AURA Collection/packs/military/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Бастион «Мох»">](AURA%20Collection/packs/military/skins/mythic/bunny/skin.svg)<br>Бастион «Мох»<br>Папка: <code>AURA Collection/packs/military/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Командир «Атлас»">](AURA%20Collection/packs/military/skins/legendary/bunny/skin.svg)<br>Командир «Атлас»<br>Папка: <code>AURA Collection/packs/military/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/military/skins/rare/dragon/portrait.png" width="112" height="112" alt="Искра">](AURA%20Collection/packs/military/skins/rare/dragon/skin.svg)<br>Искра<br>Папка: <code>AURA Collection/packs/military/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/dragon/portrait.png" width="112" height="112" alt="Пепельный дозор">](AURA%20Collection/packs/military/skins/epic/dragon/skin.svg)<br>Пепельный дозор<br>Папка: <code>AURA Collection/packs/military/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Вулкан">](AURA%20Collection/packs/military/skins/mythic/dragon/skin.svg)<br>Вулкан<br>Папка: <code>AURA Collection/packs/military/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Сердце реактора">](AURA%20Collection/packs/military/skins/legendary/dragon/skin.svg)<br>Сердце реактора<br>Папка: <code>AURA Collection/packs/military/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/military/skins/rare/fox/portrait.png" width="112" height="112" alt="Дюнный след">](AURA%20Collection/packs/military/skins/rare/fox/skin.svg)<br>Дюнный след<br>Папка: <code>AURA Collection/packs/military/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/fox/portrait.png" width="112" height="112" alt="Лесной призрак">](AURA%20Collection/packs/military/skins/epic/fox/skin.svg)<br>Лесной призрак<br>Папка: <code>AURA Collection/packs/military/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/fox/portrait.png" width="112" height="112" alt="Полярная тень">](AURA%20Collection/packs/military/skins/mythic/fox/skin.svg)<br>Полярная тень<br>Папка: <code>AURA Collection/packs/military/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/fox/portrait.png" width="112" height="112" alt="Нулевой горизонт">](AURA%20Collection/packs/military/skins/legendary/fox/skin.svg)<br>Нулевой горизонт<br>Папка: <code>AURA Collection/packs/military/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/military/skins/rare/hamster/portrait.png" width="112" height="112" alt="Песчаный сапёр">](AURA%20Collection/packs/military/skins/rare/hamster/skin.svg)<br>Песчаный сапёр<br>Папка: <code>AURA Collection/packs/military/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/hamster/portrait.png" width="112" height="112" alt="Пороховой барон">](AURA%20Collection/packs/military/skins/epic/hamster/skin.svg)<br>Пороховой барон<br>Папка: <code>AURA Collection/packs/military/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Разлом">](AURA%20Collection/packs/military/skins/mythic/hamster/skin.svg)<br>Разлом<br>Папка: <code>AURA Collection/packs/military/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Осадный мастер">](AURA%20Collection/packs/military/skins/legendary/hamster/skin.svg)<br>Осадный мастер<br>Папка: <code>AURA Collection/packs/military/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/military/skins/rare/hippo/portrait.png" width="112" height="112" alt="Стальной дозор">](AURA%20Collection/packs/military/skins/rare/hippo/skin.svg)<br>Стальной дозор<br>Папка: <code>AURA Collection/packs/military/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/hippo/portrait.png" width="112" height="112" alt="Железный вал">](AURA%20Collection/packs/military/skins/epic/hippo/skin.svg)<br>Железный вал<br>Папка: <code>AURA Collection/packs/military/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Громовой щит">](AURA%20Collection/packs/military/skins/mythic/hippo/skin.svg)<br>Громовой щит<br>Папка: <code>AURA Collection/packs/military/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Крепость «Титан»">](AURA%20Collection/packs/military/skins/legendary/hippo/skin.svg)<br>Крепость «Титан»<br>Папка: <code>AURA Collection/packs/military/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/military/skins/rare/kitten/portrait.png" width="112" height="112" alt="Тихий шаг">](AURA%20Collection/packs/military/skins/rare/kitten/skin.svg)<br>Тихий шаг<br>Папка: <code>AURA Collection/packs/military/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/kitten/portrait.png" width="112" height="112" alt="Ночной перехват">](AURA%20Collection/packs/military/skins/epic/kitten/skin.svg)<br>Ночной перехват<br>Папка: <code>AURA Collection/packs/military/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Фантом">](AURA%20Collection/packs/military/skins/mythic/kitten/skin.svg)<br>Фантом<br>Папка: <code>AURA Collection/packs/military/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Чёрный спектр">](AURA%20Collection/packs/military/skins/legendary/kitten/skin.svg)<br>Чёрный спектр<br>Папка: <code>AURA Collection/packs/military/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/military/skins/rare/piglet/portrait.png" width="112" height="112" alt="Зелёный расчёт">](AURA%20Collection/packs/military/skins/rare/piglet/skin.svg)<br>Зелёный расчёт<br>Папка: <code>AURA Collection/packs/military/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/piglet/portrait.png" width="112" height="112" alt="Красный сигнал">](AURA%20Collection/packs/military/skins/epic/piglet/skin.svg)<br>Красный сигнал<br>Папка: <code>AURA Collection/packs/military/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Орбитальный наводчик">](AURA%20Collection/packs/military/skins/mythic/piglet/skin.svg)<br>Орбитальный наводчик<br>Папка: <code>AURA Collection/packs/military/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Небесный арсенал">](AURA%20Collection/packs/military/skins/legendary/piglet/skin.svg)<br>Небесный арсенал<br>Папка: <code>AURA Collection/packs/military/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/military/skins/rare/puppy/portrait.png" width="112" height="112" alt="Полевой инженер">](AURA%20Collection/packs/military/skins/rare/puppy/skin.svg)<br>Полевой инженер<br>Папка: <code>AURA Collection/packs/military/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/epic/puppy/portrait.png" width="112" height="112" alt="Броневой патруль">](AURA%20Collection/packs/military/skins/epic/puppy/skin.svg)<br>Броневой патруль<br>Папка: <code>AURA Collection/packs/military/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Магнитный страж">](AURA%20Collection/packs/military/skins/mythic/puppy/skin.svg)<br>Магнитный страж<br>Папка: <code>AURA Collection/packs/military/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/military/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Архитектор победы">](AURA%20Collection/packs/military/skins/legendary/puppy/skin.svg)<br>Архитектор победы<br>Папка: <code>AURA Collection/packs/military/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-ww2"></a>

## 02. Вторая мировая

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Образы Второй мировой войны: национальная форма, снаряжение и вооружённые офицеры легендарной редкости.

![Вторая мировая — обзор всех 32 скинов](AURA%20Collection/packs/ww2/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/ww2/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/ww2/skins/rare/bunny/portrait.png" width="112" height="112" alt="Первый рубеж">](AURA%20Collection/packs/ww2/skins/rare/bunny/skin.svg)<br>Первый рубеж<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/bunny/portrait.png" width="112" height="112" alt="Марш-бросок">](AURA%20Collection/packs/ww2/skins/epic/bunny/skin.svg)<br>Марш-бросок<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Зимний дозор">](AURA%20Collection/packs/ww2/skins/mythic/bunny/skin.svg)<br>Зимний дозор<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Капитан · СССР">](AURA%20Collection/packs/ww2/skins/legendary/bunny/skin.svg)<br>Капитан · СССР<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/ww2/skins/rare/dragon/portrait.png" width="112" height="112" alt="Полевой расчёт">](AURA%20Collection/packs/ww2/skins/rare/dragon/skin.svg)<br>Полевой расчёт<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/dragon/portrait.png" width="112" height="112" alt="Дымовой заслон">](AURA%20Collection/packs/ww2/skins/epic/dragon/skin.svg)<br>Дымовой заслон<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Штурм укреплений">](AURA%20Collection/packs/ww2/skins/mythic/dragon/skin.svg)<br>Штурм укреплений<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Капитан · США">](AURA%20Collection/packs/ww2/skins/legendary/dragon/skin.svg)<br>Капитан · США<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/ww2/skins/rare/fox/portrait.png" width="112" height="112" alt="Тихий наблюдатель">](AURA%20Collection/packs/ww2/skins/rare/fox/skin.svg)<br>Тихий наблюдатель<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/fox/portrait.png" width="112" height="112" alt="Дальний выстрел">](AURA%20Collection/packs/ww2/skins/epic/fox/skin.svg)<br>Дальний выстрел<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/fox/portrait.png" width="112" height="112" alt="Белый след">](AURA%20Collection/packs/ww2/skins/mythic/fox/skin.svg)<br>Белый след<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/fox/portrait.png" width="112" height="112" alt="Гауптман · Германия">](AURA%20Collection/packs/ww2/skins/legendary/fox/skin.svg)<br>Гауптман · Германия<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/ww2/skins/rare/hamster/portrait.png" width="112" height="112" alt="Ночной прыжок">](AURA%20Collection/packs/ww2/skins/rare/hamster/skin.svg)<br>Ночной прыжок<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/hamster/portrait.png" width="112" height="112" alt="Воздушный плацдарм">](AURA%20Collection/packs/ww2/skins/epic/hamster/skin.svg)<br>Воздушный плацдарм<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Белый купол">](AURA%20Collection/packs/ww2/skins/mythic/hamster/skin.svg)<br>Белый купол<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Капитан · Франция">](AURA%20Collection/packs/ww2/skins/legendary/hamster/skin.svg)<br>Капитан · Франция<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/ww2/skins/rare/hippo/portrait.png" width="112" height="112" alt="Прикрытие взвода">](AURA%20Collection/packs/ww2/skins/rare/hippo/skin.svg)<br>Прикрытие взвода<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/hippo/portrait.png" width="112" height="112" alt="Опорный пункт">](AURA%20Collection/packs/ww2/skins/epic/hippo/skin.svg)<br>Опорный пункт<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Снежный заслон">](AURA%20Collection/packs/ww2/skins/mythic/hippo/skin.svg)<br>Снежный заслон<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Капитан · Польша">](AURA%20Collection/packs/ww2/skins/legendary/hippo/skin.svg)<br>Капитан · Польша<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/ww2/skins/rare/kitten/portrait.png" width="112" height="112" alt="Тихая высадка">](AURA%20Collection/packs/ww2/skins/rare/kitten/skin.svg)<br>Тихая высадка<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/kitten/portrait.png" width="112" height="112" alt="Тень переулка">](AURA%20Collection/packs/ww2/skins/epic/kitten/skin.svg)<br>Тень переулка<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Ночной рейд">](AURA%20Collection/packs/ww2/skins/mythic/kitten/skin.svg)<br>Ночной рейд<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Капитан · Британия">](AURA%20Collection/packs/ww2/skins/legendary/kitten/skin.svg)<br>Капитан · Британия<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/ww2/skins/rare/piglet/portrait.png" width="112" height="112" alt="Против брони">](AURA%20Collection/packs/ww2/skins/rare/piglet/skin.svg)<br>Против брони<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/piglet/portrait.png" width="112" height="112" alt="Стальной охотник">](AURA%20Collection/packs/ww2/skins/epic/piglet/skin.svg)<br>Стальной охотник<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Городской заслон">](AURA%20Collection/packs/ww2/skins/mythic/piglet/skin.svg)<br>Городской заслон<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Капитан · Австралия">](AURA%20Collection/packs/ww2/skins/legendary/piglet/skin.svg)<br>Капитан · Австралия<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/ww2/skins/rare/puppy/portrait.png" width="112" height="112" alt="Полевой сапёр">](AURA%20Collection/packs/ww2/skins/rare/puppy/skin.svg)<br>Полевой сапёр<br>Папка: <code>AURA Collection/packs/ww2/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/epic/puppy/portrait.png" width="112" height="112" alt="Проход в заграждении">](AURA%20Collection/packs/ww2/skins/epic/puppy/skin.svg)<br>Проход в заграждении<br>Папка: <code>AURA Collection/packs/ww2/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Зимняя переправа">](AURA%20Collection/packs/ww2/skins/mythic/puppy/skin.svg)<br>Зимняя переправа<br>Папка: <code>AURA Collection/packs/ww2/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ww2/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Капитан · Италия">](AURA%20Collection/packs/ww2/skins/legendary/puppy/skin.svg)<br>Капитан · Италия<br>Папка: <code>AURA Collection/packs/ww2/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-bubbles"></a>

## 03. Пузырьки

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Питомцы лагуны с пузырьками, пеной, перламутровыми деталями и водяными эффектами.

![Пузырьки — обзор всех 32 скинов](AURA%20Collection/packs/bubbles/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/bubbles/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/bunny/portrait.png" width="112" height="112" alt="Капелька">](AURA%20Collection/packs/bubbles/skins/rare/bunny/skin.svg)<br>Капелька<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/bunny/portrait.png" width="112" height="112" alt="Лагунный ловец">](AURA%20Collection/packs/bubbles/skins/epic/bunny/skin.svg)<br>Лагунный ловец<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Приливный танец">](AURA%20Collection/packs/bubbles/skins/mythic/bunny/skin.svg)<br>Приливный танец<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Хранитель лагуны">](AURA%20Collection/packs/bubbles/skins/legendary/bunny/skin.svg)<br>Хранитель лагуны<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/bubbles/skins/rare/dragon/portrait.png" width="112" height="112" alt="Пенный планер">](AURA%20Collection/packs/bubbles/skins/rare/dragon/skin.svg)<br>Пенный планер<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/dragon/portrait.png" width="112" height="112" alt="Мыльный вираж">](AURA%20Collection/packs/bubbles/skins/epic/dragon/skin.svg)<br>Мыльный вираж<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Парящий риф">](AURA%20Collection/packs/bubbles/skins/mythic/dragon/skin.svg)<br>Парящий риф<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Архипелаг пены">](AURA%20Collection/packs/bubbles/skins/legendary/dragon/skin.svg)<br>Архипелаг пены<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/fox/portrait.png" width="112" height="112" alt="Перламутровый след">](AURA%20Collection/packs/bubbles/skins/rare/fox/skin.svg)<br>Перламутровый след<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/fox/portrait.png" width="112" height="112" alt="Лента прибоя">](AURA%20Collection/packs/bubbles/skins/epic/fox/skin.svg)<br>Лента прибоя<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/fox/portrait.png" width="112" height="112" alt="Текучий шёлк">](AURA%20Collection/packs/bubbles/skins/mythic/fox/skin.svg)<br>Текучий шёлк<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/fox/portrait.png" width="112" height="112" alt="Лис жемчужных волн">](AURA%20Collection/packs/bubbles/skins/legendary/fox/skin.svg)<br>Лис жемчужных волн<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/hamster/portrait.png" width="112" height="112" alt="Пенная пробирка">](AURA%20Collection/packs/bubbles/skins/rare/hamster/skin.svg)<br>Пенная пробирка<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/hamster/portrait.png" width="112" height="112" alt="Лавандовый настой">](AURA%20Collection/packs/bubbles/skins/epic/hamster/skin.svg)<br>Лавандовый настой<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Мастер сфер">](AURA%20Collection/packs/bubbles/skins/mythic/hamster/skin.svg)<br>Мастер сфер<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Алхимик невесомости">](AURA%20Collection/packs/bubbles/skins/legendary/hamster/skin.svg)<br>Алхимик невесомости<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/bubbles/skins/rare/hippo/portrait.png" width="112" height="112" alt="Мятный пузырь">](AURA%20Collection/packs/bubbles/skins/rare/hippo/skin.svg)<br>Мятный пузырь<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/hippo/portrait.png" width="112" height="112" alt="Глубинный дозор">](AURA%20Collection/packs/bubbles/skins/epic/hippo/skin.svg)<br>Глубинный дозор<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Пенный бастион">](AURA%20Collection/packs/bubbles/skins/mythic/hippo/skin.svg)<br>Пенный бастион<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Океан в ладонях">](AURA%20Collection/packs/bubbles/skins/legendary/hippo/skin.svg)<br>Океан в ладонях<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/kitten/portrait.png" width="112" height="112" alt="Небесный шарик">](AURA%20Collection/packs/bubbles/skins/rare/kitten/skin.svg)<br>Небесный шарик<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/kitten/portrait.png" width="112" height="112" alt="Жонглёр дождя">](AURA%20Collection/packs/bubbles/skins/epic/kitten/skin.svg)<br>Жонглёр дождя<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Парад пузырей">](AURA%20Collection/packs/bubbles/skins/mythic/kitten/skin.svg)<br>Парад пузырей<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Повелитель сфер">](AURA%20Collection/packs/bubbles/skins/legendary/kitten/skin.svg)<br>Повелитель сфер<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/piglet/portrait.png" width="112" height="112" alt="Розовая пенка">](AURA%20Collection/packs/bubbles/skins/rare/piglet/skin.svg)<br>Розовая пенка<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/piglet/portrait.png" width="112" height="112" alt="Кремовый вихрь">](AURA%20Collection/packs/bubbles/skins/epic/piglet/skin.svg)<br>Кремовый вихрь<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Облачное суфле">](AURA%20Collection/packs/bubbles/skins/mythic/piglet/skin.svg)<br>Облачное суфле<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Кондитер облаков">](AURA%20Collection/packs/bubbles/skins/legendary/piglet/skin.svg)<br>Кондитер облаков<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/bubbles/skins/rare/puppy/portrait.png" width="112" height="112" alt="Матрос брызг">](AURA%20Collection/packs/bubbles/skins/rare/puppy/skin.svg)<br>Матрос брызг<br>Папка: <code>AURA Collection/packs/bubbles/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/epic/puppy/portrait.png" width="112" height="112" alt="Пенный штурвал">](AURA%20Collection/packs/bubbles/skins/epic/puppy/skin.svg)<br>Пенный штурвал<br>Папка: <code>AURA Collection/packs/bubbles/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Лоцман прилива">](AURA%20Collection/packs/bubbles/skins/mythic/puppy/skin.svg)<br>Лоцман прилива<br>Папка: <code>AURA Collection/packs/bubbles/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/bubbles/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Капитан перламутра">](AURA%20Collection/packs/bubbles/skins/legendary/puppy/skin.svg)<br>Капитан перламутра<br>Папка: <code>AURA Collection/packs/bubbles/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-crystals"></a>

## 04. Кристаллы

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Кристаллические питомцы разных цветов с индивидуальными гранями, наростами и звоном кристаллов.

![Кристаллы — обзор всех 32 скинов](AURA%20Collection/packs/crystals/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/crystals/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/crystals/skins/rare/bunny/portrait.png" width="112" height="112" alt="Синий скол">](AURA%20Collection/packs/crystals/skins/rare/bunny/skin.svg)<br>Синий скол<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/bunny/portrait.png" width="112" height="112" alt="Гранёный дозор">](AURA%20Collection/packs/crystals/skins/epic/bunny/skin.svg)<br>Гранёный дозор<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Сапфировый звон">](AURA%20Collection/packs/crystals/skins/mythic/bunny/skin.svg)<br>Сапфировый звон<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Хранитель сапфира">](AURA%20Collection/packs/crystals/skins/legendary/bunny/skin.svg)<br>Хранитель сапфира<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/crystals/skins/rare/dragon/portrait.png" width="112" height="112" alt="Рубиновая искра">](AURA%20Collection/packs/crystals/skins/rare/dragon/skin.svg)<br>Рубиновая искра<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/dragon/portrait.png" width="112" height="112" alt="Алый раскол">](AURA%20Collection/packs/crystals/skins/epic/dragon/skin.svg)<br>Алый раскол<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Крылья рубина">](AURA%20Collection/packs/crystals/skins/mythic/dragon/skin.svg)<br>Крылья рубина<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Сердце рубиновой горы">](AURA%20Collection/packs/crystals/skins/legendary/dragon/skin.svg)<br>Сердце рубиновой горы<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/crystals/skins/rare/fox/portrait.png" width="112" height="112" alt="Медовая грань">](AURA%20Collection/packs/crystals/skins/rare/fox/skin.svg)<br>Медовая грань<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/fox/portrait.png" width="112" height="112" alt="Янтарный след">](AURA%20Collection/packs/crystals/skins/epic/fox/skin.svg)<br>Янтарный след<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/fox/portrait.png" width="112" height="112" alt="Хвост заката">](AURA%20Collection/packs/crystals/skins/mythic/fox/skin.svg)<br>Хвост заката<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/fox/portrait.png" width="112" height="112" alt="Лис янтарного солнца">](AURA%20Collection/packs/crystals/skins/legendary/fox/skin.svg)<br>Лис янтарного солнца<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/crystals/skins/rare/hamster/portrait.png" width="112" height="112" alt="Луч цитрина">](AURA%20Collection/packs/crystals/skins/rare/hamster/skin.svg)<br>Луч цитрина<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/hamster/portrait.png" width="112" height="112" alt="Жёлтая друза">](AURA%20Collection/packs/crystals/skins/epic/hamster/skin.svg)<br>Жёлтая друза<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Солнечная жеода">](AURA%20Collection/packs/crystals/skins/mythic/hamster/skin.svg)<br>Солнечная жеода<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Мастер золотых граней">](AURA%20Collection/packs/crystals/skins/legendary/hamster/skin.svg)<br>Мастер золотых граней<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/crystals/skins/rare/hippo/portrait.png" width="112" height="112" alt="Сиреневый осколок">](AURA%20Collection/packs/crystals/skins/rare/hippo/skin.svg)<br>Сиреневый осколок<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/hippo/portrait.png" width="112" height="112" alt="Аметистовый щит">](AURA%20Collection/packs/crystals/skins/epic/hippo/skin.svg)<br>Аметистовый щит<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Фиолетовый монолит">](AURA%20Collection/packs/crystals/skins/mythic/hippo/skin.svg)<br>Фиолетовый монолит<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Титан аметистовой гряды">](AURA%20Collection/packs/crystals/skins/legendary/hippo/skin.svg)<br>Титан аметистовой гряды<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/crystals/skins/rare/kitten/portrait.png" width="112" height="112" alt="Морская грань">](AURA%20Collection/packs/crystals/skins/rare/kitten/skin.svg)<br>Морская грань<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/kitten/portrait.png" width="112" height="112" alt="Бирюзовый разрез">](AURA%20Collection/packs/crystals/skins/epic/kitten/skin.svg)<br>Бирюзовый разрез<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Парные кристаллы">](AURA%20Collection/packs/crystals/skins/mythic/kitten/skin.svg)<br>Парные кристаллы<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Танцор аквамарина">](AURA%20Collection/packs/crystals/skins/legendary/kitten/skin.svg)<br>Танцор аквамарина<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/crystals/skins/rare/piglet/portrait.png" width="112" height="112" alt="Розовая искра">](AURA%20Collection/packs/crystals/skins/rare/piglet/skin.svg)<br>Розовая искра<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/piglet/portrait.png" width="112" height="112" alt="Кварцевая роза">](AURA%20Collection/packs/crystals/skins/epic/piglet/skin.svg)<br>Кварцевая роза<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Сердце жеоды">](AURA%20Collection/packs/crystals/skins/mythic/piglet/skin.svg)<br>Сердце жеоды<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Страж розового кварца">](AURA%20Collection/packs/crystals/skins/legendary/piglet/skin.svg)<br>Страж розового кварца<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/crystals/skins/rare/puppy/portrait.png" width="112" height="112" alt="Зелёный скол">](AURA%20Collection/packs/crystals/skins/rare/puppy/skin.svg)<br>Зелёный скол<br>Папка: <code>AURA Collection/packs/crystals/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/epic/puppy/portrait.png" width="112" height="112" alt="Изумрудный дозор">](AURA%20Collection/packs/crystals/skins/epic/puppy/skin.svg)<br>Изумрудный дозор<br>Папка: <code>AURA Collection/packs/crystals/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Нефритовый марш">](AURA%20Collection/packs/crystals/skins/mythic/puppy/skin.svg)<br>Нефритовый марш<br>Папка: <code>AURA Collection/packs/crystals/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/crystals/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Рыцарь изумрудных скал">](AURA%20Collection/packs/crystals/skins/legendary/puppy/skin.svg)<br>Рыцарь изумрудных скал<br>Папка: <code>AURA Collection/packs/crystals/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-elements"></a>

## 05. Хроники стихий

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Авторское фэнтези стихий: вода, огонь, воздух, лёд, камень, молнии, растения и звёзды.

![Хроники стихий — обзор всех 32 скинов](AURA%20Collection/packs/elements/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/elements/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/elements/skins/rare/bunny/portrait.png" width="112" height="112" alt="Ученик течений">](AURA%20Collection/packs/elements/skins/rare/bunny/skin.svg)<br>Ученик течений<br>Папка: <code>AURA Collection/packs/elements/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/bunny/portrait.png" width="112" height="112" alt="Ткач ручьёв">](AURA%20Collection/packs/elements/skins/epic/bunny/skin.svg)<br>Ткач ручьёв<br>Папка: <code>AURA Collection/packs/elements/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Проводник прилива">](AURA%20Collection/packs/elements/skins/mythic/bunny/skin.svg)<br>Проводник прилива<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Архитектор океана">](AURA%20Collection/packs/elements/skins/legendary/bunny/skin.svg)<br>Архитектор океана<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/elements/skins/rare/dragon/portrait.png" width="112" height="112" alt="Угольная искра">](AURA%20Collection/packs/elements/skins/rare/dragon/skin.svg)<br>Угольная искра<br>Папка: <code>AURA Collection/packs/elements/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/dragon/portrait.png" width="112" height="112" alt="Горновой мастер">](AURA%20Collection/packs/elements/skins/epic/dragon/skin.svg)<br>Горновой мастер<br>Папка: <code>AURA Collection/packs/elements/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Клинок рассвета">](AURA%20Collection/packs/elements/skins/mythic/dragon/skin.svg)<br>Клинок рассвета<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Хранитель живого горна">](AURA%20Collection/packs/elements/skins/legendary/dragon/skin.svg)<br>Хранитель живого горна<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/elements/skins/rare/fox/portrait.png" width="112" height="112" alt="Тихий ветер">](AURA%20Collection/packs/elements/skins/rare/fox/skin.svg)<br>Тихий ветер<br>Папка: <code>AURA Collection/packs/elements/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/fox/portrait.png" width="112" height="112" alt="Путник муссонов">](AURA%20Collection/packs/elements/skins/epic/fox/skin.svg)<br>Путник муссонов<br>Папка: <code>AURA Collection/packs/elements/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/fox/portrait.png" width="112" height="112" alt="Танцор потоков">](AURA%20Collection/packs/elements/skins/mythic/fox/skin.svg)<br>Танцор потоков<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/fox/portrait.png" width="112" height="112" alt="Маэстро воздушных дорог">](AURA%20Collection/packs/elements/skins/legendary/fox/skin.svg)<br>Маэстро воздушных дорог<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/elements/skins/rare/hamster/portrait.png" width="112" height="112" alt="Снежная пылинка">](AURA%20Collection/packs/elements/skins/rare/hamster/skin.svg)<br>Снежная пылинка<br>Папка: <code>AURA Collection/packs/elements/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/hamster/portrait.png" width="112" height="112" alt="Смотритель инея">](AURA%20Collection/packs/elements/skins/epic/hamster/skin.svg)<br>Смотритель инея<br>Папка: <code>AURA Collection/packs/elements/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Астроном метелей">](AURA%20Collection/packs/elements/skins/mythic/hamster/skin.svg)<br>Астроном метелей<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Хранитель зимних орбит">](AURA%20Collection/packs/elements/skins/legendary/hamster/skin.svg)<br>Хранитель зимних орбит<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/elements/skins/rare/hippo/portrait.png" width="112" height="112" alt="Каменный ученик">](AURA%20Collection/packs/elements/skins/rare/hippo/skin.svg)<br>Каменный ученик<br>Папка: <code>AURA Collection/packs/elements/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/hippo/portrait.png" width="112" height="112" alt="Каменщик плато">](AURA%20Collection/packs/elements/skins/epic/hippo/skin.svg)<br>Каменщик плато<br>Папка: <code>AURA Collection/packs/elements/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Страж террас">](AURA%20Collection/packs/elements/skins/mythic/hippo/skin.svg)<br>Страж террас<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Зодчий горного сердца">](AURA%20Collection/packs/elements/skins/legendary/hippo/skin.svg)<br>Зодчий горного сердца<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/elements/skins/rare/kitten/portrait.png" width="112" height="112" alt="Искровой ученик">](AURA%20Collection/packs/elements/skins/rare/kitten/skin.svg)<br>Искровой ученик<br>Папка: <code>AURA Collection/packs/elements/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/kitten/portrait.png" width="112" height="112" alt="Камерный разряд">](AURA%20Collection/packs/elements/skins/epic/kitten/skin.svg)<br>Камерный разряд<br>Папка: <code>AURA Collection/packs/elements/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Дирижёр гроз">](AURA%20Collection/packs/elements/skins/mythic/kitten/skin.svg)<br>Дирижёр гроз<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Симфония молний">](AURA%20Collection/packs/elements/skins/legendary/kitten/skin.svg)<br>Симфония молний<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/elements/skins/rare/piglet/portrait.png" width="112" height="112" alt="Юный росток">](AURA%20Collection/packs/elements/skins/rare/piglet/skin.svg)<br>Юный росток<br>Папка: <code>AURA Collection/packs/elements/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/piglet/portrait.png" width="112" height="112" alt="Садовник дождей">](AURA%20Collection/packs/elements/skins/epic/piglet/skin.svg)<br>Садовник дождей<br>Папка: <code>AURA Collection/packs/elements/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Хранитель теплицы">](AURA%20Collection/packs/elements/skins/mythic/piglet/skin.svg)<br>Хранитель теплицы<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Хозяин висячих садов">](AURA%20Collection/packs/elements/skins/legendary/piglet/skin.svg)<br>Хозяин висячих садов<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/elements/skins/rare/puppy/portrait.png" width="112" height="112" alt="Звёздная крупица">](AURA%20Collection/packs/elements/skins/rare/puppy/skin.svg)<br>Звёздная крупица<br>Папка: <code>AURA Collection/packs/elements/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/epic/puppy/portrait.png" width="112" height="112" alt="Картограф неба">](AURA%20Collection/packs/elements/skins/epic/puppy/skin.svg)<br>Картограф неба<br>Папка: <code>AURA Collection/packs/elements/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Штурман созвездий">](AURA%20Collection/packs/elements/skins/mythic/puppy/skin.svg)<br>Штурман созвездий<br>Папка: <code>AURA Collection/packs/elements/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/elements/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Мастер небесных карт">](AURA%20Collection/packs/elements/skins/legendary/puppy/skin.svg)<br>Мастер небесных карт<br>Папка: <code>AURA Collection/packs/elements/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-glamour"></a>

## 06. Гламур

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Гламур Design by Lease: вечерние наряды, шёлк, жемчуг, сцена и салонные аксессуары.

![Гламур — обзор всех 32 скинов](AURA%20Collection/packs/glamour/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/glamour/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/glamour/skins/rare/bunny/portrait.png" width="112" height="112" alt="Шёлковая лента">](AURA%20Collection/packs/glamour/skins/rare/bunny/skin.svg)<br>Шёлковая лента<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/bunny/portrait.png" width="112" height="112" alt="Вечерний выход">](AURA%20Collection/packs/glamour/skins/epic/bunny/skin.svg)<br>Вечерний выход<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Жемчужный подиум">](AURA%20Collection/packs/glamour/skins/mythic/bunny/skin.svg)<br>Жемчужный подиум<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Икона шёлкового бала">](AURA%20Collection/packs/glamour/skins/legendary/bunny/skin.svg)<br>Икона шёлкового бала<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/glamour/skins/rare/dragon/portrait.png" width="112" height="112" alt="Бархатный дебют">](AURA%20Collection/packs/glamour/skins/rare/dragon/skin.svg)<br>Бархатный дебют<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/dragon/portrait.png" width="112" height="112" alt="Золотая ложа">](AURA%20Collection/packs/glamour/skins/epic/dragon/skin.svg)<br>Золотая ложа<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Бархатный импресарио">](AURA%20Collection/packs/glamour/skins/mythic/dragon/skin.svg)<br>Бархатный импресарио<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Хозяин звёздной сцены">](AURA%20Collection/packs/glamour/skins/legendary/dragon/skin.svg)<br>Хозяин звёздной сцены<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/glamour/skins/rare/fox/portrait.png" width="112" height="112" alt="Медовый смокинг">](AURA%20Collection/packs/glamour/skins/rare/fox/skin.svg)<br>Медовый смокинг<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/fox/portrait.png" width="112" height="112" alt="Галстук арт-деко">](AURA%20Collection/packs/glamour/skins/epic/fox/skin.svg)<br>Галстук арт-деко<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/fox/portrait.png" width="112" height="112" alt="Светский денди">](AURA%20Collection/packs/glamour/skins/mythic/fox/skin.svg)<br>Светский денди<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/fox/portrait.png" width="112" height="112" alt="Легенда золотого салона">](AURA%20Collection/packs/glamour/skins/legendary/fox/skin.svg)<br>Легенда золотого салона<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/glamour/skins/rare/hamster/portrait.png" width="112" height="112" alt="Первый кадр">](AURA%20Collection/packs/glamour/skins/rare/hamster/skin.svg)<br>Первый кадр<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/hamster/portrait.png" width="112" height="112" alt="Вспышка вечера">](AURA%20Collection/packs/glamour/skins/epic/hamster/skin.svg)<br>Вспышка вечера<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Фотограф премьеры">](AURA%20Collection/packs/glamour/skins/mythic/hamster/skin.svg)<br>Фотограф премьеры<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Мастер красной дорожки">](AURA%20Collection/packs/glamour/skins/legendary/hamster/skin.svg)<br>Мастер красной дорожки<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/glamour/skins/rare/hippo/portrait.png" width="112" height="112" alt="Оперный дебют">](AURA%20Collection/packs/glamour/skins/rare/hippo/skin.svg)<br>Оперный дебют<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/hippo/portrait.png" width="112" height="112" alt="Полуночный фрак">](AURA%20Collection/packs/glamour/skins/epic/hippo/skin.svg)<br>Полуночный фрак<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Хранитель ложи">](AURA%20Collection/packs/glamour/skins/mythic/hippo/skin.svg)<br>Хранитель ложи<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Маэстро оперного бала">](AURA%20Collection/packs/glamour/skins/legendary/hippo/skin.svg)<br>Маэстро оперного бала<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/glamour/skins/rare/kitten/portrait.png" width="112" height="112" alt="Мятный жакет">](AURA%20Collection/packs/glamour/skins/rare/kitten/skin.svg)<br>Мятный жакет<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/kitten/portrait.png" width="112" height="112" alt="Модный акцент">](AURA%20Collection/packs/glamour/skins/epic/kitten/skin.svg)<br>Модный акцент<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Кутюрный силуэт">](AURA%20Collection/packs/glamour/skins/mythic/kitten/skin.svg)<br>Кутюрный силуэт<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Архитектор высокой моды">](AURA%20Collection/packs/glamour/skins/legendary/kitten/skin.svg)<br>Архитектор высокой моды<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/glamour/skins/rare/piglet/portrait.png" width="112" height="112" alt="Розовый джаз">](AURA%20Collection/packs/glamour/skins/rare/piglet/skin.svg)<br>Розовый джаз<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/piglet/portrait.png" width="112" height="112" alt="Шёлковая мелодия">](AURA%20Collection/packs/glamour/skins/epic/piglet/skin.svg)<br>Шёлковая мелодия<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Золотой микрофон">](AURA%20Collection/packs/glamour/skins/mythic/piglet/skin.svg)<br>Золотой микрофон<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Звезда джазового вечера">](AURA%20Collection/packs/glamour/skins/legendary/piglet/skin.svg)<br>Звезда джазового вечера<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/glamour/skins/rare/puppy/portrait.png" width="112" height="112" alt="Вечерний визит">](AURA%20Collection/packs/glamour/skins/rare/puppy/skin.svg)<br>Вечерний визит<br>Папка: <code>AURA Collection/packs/glamour/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/epic/puppy/portrait.png" width="112" height="112" alt="Лиловый жилет">](AURA%20Collection/packs/glamour/skins/epic/puppy/skin.svg)<br>Лиловый жилет<br>Папка: <code>AURA Collection/packs/glamour/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Салонный магистр">](AURA%20Collection/packs/glamour/skins/mythic/puppy/skin.svg)<br>Салонный магистр<br>Папка: <code>AURA Collection/packs/glamour/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/glamour/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Легенда вечернего салона">](AURA%20Collection/packs/glamour/skins/legendary/puppy/skin.svg)<br>Легенда вечернего салона<br>Папка: <code>AURA Collection/packs/glamour/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-storybook"></a>

## 07. Мультсказка

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Авторская мультсказка: выразительные силуэты, сказочные профессии и отдельные чёрно-белые образы.

![Мультсказка — обзор всех 32 скинов](AURA%20Collection/packs/storybook/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/storybook/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/storybook/skins/rare/bunny/portrait.png" width="112" height="112" alt="Огонёк в окне">](AURA%20Collection/packs/storybook/skins/rare/bunny/skin.svg)<br>Огонёк в окне<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/bunny/portrait.png" width="112" height="112" alt="Лесной фонарщик">](AURA%20Collection/packs/storybook/skins/epic/bunny/skin.svg)<br>Лесной фонарщик<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Праздник светлячков">](AURA%20Collection/packs/storybook/skins/mythic/bunny/skin.svg)<br>Праздник светлячков<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Хранитель тысячи огней">](AURA%20Collection/packs/storybook/skins/legendary/bunny/skin.svg)<br>Хранитель тысячи огней<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/storybook/skins/rare/dragon/portrait.png" width="112" height="112" alt="Мука на крыльях">](AURA%20Collection/packs/storybook/skins/rare/dragon/skin.svg)<br>Мука на крыльях<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/dragon/portrait.png" width="112" height="112" alt="Булочки для облаков">](AURA%20Collection/packs/storybook/skins/epic/dragon/skin.svg)<br>Булочки для облаков<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Небесная пекарня">](AURA%20Collection/packs/storybook/skins/mythic/dragon/skin.svg)<br>Небесная пекарня<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Мастер воздушных булок">](AURA%20Collection/packs/storybook/skins/legendary/dragon/skin.svg)<br>Мастер воздушных булок<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/storybook/skins/rare/fox/portrait.png" width="112" height="112" alt="Первая кукла">](AURA%20Collection/packs/storybook/skins/rare/fox/skin.svg)<br>Первая кукла<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/fox/portrait.png" width="112" height="112" alt="Лис за кулисами">](AURA%20Collection/packs/storybook/skins/epic/fox/skin.svg)<br>Лис за кулисами<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/fox/portrait.png" width="112" height="112" alt="Театр чудес">](AURA%20Collection/packs/storybook/skins/mythic/fox/skin.svg)<br>Театр чудес<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/fox/portrait.png" width="112" height="112" alt="Маэстро сказочных нитей">](AURA%20Collection/packs/storybook/skins/legendary/fox/skin.svg)<br>Маэстро сказочных нитей<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/storybook/skins/rare/hamster/portrait.png" width="112" height="112" alt="Тиканье жёлудя">](AURA%20Collection/packs/storybook/skins/rare/hamster/skin.svg)<br>Тиканье жёлудя<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/hamster/portrait.png" width="112" height="112" alt="Маленький часовщик">](AURA%20Collection/packs/storybook/skins/epic/hamster/skin.svg)<br>Маленький часовщик<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Часы листопада">](AURA%20Collection/packs/storybook/skins/mythic/hamster/skin.svg)<br>Часы листопада<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Хранитель времени леса">](AURA%20Collection/packs/storybook/skins/legendary/hamster/skin.svg)<br>Хранитель времени леса<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/storybook/skins/rare/hippo/portrait.png" width="112" height="112" alt="Лодочник пруда">](AURA%20Collection/packs/storybook/skins/rare/hippo/skin.svg)<br>Лодочник пруда<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/hippo/portrait.png" width="112" height="112" alt="Лилия на весле">](AURA%20Collection/packs/storybook/skins/epic/hippo/skin.svg)<br>Лилия на весле<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Переправа чудес">](AURA%20Collection/packs/storybook/skins/mythic/hippo/skin.svg)<br>Переправа чудес<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Капитан лунного пруда">](AURA%20Collection/packs/storybook/skins/legendary/hippo/skin.svg)<br>Капитан лунного пруда<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/storybook/skins/rare/kitten/portrait.png" width="112" height="112" alt="Катушка историй">](AURA%20Collection/packs/storybook/skins/rare/kitten/skin.svg)<br>Катушка историй<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/kitten/portrait.png" width="112" height="112" alt="Нитка приключений">](AURA%20Collection/packs/storybook/skins/epic/kitten/skin.svg)<br>Нитка приключений<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Портной радуги">](AURA%20Collection/packs/storybook/skins/mythic/kitten/skin.svg)<br>Портной радуги<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Мастер сказочных стежков">](AURA%20Collection/packs/storybook/skins/legendary/kitten/skin.svg)<br>Мастер сказочных стежков<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/storybook/skins/rare/piglet/portrait.png" width="112" height="112" alt="Облачный росток">](AURA%20Collection/packs/storybook/skins/rare/piglet/skin.svg)<br>Облачный росток<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/piglet/portrait.png" width="112" height="112" alt="Летающая клумба">](AURA%20Collection/packs/storybook/skins/epic/piglet/skin.svg)<br>Летающая клумба<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Сад над деревней">](AURA%20Collection/packs/storybook/skins/mythic/piglet/skin.svg)<br>Сад над деревней<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Хранитель облачных садов">](AURA%20Collection/packs/storybook/skins/legendary/piglet/skin.svg)<br>Хранитель облачных садов<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/storybook/skins/rare/puppy/portrait.png" width="112" height="112" alt="Письмо для ветра">](AURA%20Collection/packs/storybook/skins/rare/puppy/skin.svg)<br>Письмо для ветра<br>Папка: <code>AURA Collection/packs/storybook/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/epic/puppy/portrait.png" width="112" height="112" alt="Небесный почтальон">](AURA%20Collection/packs/storybook/skins/epic/puppy/skin.svg)<br>Небесный почтальон<br>Папка: <code>AURA Collection/packs/storybook/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Почта дальних звёзд">](AURA%20Collection/packs/storybook/skins/mythic/puppy/skin.svg)<br>Почта дальних звёзд<br>Папка: <code>AURA Collection/packs/storybook/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/storybook/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Доставщик счастливых вестей">](AURA%20Collection/packs/storybook/skins/legendary/puppy/skin.svg)<br>Доставщик счастливых вестей<br>Папка: <code>AURA Collection/packs/storybook/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-racing"></a>

## 08. Автогонщики

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Автогонщики с контрастными шлемами, экипировкой и собственными гоночными машинами у легендарных персонажей.

![Автогонщики — обзор всех 32 скинов](AURA%20Collection/packs/racing/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/racing/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/racing/skins/rare/bunny/portrait.png" width="112" height="112" alt="Первый старт">](AURA%20Collection/packs/racing/skins/rare/bunny/skin.svg)<br>Первый старт<br>Папка: <code>AURA Collection/packs/racing/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/bunny/portrait.png" width="112" height="112" alt="Красный сектор">](AURA%20Collection/packs/racing/skins/epic/bunny/skin.svg)<br>Красный сектор<br>Папка: <code>AURA Collection/packs/racing/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Атака на поул">](AURA%20Collection/packs/racing/skins/mythic/bunny/skin.svg)<br>Атака на поул<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Чемпион формулы">](AURA%20Collection/packs/racing/skins/legendary/bunny/skin.svg)<br>Чемпион формулы<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/racing/skins/rare/dragon/portrait.png" width="112" height="112" alt="Гравийный след">](AURA%20Collection/packs/racing/skins/rare/dragon/skin.svg)<br>Гравийный след<br>Папка: <code>AURA Collection/packs/racing/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/dragon/portrait.png" width="112" height="112" alt="Лесная шпилька">](AURA%20Collection/packs/racing/skins/epic/dragon/skin.svg)<br>Лесная шпилька<br>Папка: <code>AURA Collection/packs/racing/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Победный спецучасток">](AURA%20Collection/packs/racing/skins/mythic/dragon/skin.svg)<br>Победный спецучасток<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Король раллийных дорог">](AURA%20Collection/packs/racing/skins/legendary/dragon/skin.svg)<br>Король раллийных дорог<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/racing/skins/rare/fox/portrait.png" width="112" height="112" alt="Первый занос">](AURA%20Collection/packs/racing/skins/rare/fox/skin.svg)<br>Первый занос<br>Папка: <code>AURA Collection/packs/racing/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/fox/portrait.png" width="112" height="112" alt="Сиреневый апекс">](AURA%20Collection/packs/racing/skins/epic/fox/skin.svg)<br>Сиреневый апекс<br>Папка: <code>AURA Collection/packs/racing/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/fox/portrait.png" width="112" height="112" alt="Дымный вираж">](AURA%20Collection/packs/racing/skins/mythic/fox/skin.svg)<br>Дымный вираж<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/fox/portrait.png" width="112" height="112" alt="Маэстро бокового скольжения">](AURA%20Collection/packs/racing/skins/legendary/fox/skin.svg)<br>Маэстро бокового скольжения<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/racing/skins/rare/hamster/portrait.png" width="112" height="112" alt="Юный картингист">](AURA%20Collection/packs/racing/skins/rare/hamster/skin.svg)<br>Юный картингист<br>Папка: <code>AURA Collection/packs/racing/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/hamster/portrait.png" width="112" height="112" alt="Жёлтый номер">](AURA%20Collection/packs/racing/skins/epic/hamster/skin.svg)<br>Жёлтый номер<br>Папка: <code>AURA Collection/packs/racing/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Рекорд малого кольца">](AURA%20Collection/packs/racing/skins/mythic/hamster/skin.svg)<br>Рекорд малого кольца<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Звезда картодрома">](AURA%20Collection/packs/racing/skins/legendary/hamster/skin.svg)<br>Звезда картодрома<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/racing/skins/rare/hippo/portrait.png" width="112" height="112" alt="Ночная смена">](AURA%20Collection/packs/racing/skins/rare/hippo/skin.svg)<br>Ночная смена<br>Папка: <code>AURA Collection/packs/racing/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/hippo/portrait.png" width="112" height="112" alt="Дальний заезд">](AURA%20Collection/packs/racing/skins/epic/hippo/skin.svg)<br>Дальний заезд<br>Папка: <code>AURA Collection/packs/racing/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Финиш марафона">](AURA%20Collection/packs/racing/skins/mythic/hippo/skin.svg)<br>Финиш марафона<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Легенда гонки на сутки">](AURA%20Collection/packs/racing/skins/legendary/hippo/skin.svg)<br>Легенда гонки на сутки<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/racing/skins/rare/kitten/portrait.png" width="112" height="112" alt="Мятный секундомер">](AURA%20Collection/packs/racing/skins/rare/kitten/skin.svg)<br>Мятный секундомер<br>Папка: <code>AURA Collection/packs/racing/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/kitten/portrait.png" width="112" height="112" alt="Чистый круг">](AURA%20Collection/packs/racing/skins/epic/kitten/skin.svg)<br>Чистый круг<br>Папка: <code>AURA Collection/packs/racing/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Рекорд трассы">](AURA%20Collection/packs/racing/skins/mythic/kitten/skin.svg)<br>Рекорд трассы<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Повелитель быстрого круга">](AURA%20Collection/packs/racing/skins/legendary/kitten/skin.svg)<br>Повелитель быстрого круга<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/racing/skins/rare/piglet/portrait.png" width="112" height="112" alt="Песчаный старт">](AURA%20Collection/packs/racing/skins/rare/piglet/skin.svg)<br>Песчаный старт<br>Папка: <code>AURA Collection/packs/racing/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/piglet/portrait.png" width="112" height="112" alt="Дюнный компас">](AURA%20Collection/packs/racing/skins/epic/piglet/skin.svg)<br>Дюнный компас<br>Папка: <code>AURA Collection/packs/racing/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Штурм барханов">](AURA%20Collection/packs/racing/skins/mythic/piglet/skin.svg)<br>Штурм барханов<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Чемпион пустынных маршрутов">](AURA%20Collection/packs/racing/skins/legendary/piglet/skin.svg)<br>Чемпион пустынных маршрутов<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/racing/skins/rare/puppy/portrait.png" width="112" height="112" alt="Гаражный дебют">](AURA%20Collection/packs/racing/skins/rare/puppy/skin.svg)<br>Гаражный дебют<br>Папка: <code>AURA Collection/packs/racing/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/epic/puppy/portrait.png" width="112" height="112" alt="Серебряный кузов">](AURA%20Collection/packs/racing/skins/epic/puppy/skin.svg)<br>Серебряный кузов<br>Папка: <code>AURA Collection/packs/racing/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Большой финал">](AURA%20Collection/packs/racing/skins/mythic/puppy/skin.svg)<br>Большой финал<br>Папка: <code>AURA Collection/packs/racing/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/racing/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Обладатель кубка GT">](AURA%20Collection/packs/racing/skins/legendary/puppy/skin.svg)<br>Обладатель кубка GT<br>Папка: <code>AURA Collection/packs/racing/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-space_operation"></a>

## 09. Космонавты мира

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Космонавты разных стран: тренировочная форма, стартовые скафандры, подготовка к выходу и работа за бортом.

![Космонавты мира — обзор всех 32 скинов](AURA%20Collection/packs/space_operation/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/space_operation/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/bunny/portrait.png" width="112" height="112" alt="Россия · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/bunny/skin.svg)<br>Россия · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/bunny/portrait.png" width="112" height="112" alt="Россия · Старт">](AURA%20Collection/packs/space_operation/skins/epic/bunny/skin.svg)<br>Россия · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Россия · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/bunny/skin.svg)<br>Россия · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Россия · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/bunny/skin.svg)<br>Россия · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/space_operation/skins/rare/dragon/portrait.png" width="112" height="112" alt="США · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/dragon/skin.svg)<br>США · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/dragon/portrait.png" width="112" height="112" alt="США · Старт">](AURA%20Collection/packs/space_operation/skins/epic/dragon/skin.svg)<br>США · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/dragon/portrait.png" width="112" height="112" alt="США · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/dragon/skin.svg)<br>США · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/dragon/portrait.png" width="112" height="112" alt="США · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/dragon/skin.svg)<br>США · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/fox/portrait.png" width="112" height="112" alt="Китай · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/fox/skin.svg)<br>Китай · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/fox/portrait.png" width="112" height="112" alt="Китай · Старт">](AURA%20Collection/packs/space_operation/skins/epic/fox/skin.svg)<br>Китай · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/fox/portrait.png" width="112" height="112" alt="Китай · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/fox/skin.svg)<br>Китай · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/fox/portrait.png" width="112" height="112" alt="Китай · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/fox/skin.svg)<br>Китай · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/hamster/portrait.png" width="112" height="112" alt="Япония · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/hamster/skin.svg)<br>Япония · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/hamster/portrait.png" width="112" height="112" alt="Япония · Старт">](AURA%20Collection/packs/space_operation/skins/epic/hamster/skin.svg)<br>Япония · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Япония · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/hamster/skin.svg)<br>Япония · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Япония · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/hamster/skin.svg)<br>Япония · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/space_operation/skins/rare/hippo/portrait.png" width="112" height="112" alt="Канада · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/hippo/skin.svg)<br>Канада · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/hippo/portrait.png" width="112" height="112" alt="Канада · Старт">](AURA%20Collection/packs/space_operation/skins/epic/hippo/skin.svg)<br>Канада · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Канада · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/hippo/skin.svg)<br>Канада · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Канада · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/hippo/skin.svg)<br>Канада · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/kitten/portrait.png" width="112" height="112" alt="Франция · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/kitten/skin.svg)<br>Франция · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/kitten/portrait.png" width="112" height="112" alt="Франция · Старт">](AURA%20Collection/packs/space_operation/skins/epic/kitten/skin.svg)<br>Франция · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Франция · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/kitten/skin.svg)<br>Франция · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Франция · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/kitten/skin.svg)<br>Франция · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/piglet/portrait.png" width="112" height="112" alt="Германия · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/piglet/skin.svg)<br>Германия · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/piglet/portrait.png" width="112" height="112" alt="Германия · Старт">](AURA%20Collection/packs/space_operation/skins/epic/piglet/skin.svg)<br>Германия · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Германия · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/piglet/skin.svg)<br>Германия · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Германия · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/piglet/skin.svg)<br>Германия · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/space_operation/skins/rare/puppy/portrait.png" width="112" height="112" alt="Италия · Тренировка">](AURA%20Collection/packs/space_operation/skins/rare/puppy/skin.svg)<br>Италия · Тренировка<br>Папка: <code>AURA Collection/packs/space_operation/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/epic/puppy/portrait.png" width="112" height="112" alt="Италия · Старт">](AURA%20Collection/packs/space_operation/skins/epic/puppy/skin.svg)<br>Италия · Старт<br>Папка: <code>AURA Collection/packs/space_operation/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Италия · Перед выходом">](AURA%20Collection/packs/space_operation/skins/mythic/puppy/skin.svg)<br>Италия · Перед выходом<br>Папка: <code>AURA Collection/packs/space_operation/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/space_operation/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Италия · Открытый космос">](AURA%20Collection/packs/space_operation/skins/legendary/puppy/skin.svg)<br>Италия · Открытый космос<br>Папка: <code>AURA Collection/packs/space_operation/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-anime_animal_girls"></a>

## 10. Аниме · зверокостюмы

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Миниатюрные женские персонажи в зверокостюмах: пиксельное аниме с ушками, хвостами и тематическими деталями.

![Аниме · зверокостюмы — обзор всех 32 скинов](AURA%20Collection/packs/anime_animal_girls/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/anime_animal_girls/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/bunny/portrait.png" width="112" height="112" alt="Лавандовое утро">](AURA%20Collection/packs/anime_animal_girls/skins/rare/bunny/skin.svg)<br>Лавандовое утро<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/bunny/portrait.png" width="112" height="112" alt="Заячьи ленточки">](AURA%20Collection/packs/anime_animal_girls/skins/epic/bunny/skin.svg)<br>Заячьи ленточки<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Хранительница лунных писем">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/bunny/skin.svg)<br>Хранительница лунных писем<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Лунный бал Миры">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/bunny/skin.svg)<br>Лунный бал Миры<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/dragon/portrait.png" width="112" height="112" alt="Драконья дремота">](AURA%20Collection/packs/anime_animal_girls/skins/rare/dragon/skin.svg)<br>Драконья дремота<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/dragon/portrait.png" width="112" height="112" alt="Нефритовый ветер">](AURA%20Collection/packs/anime_animal_girls/skins/epic/dragon/skin.svg)<br>Нефритовый ветер<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Хранительница облачных крыльев">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/dragon/skin.svg)<br>Хранительница облачных крыльев<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Фестиваль нефритовых драконов">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/dragon/skin.svg)<br>Фестиваль нефритовых драконов<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/fox/portrait.png" width="112" height="112" alt="Тёплый лисий день">](AURA%20Collection/packs/anime_animal_girls/skins/rare/fox/skin.svg)<br>Тёплый лисий день<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/fox/portrait.png" width="112" height="112" alt="Осенняя прогулка">](AURA%20Collection/packs/anime_animal_girls/skins/epic/fox/skin.svg)<br>Осенняя прогулка<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/fox/portrait.png" width="112" height="112" alt="Проводница янтарных троп">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/fox/skin.svg)<br>Проводница янтарных троп<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/fox/portrait.png" width="112" height="112" alt="Танец девяти лент">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/fox/skin.svg)<br>Танец девяти лент<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/hamster/portrait.png" width="112" height="112" alt="Медовый выходной">](AURA%20Collection/packs/anime_animal_girls/skins/rare/hamster/skin.svg)<br>Медовый выходной<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/hamster/portrait.png" width="112" height="112" alt="Карамельные карманы">](AURA%20Collection/packs/anime_animal_girls/skins/epic/hamster/skin.svg)<br>Карамельные карманы<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Чародейка тёплых снов">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/hamster/skin.svg)<br>Чародейка тёплых снов<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Карамельная карусель">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/hamster/skin.svg)<br>Карамельная карусель<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/hippo/portrait.png" width="112" height="112" alt="Сиреневая дремота">](AURA%20Collection/packs/anime_animal_girls/skins/rare/hippo/skin.svg)<br>Сиреневая дремота<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/hippo/portrait.png" width="112" height="112" alt="Облачный воротник">](AURA%20Collection/packs/anime_animal_girls/skins/epic/hippo/skin.svg)<br>Облачный воротник<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Хранительница тихих озёр">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/hippo/skin.svg)<br>Хранительница тихих озёр<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Жемчужный павильон">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/hippo/skin.svg)<br>Жемчужный павильон<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/kitten/portrait.png" width="112" height="112" alt="Кошачий полдень">](AURA%20Collection/packs/anime_animal_girls/skins/rare/kitten/skin.svg)<br>Кошачий полдень<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/kitten/portrait.png" width="112" height="112" alt="Лиловый переулок">](AURA%20Collection/packs/anime_animal_girls/skins/epic/kitten/skin.svg)<br>Лиловый переулок<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Проводница сумерек">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/kitten/skin.svg)<br>Проводница сумерек<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Ноктюрн бархатной кошки">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/kitten/skin.svg)<br>Ноктюрн бархатной кошки<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/piglet/portrait.png" width="112" height="112" alt="Персиковое утро">](AURA%20Collection/packs/anime_animal_girls/skins/rare/piglet/skin.svg)<br>Персиковое утро<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/piglet/portrait.png" width="112" height="112" alt="Розовый кондитер">](AURA%20Collection/packs/anime_animal_girls/skins/epic/piglet/skin.svg)<br>Розовый кондитер<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Садовница чайных роз">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/piglet/skin.svg)<br>Садовница чайных роз<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Бал персиковых лепестков">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/piglet/skin.svg)<br>Бал персиковых лепестков<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/rare/puppy/portrait.png" width="112" height="112" alt="Карамельная прогулка">](AURA%20Collection/packs/anime_animal_girls/skins/rare/puppy/skin.svg)<br>Карамельная прогулка<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/epic/puppy/portrait.png" width="112" height="112" alt="Почта добрых вестей">](AURA%20Collection/packs/anime_animal_girls/skins/epic/puppy/skin.svg)<br>Почта добрых вестей<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Путешественница тёплых дорог">](AURA%20Collection/packs/anime_animal_girls/skins/mythic/puppy/skin.svg)<br>Путешественница тёплых дорог<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/anime_animal_girls/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Большое путешествие Хару">](AURA%20Collection/packs/anime_animal_girls/skins/legendary/puppy/skin.svg)<br>Большое путешествие Хару<br>Папка: <code>AURA Collection/packs/anime_animal_girls/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-default"></a>

## 11. Профессии и костюмы

**Agugis · 32 скина · 8 животных × 4 редкости.**

Профессии и костюмы: повар, пилот, детектив, участник космической экспедиции, механик, фотограф, музыкант и спасатель.

![Профессии и костюмы — обзор всех 32 скинов](AURA%20Collection/packs/default/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/default/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/default/skins/rare/bunny/portrait.png" width="112" height="112" alt="Кухонный помощник">](AURA%20Collection/packs/default/skins/rare/bunny/skin.svg)<br>Кухонный помощник<br>Папка: <code>AURA Collection/packs/default/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/bunny/portrait.png" width="112" height="112" alt="Повар бистро">](AURA%20Collection/packs/default/skins/epic/bunny/skin.svg)<br>Повар бистро<br>Папка: <code>AURA Collection/packs/default/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Шеф-кондитер">](AURA%20Collection/packs/default/skins/mythic/bunny/skin.svg)<br>Шеф-кондитер<br>Папка: <code>AURA Collection/packs/default/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Шеф ресторана">](AURA%20Collection/packs/default/skins/legendary/bunny/skin.svg)<br>Шеф ресторана<br>Папка: <code>AURA Collection/packs/default/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/default/skins/rare/dragon/portrait.png" width="112" height="112" alt="Курсант">](AURA%20Collection/packs/default/skins/rare/dragon/skin.svg)<br>Курсант<br>Папка: <code>AURA Collection/packs/default/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/dragon/portrait.png" width="112" height="112" alt="Почтовый авиатор">](AURA%20Collection/packs/default/skins/epic/dragon/skin.svg)<br>Почтовый авиатор<br>Папка: <code>AURA Collection/packs/default/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Пилот экспедиции">](AURA%20Collection/packs/default/skins/mythic/dragon/skin.svg)<br>Пилот экспедиции<br>Папка: <code>AURA Collection/packs/default/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Лётчик-испытатель">](AURA%20Collection/packs/default/skins/legendary/dragon/skin.svg)<br>Лётчик-испытатель<br>Папка: <code>AURA Collection/packs/default/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/default/skins/rare/fox/portrait.png" width="112" height="112" alt="Наблюдатель">](AURA%20Collection/packs/default/skins/rare/fox/skin.svg)<br>Наблюдатель<br>Папка: <code>AURA Collection/packs/default/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/fox/portrait.png" width="112" height="112" alt="Частный сыщик">](AURA%20Collection/packs/default/skins/epic/fox/skin.svg)<br>Частный сыщик<br>Папка: <code>AURA Collection/packs/default/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/fox/portrait.png" width="112" height="112" alt="Инспектор">](AURA%20Collection/packs/default/skins/mythic/fox/skin.svg)<br>Инспектор<br>Папка: <code>AURA Collection/packs/default/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/fox/portrait.png" width="112" height="112" alt="Детектив дождливого города">](AURA%20Collection/packs/default/skins/legendary/fox/skin.svg)<br>Детектив дождливого города<br>Папка: <code>AURA Collection/packs/default/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/default/skins/rare/hamster/portrait.png" width="112" height="112" alt="Стажёр миссии">](AURA%20Collection/packs/default/skins/rare/hamster/skin.svg)<br>Стажёр миссии<br>Папка: <code>AURA Collection/packs/default/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/hamster/portrait.png" width="112" height="112" alt="Орбитальный исследователь">](AURA%20Collection/packs/default/skins/epic/hamster/skin.svg)<br>Орбитальный исследователь<br>Папка: <code>AURA Collection/packs/default/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Лунный геолог">](AURA%20Collection/packs/default/skins/mythic/hamster/skin.svg)<br>Лунный геолог<br>Папка: <code>AURA Collection/packs/default/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Командир экспедиции">](AURA%20Collection/packs/default/skins/legendary/hamster/skin.svg)<br>Командир экспедиции<br>Папка: <code>AURA Collection/packs/default/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/default/skins/rare/hippo/portrait.png" width="112" height="112" alt="Помощник мастерской">](AURA%20Collection/packs/default/skins/rare/hippo/skin.svg)<br>Помощник мастерской<br>Папка: <code>AURA Collection/packs/default/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/hippo/portrait.png" width="112" height="112" alt="Автомеханик">](AURA%20Collection/packs/default/skins/epic/hippo/skin.svg)<br>Автомеханик<br>Папка: <code>AURA Collection/packs/default/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Мастер-сварщик">](AURA%20Collection/packs/default/skins/mythic/hippo/skin.svg)<br>Мастер-сварщик<br>Папка: <code>AURA Collection/packs/default/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Инженер гоночной команды">](AURA%20Collection/packs/default/skins/legendary/hippo/skin.svg)<br>Инженер гоночной команды<br>Папка: <code>AURA Collection/packs/default/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/default/skins/rare/kitten/portrait.png" width="112" height="112" alt="Фотолюбитель">](AURA%20Collection/packs/default/skins/rare/kitten/skin.svg)<br>Фотолюбитель<br>Папка: <code>AURA Collection/packs/default/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/kitten/portrait.png" width="112" height="112" alt="Уличный фотограф">](AURA%20Collection/packs/default/skins/epic/kitten/skin.svg)<br>Уличный фотограф<br>Папка: <code>AURA Collection/packs/default/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Репортёр">](AURA%20Collection/packs/default/skins/mythic/kitten/skin.svg)<br>Репортёр<br>Папка: <code>AURA Collection/packs/default/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Студийный фотограф">](AURA%20Collection/packs/default/skins/legendary/kitten/skin.svg)<br>Студийный фотограф<br>Папка: <code>AURA Collection/packs/default/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/default/skins/rare/piglet/portrait.png" width="112" height="112" alt="Уличный музыкант">](AURA%20Collection/packs/default/skins/rare/piglet/skin.svg)<br>Уличный музыкант<br>Папка: <code>AURA Collection/packs/default/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/piglet/portrait.png" width="112" height="112" alt="Гитарист">](AURA%20Collection/packs/default/skins/epic/piglet/skin.svg)<br>Гитарист<br>Папка: <code>AURA Collection/packs/default/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Саксофонист">](AURA%20Collection/packs/default/skins/mythic/piglet/skin.svg)<br>Саксофонист<br>Папка: <code>AURA Collection/packs/default/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Барабанщик">](AURA%20Collection/packs/default/skins/legendary/piglet/skin.svg)<br>Барабанщик<br>Папка: <code>AURA Collection/packs/default/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/default/skins/rare/puppy/portrait.png" width="112" height="112" alt="Пожарный-доброволец">](AURA%20Collection/packs/default/skins/rare/puppy/skin.svg)<br>Пожарный-доброволец<br>Папка: <code>AURA Collection/packs/default/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/epic/puppy/portrait.png" width="112" height="112" alt="Пожарный расчёта">](AURA%20Collection/packs/default/skins/epic/puppy/skin.svg)<br>Пожарный расчёта<br>Папка: <code>AURA Collection/packs/default/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Спасатель">](AURA%20Collection/packs/default/skins/mythic/puppy/skin.svg)<br>Спасатель<br>Папка: <code>AURA Collection/packs/default/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/default/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Командир спасательного звена">](AURA%20Collection/packs/default/skins/legendary/puppy/skin.svg)<br>Командир спасательного звена<br>Папка: <code>AURA Collection/packs/default/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-aurora"></a>

## 12. Полярное сияние

**Agugis · 32 скина · 8 животных × 4 редкости.**

Полярные световые образы: ленты сияния, дымчатые силуэты, облака, искры и световые хвосты.

![Полярное сияние — обзор всех 32 скинов](AURA%20Collection/packs/aurora/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/aurora/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/aurora/skins/rare/bunny/portrait.png" width="112" height="112" alt="Ленты полярного света">](AURA%20Collection/packs/aurora/skins/rare/bunny/skin.svg)<br>Ленты полярного света<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/bunny/portrait.png" width="112" height="112" alt="Ленты полярного света">](AURA%20Collection/packs/aurora/skins/epic/bunny/skin.svg)<br>Ленты полярного света<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Ленты полярного света">](AURA%20Collection/packs/aurora/skins/mythic/bunny/skin.svg)<br>Ленты полярного света<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Ленты полярного света">](AURA%20Collection/packs/aurora/skins/legendary/bunny/skin.svg)<br>Ленты полярного света<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/aurora/skins/rare/dragon/portrait.png" width="112" height="112" alt="Кометный странник">](AURA%20Collection/packs/aurora/skins/rare/dragon/skin.svg)<br>Кометный странник<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/dragon/portrait.png" width="112" height="112" alt="Кометный странник">](AURA%20Collection/packs/aurora/skins/epic/dragon/skin.svg)<br>Кометный странник<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Кометный странник">](AURA%20Collection/packs/aurora/skins/mythic/dragon/skin.svg)<br>Кометный странник<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Кометный странник">](AURA%20Collection/packs/aurora/skins/legendary/dragon/skin.svg)<br>Кометный странник<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/aurora/skins/rare/fox/portrait.png" width="112" height="112" alt="Звёздный лис">](AURA%20Collection/packs/aurora/skins/rare/fox/skin.svg)<br>Звёздный лис<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/fox/portrait.png" width="112" height="112" alt="Звёздный лис">](AURA%20Collection/packs/aurora/skins/epic/fox/skin.svg)<br>Звёздный лис<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/fox/portrait.png" width="112" height="112" alt="Звёздный лис">](AURA%20Collection/packs/aurora/skins/mythic/fox/skin.svg)<br>Звёздный лис<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/fox/portrait.png" width="112" height="112" alt="Звёздный лис">](AURA%20Collection/packs/aurora/skins/legendary/fox/skin.svg)<br>Звёздный лис<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/aurora/skins/rare/hamster/portrait.png" width="112" height="112" alt="Метеоритный шар">](AURA%20Collection/packs/aurora/skins/rare/hamster/skin.svg)<br>Метеоритный шар<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/hamster/portrait.png" width="112" height="112" alt="Метеоритный шар">](AURA%20Collection/packs/aurora/skins/epic/hamster/skin.svg)<br>Метеоритный шар<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Метеоритный шар">](AURA%20Collection/packs/aurora/skins/mythic/hamster/skin.svg)<br>Метеоритный шар<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Метеоритный шар">](AURA%20Collection/packs/aurora/skins/legendary/hamster/skin.svg)<br>Метеоритный шар<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/aurora/skins/rare/hippo/portrait.png" width="112" height="112" alt="Ледяной исполин">](AURA%20Collection/packs/aurora/skins/rare/hippo/skin.svg)<br>Ледяной исполин<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/hippo/portrait.png" width="112" height="112" alt="Ледяной исполин">](AURA%20Collection/packs/aurora/skins/epic/hippo/skin.svg)<br>Ледяной исполин<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Ледяной исполин">](AURA%20Collection/packs/aurora/skins/mythic/hippo/skin.svg)<br>Ледяной исполин<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Ледяной исполин">](AURA%20Collection/packs/aurora/skins/legendary/hippo/skin.svg)<br>Ледяной исполин<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/aurora/skins/rare/kitten/portrait.png" width="112" height="112" alt="Теневая туманность">](AURA%20Collection/packs/aurora/skins/rare/kitten/skin.svg)<br>Теневая туманность<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/kitten/portrait.png" width="112" height="112" alt="Теневая туманность">](AURA%20Collection/packs/aurora/skins/epic/kitten/skin.svg)<br>Теневая туманность<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Теневая туманность">](AURA%20Collection/packs/aurora/skins/mythic/kitten/skin.svg)<br>Теневая туманность<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Теневая туманность">](AURA%20Collection/packs/aurora/skins/legendary/kitten/skin.svg)<br>Теневая туманность<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/aurora/skins/rare/piglet/portrait.png" width="112" height="112" alt="Облачный плут">](AURA%20Collection/packs/aurora/skins/rare/piglet/skin.svg)<br>Облачный плут<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/piglet/portrait.png" width="112" height="112" alt="Облачный плут">](AURA%20Collection/packs/aurora/skins/epic/piglet/skin.svg)<br>Облачный плут<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Облачный плут">](AURA%20Collection/packs/aurora/skins/mythic/piglet/skin.svg)<br>Облачный плут<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Облачный плут">](AURA%20Collection/packs/aurora/skins/legendary/piglet/skin.svg)<br>Облачный плут<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/aurora/skins/rare/puppy/portrait.png" width="112" height="112" alt="Грозовой след">](AURA%20Collection/packs/aurora/skins/rare/puppy/skin.svg)<br>Грозовой след<br>Папка: <code>AURA Collection/packs/aurora/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/epic/puppy/portrait.png" width="112" height="112" alt="Грозовой след">](AURA%20Collection/packs/aurora/skins/epic/puppy/skin.svg)<br>Грозовой след<br>Папка: <code>AURA Collection/packs/aurora/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Грозовой след">](AURA%20Collection/packs/aurora/skins/mythic/puppy/skin.svg)<br>Грозовой след<br>Папка: <code>AURA Collection/packs/aurora/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/aurora/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Грозовой след">](AURA%20Collection/packs/aurora/skins/legendary/puppy/skin.svg)<br>Грозовой след<br>Папка: <code>AURA Collection/packs/aurora/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-cyberpunk"></a>

## 13. Неоновый город

**Agugis · 32 скина · 8 животных × 4 редкости.**

Неоновый город: курьер, дрон, перехватчик, лаборатория, карьерный мех, сетевой архитектор, басовая станция и спасатель-киборг.

![Неоновый город — обзор всех 32 скинов](AURA%20Collection/packs/cyberpunk/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/cyberpunk/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/bunny/portrait.png" width="112" height="112" alt="Курьер на роллерах">](AURA%20Collection/packs/cyberpunk/skins/rare/bunny/skin.svg)<br>Курьер на роллерах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/bunny/portrait.png" width="112" height="112" alt="Курьер на роллерах">](AURA%20Collection/packs/cyberpunk/skins/epic/bunny/skin.svg)<br>Курьер на роллерах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Курьер на роллерах">](AURA%20Collection/packs/cyberpunk/skins/mythic/bunny/skin.svg)<br>Курьер на роллерах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Курьер на роллерах">](AURA%20Collection/packs/cyberpunk/skins/legendary/bunny/skin.svg)<br>Курьер на роллерах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/dragon/portrait.png" width="112" height="112" alt="Дрон-разведчик">](AURA%20Collection/packs/cyberpunk/skins/rare/dragon/skin.svg)<br>Дрон-разведчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/dragon/portrait.png" width="112" height="112" alt="Дрон-разведчик">](AURA%20Collection/packs/cyberpunk/skins/epic/dragon/skin.svg)<br>Дрон-разведчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Дрон-разведчик">](AURA%20Collection/packs/cyberpunk/skins/mythic/dragon/skin.svg)<br>Дрон-разведчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Дрон-разведчик">](AURA%20Collection/packs/cyberpunk/skins/legendary/dragon/skin.svg)<br>Дрон-разведчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/fox/portrait.png" width="112" height="112" alt="Стелс-перехватчик">](AURA%20Collection/packs/cyberpunk/skins/rare/fox/skin.svg)<br>Стелс-перехватчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/fox/portrait.png" width="112" height="112" alt="Стелс-перехватчик">](AURA%20Collection/packs/cyberpunk/skins/epic/fox/skin.svg)<br>Стелс-перехватчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/fox/portrait.png" width="112" height="112" alt="Стелс-перехватчик">](AURA%20Collection/packs/cyberpunk/skins/mythic/fox/skin.svg)<br>Стелс-перехватчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/fox/portrait.png" width="112" height="112" alt="Стелс-перехватчик">](AURA%20Collection/packs/cyberpunk/skins/legendary/fox/skin.svg)<br>Стелс-перехватчик<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/hamster/portrait.png" width="112" height="112" alt="Лаборатория на лапах">](AURA%20Collection/packs/cyberpunk/skins/rare/hamster/skin.svg)<br>Лаборатория на лапах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/hamster/portrait.png" width="112" height="112" alt="Лаборатория на лапах">](AURA%20Collection/packs/cyberpunk/skins/epic/hamster/skin.svg)<br>Лаборатория на лапах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Лаборатория на лапах">](AURA%20Collection/packs/cyberpunk/skins/mythic/hamster/skin.svg)<br>Лаборатория на лапах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Лаборатория на лапах">](AURA%20Collection/packs/cyberpunk/skins/legendary/hamster/skin.svg)<br>Лаборатория на лапах<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/hippo/portrait.png" width="112" height="112" alt="Карьерный мех">](AURA%20Collection/packs/cyberpunk/skins/rare/hippo/skin.svg)<br>Карьерный мех<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/hippo/portrait.png" width="112" height="112" alt="Карьерный мех">](AURA%20Collection/packs/cyberpunk/skins/epic/hippo/skin.svg)<br>Карьерный мех<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Карьерный мех">](AURA%20Collection/packs/cyberpunk/skins/mythic/hippo/skin.svg)<br>Карьерный мех<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Карьерный мех">](AURA%20Collection/packs/cyberpunk/skins/legendary/hippo/skin.svg)<br>Карьерный мех<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/kitten/portrait.png" width="112" height="112" alt="Сетевой архитектор">](AURA%20Collection/packs/cyberpunk/skins/rare/kitten/skin.svg)<br>Сетевой архитектор<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/kitten/portrait.png" width="112" height="112" alt="Сетевой архитектор">](AURA%20Collection/packs/cyberpunk/skins/epic/kitten/skin.svg)<br>Сетевой архитектор<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Сетевой архитектор">](AURA%20Collection/packs/cyberpunk/skins/mythic/kitten/skin.svg)<br>Сетевой архитектор<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Сетевой архитектор">](AURA%20Collection/packs/cyberpunk/skins/legendary/kitten/skin.svg)<br>Сетевой архитектор<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/piglet/portrait.png" width="112" height="112" alt="Басовая станция">](AURA%20Collection/packs/cyberpunk/skins/rare/piglet/skin.svg)<br>Басовая станция<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/piglet/portrait.png" width="112" height="112" alt="Басовая станция">](AURA%20Collection/packs/cyberpunk/skins/epic/piglet/skin.svg)<br>Басовая станция<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Басовая станция">](AURA%20Collection/packs/cyberpunk/skins/mythic/piglet/skin.svg)<br>Басовая станция<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Басовая станция">](AURA%20Collection/packs/cyberpunk/skins/legendary/piglet/skin.svg)<br>Басовая станция<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/cyberpunk/skins/rare/puppy/portrait.png" width="112" height="112" alt="Спасатель-киборг">](AURA%20Collection/packs/cyberpunk/skins/rare/puppy/skin.svg)<br>Спасатель-киборг<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/epic/puppy/portrait.png" width="112" height="112" alt="Спасатель-киборг">](AURA%20Collection/packs/cyberpunk/skins/epic/puppy/skin.svg)<br>Спасатель-киборг<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Спасатель-киборг">](AURA%20Collection/packs/cyberpunk/skins/mythic/puppy/skin.svg)<br>Спасатель-киборг<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/cyberpunk/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Спасатель-киборг">](AURA%20Collection/packs/cyberpunk/skins/legendary/puppy/skin.svg)<br>Спасатель-киборг<br>Папка: <code>AURA Collection/packs/cyberpunk/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-ocean"></a>

## 14. Океан

**Agugis · 32 скина · 8 животных × 4 редкости.**

Морские образы: парус, глубинный угорь, крылатка, раковина, батискаф, пиратский капитан, рифовый иглобрюх и серфер.

![Океан — обзор всех 32 скинов](AURA%20Collection/packs/ocean/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/ocean/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/ocean/skins/rare/bunny/portrait.png" width="112" height="112" alt="Парусный штурман">](AURA%20Collection/packs/ocean/skins/rare/bunny/skin.svg)<br>Парусный штурман<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/bunny/portrait.png" width="112" height="112" alt="Парусный штурман">](AURA%20Collection/packs/ocean/skins/epic/bunny/skin.svg)<br>Парусный штурман<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Парусный штурман">](AURA%20Collection/packs/ocean/skins/mythic/bunny/skin.svg)<br>Парусный штурман<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Парусный штурман">](AURA%20Collection/packs/ocean/skins/legendary/bunny/skin.svg)<br>Парусный штурман<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/ocean/skins/rare/dragon/portrait.png" width="112" height="112" alt="Глубинный угорь">](AURA%20Collection/packs/ocean/skins/rare/dragon/skin.svg)<br>Глубинный угорь<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/dragon/portrait.png" width="112" height="112" alt="Глубинный угорь">](AURA%20Collection/packs/ocean/skins/epic/dragon/skin.svg)<br>Глубинный угорь<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Глубинный угорь">](AURA%20Collection/packs/ocean/skins/mythic/dragon/skin.svg)<br>Глубинный угорь<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Глубинный угорь">](AURA%20Collection/packs/ocean/skins/legendary/dragon/skin.svg)<br>Глубинный угорь<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/ocean/skins/rare/fox/portrait.png" width="112" height="112" alt="Лис-крылатка">](AURA%20Collection/packs/ocean/skins/rare/fox/skin.svg)<br>Лис-крылатка<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/fox/portrait.png" width="112" height="112" alt="Лис-крылатка">](AURA%20Collection/packs/ocean/skins/epic/fox/skin.svg)<br>Лис-крылатка<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/fox/portrait.png" width="112" height="112" alt="Лис-крылатка">](AURA%20Collection/packs/ocean/skins/mythic/fox/skin.svg)<br>Лис-крылатка<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/fox/portrait.png" width="112" height="112" alt="Лис-крылатка">](AURA%20Collection/packs/ocean/skins/legendary/fox/skin.svg)<br>Лис-крылатка<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/ocean/skins/rare/hamster/portrait.png" width="112" height="112" alt="Рак-отшельник">](AURA%20Collection/packs/ocean/skins/rare/hamster/skin.svg)<br>Рак-отшельник<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/hamster/portrait.png" width="112" height="112" alt="Рак-отшельник">](AURA%20Collection/packs/ocean/skins/epic/hamster/skin.svg)<br>Рак-отшельник<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Рак-отшельник">](AURA%20Collection/packs/ocean/skins/mythic/hamster/skin.svg)<br>Рак-отшельник<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Рак-отшельник">](AURA%20Collection/packs/ocean/skins/legendary/hamster/skin.svg)<br>Рак-отшельник<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/ocean/skins/rare/hippo/portrait.png" width="112" height="112" alt="Батискаф">](AURA%20Collection/packs/ocean/skins/rare/hippo/skin.svg)<br>Батискаф<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/hippo/portrait.png" width="112" height="112" alt="Батискаф">](AURA%20Collection/packs/ocean/skins/epic/hippo/skin.svg)<br>Батискаф<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Батискаф">](AURA%20Collection/packs/ocean/skins/mythic/hippo/skin.svg)<br>Батискаф<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Батискаф">](AURA%20Collection/packs/ocean/skins/legendary/hippo/skin.svg)<br>Батискаф<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/ocean/skins/rare/kitten/portrait.png" width="112" height="112" alt="Капитан затонувших карт">](AURA%20Collection/packs/ocean/skins/rare/kitten/skin.svg)<br>Капитан затонувших карт<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/kitten/portrait.png" width="112" height="112" alt="Капитан затонувших карт">](AURA%20Collection/packs/ocean/skins/epic/kitten/skin.svg)<br>Капитан затонувших карт<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Капитан затонувших карт">](AURA%20Collection/packs/ocean/skins/mythic/kitten/skin.svg)<br>Капитан затонувших карт<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Капитан затонувших карт">](AURA%20Collection/packs/ocean/skins/legendary/kitten/skin.svg)<br>Капитан затонувших карт<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/ocean/skins/rare/piglet/portrait.png" width="112" height="112" alt="Рифовый иглобрюх">](AURA%20Collection/packs/ocean/skins/rare/piglet/skin.svg)<br>Рифовый иглобрюх<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/piglet/portrait.png" width="112" height="112" alt="Рифовый иглобрюх">](AURA%20Collection/packs/ocean/skins/epic/piglet/skin.svg)<br>Рифовый иглобрюх<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Рифовый иглобрюх">](AURA%20Collection/packs/ocean/skins/mythic/piglet/skin.svg)<br>Рифовый иглобрюх<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Рифовый иглобрюх">](AURA%20Collection/packs/ocean/skins/legendary/piglet/skin.svg)<br>Рифовый иглобрюх<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/ocean/skins/rare/puppy/portrait.png" width="112" height="112" alt="Серфер прилива">](AURA%20Collection/packs/ocean/skins/rare/puppy/skin.svg)<br>Серфер прилива<br>Папка: <code>AURA Collection/packs/ocean/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/epic/puppy/portrait.png" width="112" height="112" alt="Серфер прилива">](AURA%20Collection/packs/ocean/skins/epic/puppy/skin.svg)<br>Серфер прилива<br>Папка: <code>AURA Collection/packs/ocean/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Серфер прилива">](AURA%20Collection/packs/ocean/skins/mythic/puppy/skin.svg)<br>Серфер прилива<br>Папка: <code>AURA Collection/packs/ocean/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ocean/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Серфер прилива">](AURA%20Collection/packs/ocean/skins/legendary/puppy/skin.svg)<br>Серфер прилива<br>Папка: <code>AURA Collection/packs/ocean/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-forest"></a>

## 15. Лесные духи

**Agugis · 32 скина · 8 животных × 4 редкости.**

Лесные духи: папоротники, кора, осенние листья, грибы, мох, крылья мотылька, жёлуди и луговые травы.

![Лесные духи — обзор всех 32 скинов](AURA%20Collection/packs/forest/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/forest/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/forest/skins/rare/bunny/portrait.png" width="112" height="112" alt="Папоротниковый бегун">](AURA%20Collection/packs/forest/skins/rare/bunny/skin.svg)<br>Папоротниковый бегун<br>Папка: <code>AURA Collection/packs/forest/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/bunny/portrait.png" width="112" height="112" alt="Папоротниковый бегун">](AURA%20Collection/packs/forest/skins/epic/bunny/skin.svg)<br>Папоротниковый бегун<br>Папка: <code>AURA Collection/packs/forest/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Папоротниковый бегун">](AURA%20Collection/packs/forest/skins/mythic/bunny/skin.svg)<br>Папоротниковый бегун<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Папоротниковый бегун">](AURA%20Collection/packs/forest/skins/legendary/bunny/skin.svg)<br>Папоротниковый бегун<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/forest/skins/rare/dragon/portrait.png" width="112" height="112" alt="Дракон старого пня">](AURA%20Collection/packs/forest/skins/rare/dragon/skin.svg)<br>Дракон старого пня<br>Папка: <code>AURA Collection/packs/forest/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/dragon/portrait.png" width="112" height="112" alt="Дракон старого пня">](AURA%20Collection/packs/forest/skins/epic/dragon/skin.svg)<br>Дракон старого пня<br>Папка: <code>AURA Collection/packs/forest/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Дракон старого пня">](AURA%20Collection/packs/forest/skins/mythic/dragon/skin.svg)<br>Дракон старого пня<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Дракон старого пня">](AURA%20Collection/packs/forest/skins/legendary/dragon/skin.svg)<br>Дракон старого пня<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/forest/skins/rare/fox/portrait.png" width="112" height="112" alt="Осенний вихрь">](AURA%20Collection/packs/forest/skins/rare/fox/skin.svg)<br>Осенний вихрь<br>Папка: <code>AURA Collection/packs/forest/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/fox/portrait.png" width="112" height="112" alt="Осенний вихрь">](AURA%20Collection/packs/forest/skins/epic/fox/skin.svg)<br>Осенний вихрь<br>Папка: <code>AURA Collection/packs/forest/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/fox/portrait.png" width="112" height="112" alt="Осенний вихрь">](AURA%20Collection/packs/forest/skins/mythic/fox/skin.svg)<br>Осенний вихрь<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/fox/portrait.png" width="112" height="112" alt="Осенний вихрь">](AURA%20Collection/packs/forest/skins/legendary/fox/skin.svg)<br>Осенний вихрь<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/forest/skins/rare/hamster/portrait.png" width="112" height="112" alt="Грибной собиратель">](AURA%20Collection/packs/forest/skins/rare/hamster/skin.svg)<br>Грибной собиратель<br>Папка: <code>AURA Collection/packs/forest/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/hamster/portrait.png" width="112" height="112" alt="Грибной собиратель">](AURA%20Collection/packs/forest/skins/epic/hamster/skin.svg)<br>Грибной собиратель<br>Папка: <code>AURA Collection/packs/forest/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Грибной собиратель">](AURA%20Collection/packs/forest/skins/mythic/hamster/skin.svg)<br>Грибной собиратель<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Грибной собиратель">](AURA%20Collection/packs/forest/skins/legendary/hamster/skin.svg)<br>Грибной собиратель<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/forest/skins/rare/hippo/portrait.png" width="112" height="112" alt="Мшистый валун">](AURA%20Collection/packs/forest/skins/rare/hippo/skin.svg)<br>Мшистый валун<br>Папка: <code>AURA Collection/packs/forest/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/hippo/portrait.png" width="112" height="112" alt="Мшистый валун">](AURA%20Collection/packs/forest/skins/epic/hippo/skin.svg)<br>Мшистый валун<br>Папка: <code>AURA Collection/packs/forest/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Мшистый валун">](AURA%20Collection/packs/forest/skins/mythic/hippo/skin.svg)<br>Мшистый валун<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Мшистый валун">](AURA%20Collection/packs/forest/skins/legendary/hippo/skin.svg)<br>Мшистый валун<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/forest/skins/rare/kitten/portrait.png" width="112" height="112" alt="Ночной мотылёк">](AURA%20Collection/packs/forest/skins/rare/kitten/skin.svg)<br>Ночной мотылёк<br>Папка: <code>AURA Collection/packs/forest/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/kitten/portrait.png" width="112" height="112" alt="Ночной мотылёк">](AURA%20Collection/packs/forest/skins/epic/kitten/skin.svg)<br>Ночной мотылёк<br>Папка: <code>AURA Collection/packs/forest/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Ночной мотылёк">](AURA%20Collection/packs/forest/skins/mythic/kitten/skin.svg)<br>Ночной мотылёк<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Ночной мотылёк">](AURA%20Collection/packs/forest/skins/legendary/kitten/skin.svg)<br>Ночной мотылёк<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/forest/skins/rare/piglet/portrait.png" width="112" height="112" alt="Жёлудевый садовник">](AURA%20Collection/packs/forest/skins/rare/piglet/skin.svg)<br>Жёлудевый садовник<br>Папка: <code>AURA Collection/packs/forest/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/piglet/portrait.png" width="112" height="112" alt="Жёлудевый садовник">](AURA%20Collection/packs/forest/skins/epic/piglet/skin.svg)<br>Жёлудевый садовник<br>Папка: <code>AURA Collection/packs/forest/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Жёлудевый садовник">](AURA%20Collection/packs/forest/skins/mythic/piglet/skin.svg)<br>Жёлудевый садовник<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Жёлудевый садовник">](AURA%20Collection/packs/forest/skins/legendary/piglet/skin.svg)<br>Жёлудевый садовник<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/forest/skins/rare/puppy/portrait.png" width="112" height="112" alt="Следопыт лугов">](AURA%20Collection/packs/forest/skins/rare/puppy/skin.svg)<br>Следопыт лугов<br>Папка: <code>AURA Collection/packs/forest/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/epic/puppy/portrait.png" width="112" height="112" alt="Следопыт лугов">](AURA%20Collection/packs/forest/skins/epic/puppy/skin.svg)<br>Следопыт лугов<br>Папка: <code>AURA Collection/packs/forest/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Следопыт лугов">](AURA%20Collection/packs/forest/skins/mythic/puppy/skin.svg)<br>Следопыт лугов<br>Папка: <code>AURA Collection/packs/forest/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/forest/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Следопыт лугов">](AURA%20Collection/packs/forest/skins/legendary/puppy/skin.svg)<br>Следопыт лугов<br>Папка: <code>AURA Collection/packs/forest/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-formal-suits"></a>

## 16. Классические костюмы

**Agugis · 32 скина · 8 животных × 4 редкости.**

Классические костюмы, смокинги, фраки и вечерние жакеты с разными силуэтами и аксессуарами.

![Классические костюмы — обзор всех 32 скинов](AURA%20Collection/packs/formal-suits/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/formal-suits/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/bunny/portrait.png" width="112" height="112" alt="Светло-серый костюм">](AURA%20Collection/packs/formal-suits/skins/rare/bunny/skin.svg)<br>Светло-серый костюм<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/bunny/portrait.png" width="112" height="112" alt="Пудровая тройка">](AURA%20Collection/packs/formal-suits/skins/epic/bunny/skin.svg)<br>Пудровая тройка<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Полосатый деловой">](AURA%20Collection/packs/formal-suits/skins/mythic/bunny/skin.svg)<br>Полосатый деловой<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Белый фрак">](AURA%20Collection/packs/formal-suits/skins/legendary/bunny/skin.svg)<br>Белый фрак<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/dragon/portrait.png" width="112" height="112" alt="Оливковый пиджак">](AURA%20Collection/packs/formal-suits/skins/rare/dragon/skin.svg)<br>Оливковый пиджак<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/dragon/portrait.png" width="112" height="112" alt="Графитовая тройка">](AURA%20Collection/packs/formal-suits/skins/epic/dragon/skin.svg)<br>Графитовая тройка<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Бордовый двубортный">](AURA%20Collection/packs/formal-suits/skins/mythic/dragon/skin.svg)<br>Бордовый двубортный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Кремовый dinner jacket">](AURA%20Collection/packs/formal-suits/skins/legendary/dragon/skin.svg)<br>Кремовый dinner jacket<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/fox/portrait.png" width="112" height="112" alt="Песочный костюм">](AURA%20Collection/packs/formal-suits/skins/rare/fox/skin.svg)<br>Песочный костюм<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/fox/portrait.png" width="112" height="112" alt="Костюм в клетку">](AURA%20Collection/packs/formal-suits/skins/epic/fox/skin.svg)<br>Костюм в клетку<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/fox/portrait.png" width="112" height="112" alt="Синий двубортный">](AURA%20Collection/packs/formal-suits/skins/mythic/fox/skin.svg)<br>Синий двубортный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/fox/portrait.png" width="112" height="112" alt="Бордовый смокинг">](AURA%20Collection/packs/formal-suits/skins/legendary/fox/skin.svg)<br>Бордовый смокинг<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/hamster/portrait.png" width="112" height="112" alt="Голубой костюм">](AURA%20Collection/packs/formal-suits/skins/rare/hamster/skin.svg)<br>Голубой костюм<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/hamster/portrait.png" width="112" height="112" alt="Горчичный жилет">](AURA%20Collection/packs/formal-suits/skins/epic/hamster/skin.svg)<br>Горчичный жилет<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Деловая тройка">](AURA%20Collection/packs/formal-suits/skins/mythic/hamster/skin.svg)<br>Деловая тройка<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Чёрный смокинг">](AURA%20Collection/packs/formal-suits/skins/legendary/hamster/skin.svg)<br>Чёрный смокинг<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/hippo/portrait.png" width="112" height="112" alt="Серый двубортный">](AURA%20Collection/packs/formal-suits/skins/rare/hippo/skin.svg)<br>Серый двубортный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/hippo/portrait.png" width="112" height="112" alt="Коричневая тройка">](AURA%20Collection/packs/formal-suits/skins/epic/hippo/skin.svg)<br>Коричневая тройка<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Чернильный костюм">](AURA%20Collection/packs/formal-suits/skins/mythic/hippo/skin.svg)<br>Чернильный костюм<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Парадный жакет">](AURA%20Collection/packs/formal-suits/skins/legendary/hippo/skin.svg)<br>Парадный жакет<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/kitten/portrait.png" width="112" height="112" alt="Графитовый костюм">](AURA%20Collection/packs/formal-suits/skins/rare/kitten/skin.svg)<br>Графитовый костюм<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/kitten/portrait.png" width="112" height="112" alt="Шалфейный жакет">](AURA%20Collection/packs/formal-suits/skins/epic/kitten/skin.svg)<br>Шалфейный жакет<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Сливовый брючный">](AURA%20Collection/packs/formal-suits/skins/mythic/kitten/skin.svg)<br>Сливовый брючный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Атласный смокинг">](AURA%20Collection/packs/formal-suits/skins/legendary/kitten/skin.svg)<br>Атласный смокинг<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/piglet/portrait.png" width="112" height="112" alt="Бежевый офисный">](AURA%20Collection/packs/formal-suits/skins/rare/piglet/skin.svg)<br>Бежевый офисный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/piglet/portrait.png" width="112" height="112" alt="Шоколадная тройка">](AURA%20Collection/packs/formal-suits/skins/epic/piglet/skin.svg)<br>Шоколадная тройка<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Тёмно-синий в полоску">](AURA%20Collection/packs/formal-suits/skins/mythic/piglet/skin.svg)<br>Тёмно-синий в полоску<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Смокинг с шалевым воротом">](AURA%20Collection/packs/formal-suits/skins/legendary/piglet/skin.svg)<br>Смокинг с шалевым воротом<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/formal-suits/skins/rare/puppy/portrait.png" width="112" height="112" alt="Твидовый пиджак">](AURA%20Collection/packs/formal-suits/skins/rare/puppy/skin.svg)<br>Твидовый пиджак<br>Папка: <code>AURA Collection/packs/formal-suits/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/epic/puppy/portrait.png" width="112" height="112" alt="Костюм с жилетом">](AURA%20Collection/packs/formal-suits/skins/epic/puppy/skin.svg)<br>Костюм с жилетом<br>Папка: <code>AURA Collection/packs/formal-suits/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Тёмный двубортный">](AURA%20Collection/packs/formal-suits/skins/mythic/puppy/skin.svg)<br>Тёмный двубортный<br>Папка: <code>AURA Collection/packs/formal-suits/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/formal-suits/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Светлый вечерний">](AURA%20Collection/packs/formal-suits/skins/legendary/puppy/skin.svg)<br>Светлый вечерний<br>Папка: <code>AURA Collection/packs/formal-suits/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-hackers"></a>

## 17. Хакеры

**Agugis · 32 скина · 8 животных × 4 редкости.**

Хакерские роли: радиосети, архитектура систем, красная команда, ретрокод, серверы, приватность и цифровая криминалистика.

![Хакеры — обзор всех 32 скинов](AURA%20Collection/packs/hackers/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/hackers/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/hackers/skins/rare/bunny/portrait.png" width="112" height="112" alt="Радиосеть">](AURA%20Collection/packs/hackers/skins/rare/bunny/skin.svg)<br>Радиосеть<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/bunny/portrait.png" width="112" height="112" alt="Радиосеть">](AURA%20Collection/packs/hackers/skins/epic/bunny/skin.svg)<br>Радиосеть<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Радиосеть">](AURA%20Collection/packs/hackers/skins/mythic/bunny/skin.svg)<br>Радиосеть<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Радиосеть">](AURA%20Collection/packs/hackers/skins/legendary/bunny/skin.svg)<br>Радиосеть<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/hackers/skins/rare/dragon/portrait.png" width="112" height="112" alt="Системный архитектор">](AURA%20Collection/packs/hackers/skins/rare/dragon/skin.svg)<br>Системный архитектор<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/dragon/portrait.png" width="112" height="112" alt="Системный архитектор">](AURA%20Collection/packs/hackers/skins/epic/dragon/skin.svg)<br>Системный архитектор<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Системный архитектор">](AURA%20Collection/packs/hackers/skins/mythic/dragon/skin.svg)<br>Системный архитектор<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Системный архитектор">](AURA%20Collection/packs/hackers/skins/legendary/dragon/skin.svg)<br>Системный архитектор<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/hackers/skins/rare/fox/portrait.png" width="112" height="112" alt="Красная команда">](AURA%20Collection/packs/hackers/skins/rare/fox/skin.svg)<br>Красная команда<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/fox/portrait.png" width="112" height="112" alt="Красная команда">](AURA%20Collection/packs/hackers/skins/epic/fox/skin.svg)<br>Красная команда<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/fox/portrait.png" width="112" height="112" alt="Красная команда">](AURA%20Collection/packs/hackers/skins/mythic/fox/skin.svg)<br>Красная команда<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/fox/portrait.png" width="112" height="112" alt="Красная команда">](AURA%20Collection/packs/hackers/skins/legendary/fox/skin.svg)<br>Красная команда<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/hackers/skins/rare/hamster/portrait.png" width="112" height="112" alt="Ретрокодер">](AURA%20Collection/packs/hackers/skins/rare/hamster/skin.svg)<br>Ретрокодер<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/hamster/portrait.png" width="112" height="112" alt="Ретрокодер">](AURA%20Collection/packs/hackers/skins/epic/hamster/skin.svg)<br>Ретрокодер<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Ретрокодер">](AURA%20Collection/packs/hackers/skins/mythic/hamster/skin.svg)<br>Ретрокодер<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Ретрокодер">](AURA%20Collection/packs/hackers/skins/legendary/hamster/skin.svg)<br>Ретрокодер<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/hackers/skins/rare/hippo/portrait.png" width="112" height="112" alt="Серверный администратор">](AURA%20Collection/packs/hackers/skins/rare/hippo/skin.svg)<br>Серверный администратор<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/hippo/portrait.png" width="112" height="112" alt="Серверный администратор">](AURA%20Collection/packs/hackers/skins/epic/hippo/skin.svg)<br>Серверный администратор<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Серверный администратор">](AURA%20Collection/packs/hackers/skins/mythic/hippo/skin.svg)<br>Серверный администратор<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Серверный администратор">](AURA%20Collection/packs/hackers/skins/legendary/hippo/skin.svg)<br>Серверный администратор<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/hackers/skins/rare/kitten/portrait.png" width="112" height="112" alt="Приватность">](AURA%20Collection/packs/hackers/skins/rare/kitten/skin.svg)<br>Приватность<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/kitten/portrait.png" width="112" height="112" alt="Приватность">](AURA%20Collection/packs/hackers/skins/epic/kitten/skin.svg)<br>Приватность<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Приватность">](AURA%20Collection/packs/hackers/skins/mythic/kitten/skin.svg)<br>Приватность<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Приватность">](AURA%20Collection/packs/hackers/skins/legendary/kitten/skin.svg)<br>Приватность<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/hackers/skins/rare/piglet/portrait.png" width="112" height="112" alt="Социальный инженер">](AURA%20Collection/packs/hackers/skins/rare/piglet/skin.svg)<br>Социальный инженер<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/piglet/portrait.png" width="112" height="112" alt="Социальный инженер">](AURA%20Collection/packs/hackers/skins/epic/piglet/skin.svg)<br>Социальный инженер<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Социальный инженер">](AURA%20Collection/packs/hackers/skins/mythic/piglet/skin.svg)<br>Социальный инженер<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Социальный инженер">](AURA%20Collection/packs/hackers/skins/legendary/piglet/skin.svg)<br>Социальный инженер<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/hackers/skins/rare/puppy/portrait.png" width="112" height="112" alt="Цифровой криминалист">](AURA%20Collection/packs/hackers/skins/rare/puppy/skin.svg)<br>Цифровой криминалист<br>Папка: <code>AURA Collection/packs/hackers/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/epic/puppy/portrait.png" width="112" height="112" alt="Цифровой криминалист">](AURA%20Collection/packs/hackers/skins/epic/puppy/skin.svg)<br>Цифровой криминалист<br>Папка: <code>AURA Collection/packs/hackers/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Цифровой криминалист">](AURA%20Collection/packs/hackers/skins/mythic/puppy/skin.svg)<br>Цифровой криминалист<br>Папка: <code>AURA Collection/packs/hackers/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/hackers/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Цифровой криминалист">](AURA%20Collection/packs/hackers/skins/legendary/puppy/skin.svg)<br>Цифровой криминалист<br>Папка: <code>AURA Collection/packs/hackers/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-ninja"></a>

## 18. Ниндзя

**Agugis · 32 скина · 8 животных × 4 редкости.**

Ниндзя разных специализаций: лазутчики, воздушные разведчики, клинки, дым, стражи, акробаты и следопыты.

![Ниндзя — обзор всех 32 скинов](AURA%20Collection/packs/ninja/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/ninja/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/ninja/skins/rare/bunny/portrait.png" width="112" height="112" alt="Лазутчик крыш">](AURA%20Collection/packs/ninja/skins/rare/bunny/skin.svg)<br>Лазутчик крыш<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/bunny/portrait.png" width="112" height="112" alt="Лазутчик крыш">](AURA%20Collection/packs/ninja/skins/epic/bunny/skin.svg)<br>Лазутчик крыш<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Лазутчик крыш">](AURA%20Collection/packs/ninja/skins/mythic/bunny/skin.svg)<br>Лазутчик крыш<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Лазутчик крыш">](AURA%20Collection/packs/ninja/skins/legendary/bunny/skin.svg)<br>Лазутчик крыш<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/ninja/skins/rare/dragon/portrait.png" width="112" height="112" alt="Воздушный разведчик">](AURA%20Collection/packs/ninja/skins/rare/dragon/skin.svg)<br>Воздушный разведчик<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/dragon/portrait.png" width="112" height="112" alt="Воздушный разведчик">](AURA%20Collection/packs/ninja/skins/epic/dragon/skin.svg)<br>Воздушный разведчик<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Воздушный разведчик">](AURA%20Collection/packs/ninja/skins/mythic/dragon/skin.svg)<br>Воздушный разведчик<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Воздушный разведчик">](AURA%20Collection/packs/ninja/skins/legendary/dragon/skin.svg)<br>Воздушный разведчик<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/ninja/skins/rare/fox/portrait.png" width="112" height="112" alt="Мастер клинков">](AURA%20Collection/packs/ninja/skins/rare/fox/skin.svg)<br>Мастер клинков<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/fox/portrait.png" width="112" height="112" alt="Мастер клинков">](AURA%20Collection/packs/ninja/skins/epic/fox/skin.svg)<br>Мастер клинков<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/fox/portrait.png" width="112" height="112" alt="Мастер клинков">](AURA%20Collection/packs/ninja/skins/mythic/fox/skin.svg)<br>Мастер клинков<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/fox/portrait.png" width="112" height="112" alt="Мастер клинков">](AURA%20Collection/packs/ninja/skins/legendary/fox/skin.svg)<br>Мастер клинков<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/ninja/skins/rare/hamster/portrait.png" width="112" height="112" alt="Дымовой тактик">](AURA%20Collection/packs/ninja/skins/rare/hamster/skin.svg)<br>Дымовой тактик<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/hamster/portrait.png" width="112" height="112" alt="Дымовой тактик">](AURA%20Collection/packs/ninja/skins/epic/hamster/skin.svg)<br>Дымовой тактик<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Дымовой тактик">](AURA%20Collection/packs/ninja/skins/mythic/hamster/skin.svg)<br>Дымовой тактик<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Дымовой тактик">](AURA%20Collection/packs/ninja/skins/legendary/hamster/skin.svg)<br>Дымовой тактик<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/ninja/skins/rare/hippo/portrait.png" width="112" height="112" alt="Страж проходов">](AURA%20Collection/packs/ninja/skins/rare/hippo/skin.svg)<br>Страж проходов<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/hippo/portrait.png" width="112" height="112" alt="Страж проходов">](AURA%20Collection/packs/ninja/skins/epic/hippo/skin.svg)<br>Страж проходов<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Страж проходов">](AURA%20Collection/packs/ninja/skins/mythic/hippo/skin.svg)<br>Страж проходов<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Страж проходов">](AURA%20Collection/packs/ninja/skins/legendary/hippo/skin.svg)<br>Страж проходов<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/ninja/skins/rare/kitten/portrait.png" width="112" height="112" alt="Теневой акробат">](AURA%20Collection/packs/ninja/skins/rare/kitten/skin.svg)<br>Теневой акробат<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/kitten/portrait.png" width="112" height="112" alt="Теневой акробат">](AURA%20Collection/packs/ninja/skins/epic/kitten/skin.svg)<br>Теневой акробат<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Теневой акробат">](AURA%20Collection/packs/ninja/skins/mythic/kitten/skin.svg)<br>Теневой акробат<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Теневой акробат">](AURA%20Collection/packs/ninja/skins/legendary/kitten/skin.svg)<br>Теневой акробат<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/ninja/skins/rare/piglet/portrait.png" width="112" height="112" alt="Мастер маскировки">](AURA%20Collection/packs/ninja/skins/rare/piglet/skin.svg)<br>Мастер маскировки<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/piglet/portrait.png" width="112" height="112" alt="Мастер маскировки">](AURA%20Collection/packs/ninja/skins/epic/piglet/skin.svg)<br>Мастер маскировки<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Мастер маскировки">](AURA%20Collection/packs/ninja/skins/mythic/piglet/skin.svg)<br>Мастер маскировки<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Мастер маскировки">](AURA%20Collection/packs/ninja/skins/legendary/piglet/skin.svg)<br>Мастер маскировки<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/ninja/skins/rare/puppy/portrait.png" width="112" height="112" alt="Следопыт клана">](AURA%20Collection/packs/ninja/skins/rare/puppy/skin.svg)<br>Следопыт клана<br>Папка: <code>AURA Collection/packs/ninja/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/epic/puppy/portrait.png" width="112" height="112" alt="Следопыт клана">](AURA%20Collection/packs/ninja/skins/epic/puppy/skin.svg)<br>Следопыт клана<br>Папка: <code>AURA Collection/packs/ninja/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Следопыт клана">](AURA%20Collection/packs/ninja/skins/mythic/puppy/skin.svg)<br>Следопыт клана<br>Папка: <code>AURA Collection/packs/ninja/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/ninja/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Следопыт клана">](AURA%20Collection/packs/ninja/skins/legendary/puppy/skin.svg)<br>Следопыт клана<br>Папка: <code>AURA Collection/packs/ninja/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-electric"></a>

## 19. Электрические питомцы

**Agugis · 32 скина · 8 животных × 4 редкости.**

Электрические питомцы с молниями, плазмой, катушками, статическим зарядом и генераторами.

![Электрические питомцы — обзор всех 32 скинов](AURA%20Collection/packs/electric/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/electric/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/electric/skins/rare/bunny/portrait.png" width="112" height="112" alt="Громовые уши">](AURA%20Collection/packs/electric/skins/rare/bunny/skin.svg)<br>Громовые уши<br>Папка: <code>AURA Collection/packs/electric/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/bunny/portrait.png" width="112" height="112" alt="Громовые уши">](AURA%20Collection/packs/electric/skins/epic/bunny/skin.svg)<br>Громовые уши<br>Папка: <code>AURA Collection/packs/electric/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Громовые уши">](AURA%20Collection/packs/electric/skins/mythic/bunny/skin.svg)<br>Громовые уши<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Громовые уши">](AURA%20Collection/packs/electric/skins/legendary/bunny/skin.svg)<br>Громовые уши<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/electric/skins/rare/dragon/portrait.png" width="112" height="112" alt="Дракон высокого напряжения">](AURA%20Collection/packs/electric/skins/rare/dragon/skin.svg)<br>Дракон высокого напряжения<br>Папка: <code>AURA Collection/packs/electric/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/dragon/portrait.png" width="112" height="112" alt="Дракон высокого напряжения">](AURA%20Collection/packs/electric/skins/epic/dragon/skin.svg)<br>Дракон высокого напряжения<br>Папка: <code>AURA Collection/packs/electric/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Дракон высокого напряжения">](AURA%20Collection/packs/electric/skins/mythic/dragon/skin.svg)<br>Дракон высокого напряжения<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Дракон высокого напряжения">](AURA%20Collection/packs/electric/skins/legendary/dragon/skin.svg)<br>Дракон высокого напряжения<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/electric/skins/rare/fox/portrait.png" width="112" height="112" alt="Плазменный разветвитель">](AURA%20Collection/packs/electric/skins/rare/fox/skin.svg)<br>Плазменный разветвитель<br>Папка: <code>AURA Collection/packs/electric/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/fox/portrait.png" width="112" height="112" alt="Плазменный разветвитель">](AURA%20Collection/packs/electric/skins/epic/fox/skin.svg)<br>Плазменный разветвитель<br>Папка: <code>AURA Collection/packs/electric/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/fox/portrait.png" width="112" height="112" alt="Плазменный разветвитель">](AURA%20Collection/packs/electric/skins/mythic/fox/skin.svg)<br>Плазменный разветвитель<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/fox/portrait.png" width="112" height="112" alt="Плазменный разветвитель">](AURA%20Collection/packs/electric/skins/legendary/fox/skin.svg)<br>Плазменный разветвитель<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/electric/skins/rare/hamster/portrait.png" width="112" height="112" alt="Статический шар">](AURA%20Collection/packs/electric/skins/rare/hamster/skin.svg)<br>Статический шар<br>Папка: <code>AURA Collection/packs/electric/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/hamster/portrait.png" width="112" height="112" alt="Статический шар">](AURA%20Collection/packs/electric/skins/epic/hamster/skin.svg)<br>Статический шар<br>Папка: <code>AURA Collection/packs/electric/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Статический шар">](AURA%20Collection/packs/electric/skins/mythic/hamster/skin.svg)<br>Статический шар<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Статический шар">](AURA%20Collection/packs/electric/skins/legendary/hamster/skin.svg)<br>Статический шар<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/electric/skins/rare/hippo/portrait.png" width="112" height="112" alt="Грозовой генератор">](AURA%20Collection/packs/electric/skins/rare/hippo/skin.svg)<br>Грозовой генератор<br>Папка: <code>AURA Collection/packs/electric/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/hippo/portrait.png" width="112" height="112" alt="Грозовой генератор">](AURA%20Collection/packs/electric/skins/epic/hippo/skin.svg)<br>Грозовой генератор<br>Папка: <code>AURA Collection/packs/electric/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Грозовой генератор">](AURA%20Collection/packs/electric/skins/mythic/hippo/skin.svg)<br>Грозовой генератор<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Грозовой генератор">](AURA%20Collection/packs/electric/skins/legendary/hippo/skin.svg)<br>Грозовой генератор<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/electric/skins/rare/kitten/portrait.png" width="112" height="112" alt="Кошка искрового разряда">](AURA%20Collection/packs/electric/skins/rare/kitten/skin.svg)<br>Кошка искрового разряда<br>Папка: <code>AURA Collection/packs/electric/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/kitten/portrait.png" width="112" height="112" alt="Кошка искрового разряда">](AURA%20Collection/packs/electric/skins/epic/kitten/skin.svg)<br>Кошка искрового разряда<br>Папка: <code>AURA Collection/packs/electric/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Кошка искрового разряда">](AURA%20Collection/packs/electric/skins/mythic/kitten/skin.svg)<br>Кошка искрового разряда<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Кошка искрового разряда">](AURA%20Collection/packs/electric/skins/legendary/kitten/skin.svg)<br>Кошка искрового разряда<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/electric/skins/rare/piglet/portrait.png" width="112" height="112" alt="Вольтовый проводник">](AURA%20Collection/packs/electric/skins/rare/piglet/skin.svg)<br>Вольтовый проводник<br>Папка: <code>AURA Collection/packs/electric/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/piglet/portrait.png" width="112" height="112" alt="Вольтовый проводник">](AURA%20Collection/packs/electric/skins/epic/piglet/skin.svg)<br>Вольтовый проводник<br>Папка: <code>AURA Collection/packs/electric/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Вольтовый проводник">](AURA%20Collection/packs/electric/skins/mythic/piglet/skin.svg)<br>Вольтовый проводник<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Вольтовый проводник">](AURA%20Collection/packs/electric/skins/legendary/piglet/skin.svg)<br>Вольтовый проводник<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/electric/skins/rare/puppy/portrait.png" width="112" height="112" alt="Гончая молний">](AURA%20Collection/packs/electric/skins/rare/puppy/skin.svg)<br>Гончая молний<br>Папка: <code>AURA Collection/packs/electric/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/epic/puppy/portrait.png" width="112" height="112" alt="Гончая молний">](AURA%20Collection/packs/electric/skins/epic/puppy/skin.svg)<br>Гончая молний<br>Папка: <code>AURA Collection/packs/electric/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Гончая молний">](AURA%20Collection/packs/electric/skins/mythic/puppy/skin.svg)<br>Гончая молний<br>Папка: <code>AURA Collection/packs/electric/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/electric/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Гончая молний">](AURA%20Collection/packs/electric/skins/legendary/puppy/skin.svg)<br>Гончая молний<br>Папка: <code>AURA Collection/packs/electric/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

<a id="pack-mechanical"></a>

## 20. Механические питомцы

**Design by Lease · 32 скина · 8 животных × 4 редкости.**

Механические питомцы с собственными корпусами, шарнирами, пружинами, часами, приводами и паровыми узлами.

![Механические питомцы — обзор всех 32 скинов](AURA%20Collection/packs/mechanical/preview.png)

[Описания всех персонажей и файлы пака](AURA%20Collection/packs/mechanical/README.md)


| Персонаж | Редкий | Эпический | Мифический | Легендарный |
|---|---|---|---|---|
| Зайчонок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/bunny/portrait.png" width="112" height="112" alt="Пружинные уши">](AURA%20Collection/packs/mechanical/skins/rare/bunny/skin.svg)<br>Пружинные уши<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/bunny/portrait.png" width="112" height="112" alt="Пружинный курьер">](AURA%20Collection/packs/mechanical/skins/epic/bunny/skin.svg)<br>Пружинный курьер<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/bunny/portrait.png" width="112" height="112" alt="Хронометр дозора">](AURA%20Collection/packs/mechanical/skins/mythic/bunny/skin.svg)<br>Хронометр дозора<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/bunny/portrait.png" width="112" height="112" alt="Архитектор сигналов">](AURA%20Collection/packs/mechanical/skins/legendary/bunny/skin.svg)<br>Архитектор сигналов<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/bunny/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Дракончик | [<img src="AURA%20Collection/packs/mechanical/skins/rare/dragon/portrait.png" width="112" height="112" alt="Угольный мотор">](AURA%20Collection/packs/mechanical/skins/rare/dragon/skin.svg)<br>Угольный мотор<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/dragon/portrait.png" width="112" height="112" alt="Турбинный мастер">](AURA%20Collection/packs/mechanical/skins/epic/dragon/skin.svg)<br>Турбинный мастер<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/dragon/portrait.png" width="112" height="112" alt="Гироскоп огня">](AURA%20Collection/packs/mechanical/skins/mythic/dragon/skin.svg)<br>Гироскоп огня<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/dragon/portrait.png" width="112" height="112" alt="Дракон вечного хода">](AURA%20Collection/packs/mechanical/skins/legendary/dragon/skin.svg)<br>Дракон вечного хода<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/dragon/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Лисёнок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/fox/portrait.png" width="112" height="112" alt="Латунный след">](AURA%20Collection/packs/mechanical/skins/rare/fox/skin.svg)<br>Латунный след<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/fox/portrait.png" width="112" height="112" alt="Механик троп">](AURA%20Collection/packs/mechanical/skins/epic/fox/skin.svg)<br>Механик троп<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/fox/portrait.png" width="112" height="112" alt="Часовой лис">](AURA%20Collection/packs/mechanical/skins/mythic/fox/skin.svg)<br>Часовой лис<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/fox/portrait.png" width="112" height="112" alt="Янтарный автомат">](AURA%20Collection/packs/mechanical/skins/legendary/fox/skin.svg)<br>Янтарный автомат<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/fox/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Хомячок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/hamster/portrait.png" width="112" height="112" alt="Пружинный шар">](AURA%20Collection/packs/mechanical/skins/rare/hamster/skin.svg)<br>Пружинный шар<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/hamster/portrait.png" width="112" height="112" alt="Мастер шестерён">](AURA%20Collection/packs/mechanical/skins/epic/hamster/skin.svg)<br>Мастер шестерён<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/hamster/portrait.png" width="112" height="112" alt="Хранитель маховика">](AURA%20Collection/packs/mechanical/skins/mythic/hamster/skin.svg)<br>Хранитель маховика<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/hamster/portrait.png" width="112" height="112" alt="Сердце мастерской">](AURA%20Collection/packs/mechanical/skins/legendary/hamster/skin.svg)<br>Сердце мастерской<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/hamster/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Бегемотик | [<img src="AURA%20Collection/packs/mechanical/skins/rare/hippo/portrait.png" width="112" height="112" alt="Железный шаг">](AURA%20Collection/packs/mechanical/skins/rare/hippo/skin.svg)<br>Железный шаг<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/hippo/portrait.png" width="112" height="112" alt="Сборщик платформ">](AURA%20Collection/packs/mechanical/skins/epic/hippo/skin.svg)<br>Сборщик платформ<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/hippo/portrait.png" width="112" height="112" alt="Стальной бастион">](AURA%20Collection/packs/mechanical/skins/mythic/hippo/skin.svg)<br>Стальной бастион<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/hippo/portrait.png" width="112" height="112" alt="Титан мастерской">](AURA%20Collection/packs/mechanical/skins/legendary/hippo/skin.svg)<br>Титан мастерской<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/hippo/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Котёнок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/kitten/portrait.png" width="112" height="112" alt="Искра схемы">](AURA%20Collection/packs/mechanical/skins/rare/kitten/skin.svg)<br>Искра схемы<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/kitten/portrait.png" width="112" height="112" alt="Ночная механика">](AURA%20Collection/packs/mechanical/skins/epic/kitten/skin.svg)<br>Ночная механика<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/kitten/portrait.png" width="112" height="112" alt="Пружинная тень">](AURA%20Collection/packs/mechanical/skins/mythic/kitten/skin.svg)<br>Пружинная тень<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/kitten/portrait.png" width="112" height="112" alt="Кошка точных механизмов">](AURA%20Collection/packs/mechanical/skins/legendary/kitten/skin.svg)<br>Кошка точных механизмов<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/kitten/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Поросёнок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/piglet/portrait.png" width="112" height="112" alt="Паровой носик">](AURA%20Collection/packs/mechanical/skins/rare/piglet/skin.svg)<br>Паровой носик<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/piglet/portrait.png" width="112" height="112" alt="Медный садовник">](AURA%20Collection/packs/mechanical/skins/epic/piglet/skin.svg)<br>Медный садовник<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/piglet/portrait.png" width="112" height="112" alt="Гидравлический мастер">](AURA%20Collection/packs/mechanical/skins/mythic/piglet/skin.svg)<br>Гидравлический мастер<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/piglet/portrait.png" width="112" height="112" alt="Сердце парового сада">](AURA%20Collection/packs/mechanical/skins/legendary/piglet/skin.svg)<br>Сердце парового сада<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/piglet/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |
| Щенок | [<img src="AURA%20Collection/packs/mechanical/skins/rare/puppy/portrait.png" width="112" height="112" alt="Малый ремонтник">](AURA%20Collection/packs/mechanical/skins/rare/puppy/skin.svg)<br>Малый ремонтник<br>Папка: <code>AURA Collection/packs/mechanical/skins/rare/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/epic/puppy/portrait.png" width="112" height="112" alt="Мастер сервиса">](AURA%20Collection/packs/mechanical/skins/epic/puppy/skin.svg)<br>Мастер сервиса<br>Папка: <code>AURA Collection/packs/mechanical/skins/epic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/mythic/puppy/portrait.png" width="112" height="112" alt="Страж механизмов">](AURA%20Collection/packs/mechanical/skins/mythic/puppy/skin.svg)<br>Страж механизмов<br>Папка: <code>AURA Collection/packs/mechanical/skins/mythic/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> | [<img src="AURA%20Collection/packs/mechanical/skins/legendary/puppy/portrait.png" width="112" height="112" alt="Командир ремонтного цеха">](AURA%20Collection/packs/mechanical/skins/legendary/puppy/skin.svg)<br>Командир ремонтного цеха<br>Папка: <code>AURA Collection/packs/mechanical/skins/legendary/puppy/</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code> |


[↑ К оглавлению](#pack-index)

---
