# AURA

Мессенджер для игроков: кланы, каналы, голосовые лобби, стримы и турниры.

В этом README объединены документация основного проекта и каталог дизайна для фронтендера. В поставке **25 тем интерфейса, 72 рамки и 72 аватара**. Питомцы удалены по запросу и в каталог не входят.

## Оглавление

- [Документация основного проекта](#project-documentation)
- [Как передать и подключить дизайн](#frontend-handoff)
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

<details>
<summary>Два скриншота: Графитовый штиль — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Графитовый штиль — desktop](AURA%20Themes/previews/themes/graphite-still-desktop.png) | ![Графитовый штиль — mobile](AURA%20Themes/previews/themes/graphite-still-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Полярный фарфор — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Полярный фарфор — desktop](AURA%20Themes/previews/themes/polar-porcelain-desktop.png) | ![Полярный фарфор — mobile](AURA%20Themes/previews/themes/polar-porcelain-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Чайный лист — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Чайный лист — desktop](AURA%20Themes/previews/themes/tea-leaf-desktop.png) | ![Чайный лист — mobile](AURA%20Themes/previews/themes/tea-leaf-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Тёплый песок — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тёплый песок — desktop](AURA%20Themes/previews/themes/warm-sand-desktop.png) | ![Тёплый песок — mobile](AURA%20Themes/previews/themes/warm-sand-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Лавандовый час — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лавандовый час — desktop](AURA%20Themes/previews/themes/lavender-hour-desktop.png) | ![Лавандовый час — mobile](AURA%20Themes/previews/themes/lavender-hour-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Морская соль — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Морская соль — desktop](AURA%20Themes/previews/themes/sea-salt-desktop.png) | ![Морская соль — mobile](AURA%20Themes/previews/themes/sea-salt-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Черничный вечер — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Черничный вечер — desktop](AURA%20Themes/previews/themes/blueberry-evening-desktop.png) | ![Черничный вечер — mobile](AURA%20Themes/previews/themes/blueberry-evening-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Терракотовый свет — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Терракотовый свет — desktop](AURA%20Themes/previews/themes/terracotta-light-desktop.png) | ![Терракотовый свет — mobile](AURA%20Themes/previews/themes/terracotta-light-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Фисташковый крем — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Фисташковый крем — desktop](AURA%20Themes/previews/themes/pistachio-cream-desktop.png) | ![Фисташковый крем — mobile](AURA%20Themes/previews/themes/pistachio-cream-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Вишнёвый бархат — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Вишнёвый бархат — desktop](AURA%20Themes/previews/themes/cherry-velvet-desktop.png) | ![Вишнёвый бархат — mobile](AURA%20Themes/previews/themes/cherry-velvet-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Медный закат — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Медный закат — desktop](AURA%20Themes/previews/themes/copper-sunset-desktop.png) | ![Медный закат — mobile](AURA%20Themes/previews/themes/copper-sunset-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Тропический шёлк — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тропический шёлк — desktop](AURA%20Themes/previews/themes/tropical-silk-desktop.png) | ![Тропический шёлк — mobile](AURA%20Themes/previews/themes/tropical-silk-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Северный опал — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Северный опал — desktop](AURA%20Themes/previews/themes/northern-opal-desktop.png) | ![Северный опал — mobile](AURA%20Themes/previews/themes/northern-opal-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Сливовый нектар — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Сливовый нектар — desktop](AURA%20Themes/previews/themes/plum-nectar-desktop.png) | ![Сливовый нектар — mobile](AURA%20Themes/previews/themes/plum-nectar-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Бензиновый перламутр — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Бензиновый перламутр — desktop](AURA%20Themes/previews/themes/petrol-pearl-desktop.png) | ![Бензиновый перламутр — mobile](AURA%20Themes/previews/themes/petrol-pearl-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Полярное сияние — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Полярное сияние — desktop](AURA%20Themes/previews/themes/polar-aurora-desktop.png) | ![Полярное сияние — mobile](AURA%20Themes/previews/themes/polar-aurora-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Лунная лагуна — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лунная лагуна — desktop](AURA%20Themes/previews/themes/moon-lagoon-desktop.png) | ![Лунная лагуна — mobile](AURA%20Themes/previews/themes/moon-lagoon-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Лес светлячков — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Лес светлячков — desktop](AURA%20Themes/previews/themes/firefly-grove-desktop.png) | ![Лес светлячков — mobile](AURA%20Themes/previews/themes/firefly-grove-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Аметистовый сон — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Аметистовый сон — desktop](AURA%20Themes/previews/themes/amethyst-dream-desktop.png) | ![Аметистовый сон — mobile](AURA%20Themes/previews/themes/amethyst-dream-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Звёздная пыль — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Звёздная пыль — desktop](AURA%20Themes/previews/themes/stardust-desktop.png) | ![Звёздная пыль — mobile](AURA%20Themes/previews/themes/stardust-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Сны Эдо — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Сны Эдо — desktop](AURA%20Themes/previews/themes/edo-desktop.png) | ![Сны Эдо — mobile](AURA%20Themes/previews/themes/edo-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Тушь и пепел — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Тушь и пепел — desktop](AURA%20Themes/previews/themes/ink-dragon-desktop.png) | ![Тушь и пепел — mobile](AURA%20Themes/previews/themes/ink-dragon-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Неоновый Киберпанк — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Неоновый Киберпанк — desktop](AURA%20Themes/previews/themes/neon-cyberpunk-desktop.png) | ![Неоновый Киберпанк — mobile](AURA%20Themes/previews/themes/neon-cyberpunk-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Розовая Нежность — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Розовая Нежность — desktop](AURA%20Themes/previews/themes/pink-tenderness-desktop.png) | ![Розовая Нежность — mobile](AURA%20Themes/previews/themes/pink-tenderness-mobile.png) |

</details>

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

<details>
<summary>Два скриншота: Яблочный Маньяк — desktop и mobile</summary>

| Desktop · 1440 × 1000 | Mobile · 390 × 844 |
|---|---|
| ![Яблочный Маньяк — desktop](AURA%20Themes/previews/themes/apple-maniac-desktop.png) | ![Яблочный Маньяк — mobile](AURA%20Themes/previews/themes/apple-maniac-mobile.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Профессии»</summary>

#### Редкий · Чертёжник

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Профессии: Чертёжник, аватар, тёмный фон](AURA%20Profile/previews/default/rare-avatar-dark.png) | ![Профессии: Чертёжник, аватар, светлый фон](AURA%20Profile/previews/default/rare-avatar-light.png) |
| Рамка | ![Профессии: Чертёжник, рамка, тёмный фон](AURA%20Profile/previews/default/rare-frame-dark.png) | ![Профессии: Чертёжник, рамка, светлый фон](AURA%20Profile/previews/default/rare-frame-light.png) |

#### Эпический · Оптика мастера

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Профессии: Оптика мастера, аватар, тёмный фон](AURA%20Profile/previews/default/epic-avatar-dark.png) | ![Профессии: Оптика мастера, аватар, светлый фон](AURA%20Profile/previews/default/epic-avatar-light.png) |
| Рамка | ![Профессии: Оптика мастера, рамка, тёмный фон](AURA%20Profile/previews/default/epic-frame-dark.png) | ![Профессии: Оптика мастера, рамка, светлый фон](AURA%20Profile/previews/default/epic-frame-light.png) |

#### Мифический · Конструктор времени

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Профессии: Конструктор времени, аватар, тёмный фон](AURA%20Profile/previews/default/mythic-avatar-dark.png) | ![Профессии: Конструктор времени, аватар, светлый фон](AURA%20Profile/previews/default/mythic-avatar-light.png) |
| Рамка | ![Профессии: Конструктор времени, рамка, тёмный фон](AURA%20Profile/previews/default/mythic-frame-dark.png) | ![Профессии: Конструктор времени, рамка, светлый фон](AURA%20Profile/previews/default/mythic-frame-light.png) |

#### Легендарный · Город создателей

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Профессии: Город создателей, аватар, тёмный фон](AURA%20Profile/previews/default/legendary-avatar-dark.png) | ![Профессии: Город создателей, аватар, светлый фон](AURA%20Profile/previews/default/legendary-avatar-light.png) |
| Рамка | ![Профессии: Город создателей, рамка, тёмный фон](AURA%20Profile/previews/default/legendary-frame-dark.png) | ![Профессии: Город создателей, рамка, светлый фон](AURA%20Profile/previews/default/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Космос и сияние»</summary>

#### Редкий · Лунная обсерватория

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космос и сияние: Лунная обсерватория, аватар, тёмный фон](AURA%20Profile/previews/aurora/rare-avatar-dark.png) | ![Космос и сияние: Лунная обсерватория, аватар, светлый фон](AURA%20Profile/previews/aurora/rare-avatar-light.png) |
| Рамка | ![Космос и сияние: Лунная обсерватория, рамка, тёмный фон](AURA%20Profile/previews/aurora/rare-frame-dark.png) | ![Космос и сияние: Лунная обсерватория, рамка, светлый фон](AURA%20Profile/previews/aurora/rare-frame-light.png) |

#### Эпический · Полярная лента

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космос и сияние: Полярная лента, аватар, тёмный фон](AURA%20Profile/previews/aurora/epic-avatar-dark.png) | ![Космос и сияние: Полярная лента, аватар, светлый фон](AURA%20Profile/previews/aurora/epic-avatar-light.png) |
| Рамка | ![Космос и сияние: Полярная лента, рамка, тёмный фон](AURA%20Profile/previews/aurora/epic-frame-dark.png) | ![Космос и сияние: Полярная лента, рамка, светлый фон](AURA%20Profile/previews/aurora/epic-frame-light.png) |

#### Мифический · Солнечный парус

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космос и сияние: Солнечный парус, аватар, тёмный фон](AURA%20Profile/previews/aurora/mythic-avatar-dark.png) | ![Космос и сияние: Солнечный парус, аватар, светлый фон](AURA%20Profile/previews/aurora/mythic-avatar-light.png) |
| Рамка | ![Космос и сияние: Солнечный парус, рамка, тёмный фон](AURA%20Profile/previews/aurora/mythic-frame-dark.png) | ![Космос и сияние: Солнечный парус, рамка, светлый фон](AURA%20Profile/previews/aurora/mythic-frame-light.png) |

#### Легендарный · Гравитационная линза

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космос и сияние: Гравитационная линза, аватар, тёмный фон](AURA%20Profile/previews/aurora/legendary-avatar-dark.png) | ![Космос и сияние: Гравитационная линза, аватар, светлый фон](AURA%20Profile/previews/aurora/legendary-avatar-light.png) |
| Рамка | ![Космос и сияние: Гравитационная линза, рамка, тёмный фон](AURA%20Profile/previews/aurora/legendary-frame-dark.png) | ![Космос и сияние: Гравитационная линза, рамка, светлый фон](AURA%20Profile/previews/aurora/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Неоновый город»</summary>

#### Редкий · Ночной автомат

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Неоновый город: Ночной автомат, аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/rare-avatar-dark.png) | ![Неоновый город: Ночной автомат, аватар, светлый фон](AURA%20Profile/previews/cyberpunk/rare-avatar-light.png) |
| Рамка | ![Неоновый город: Ночной автомат, рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/rare-frame-dark.png) | ![Неоновый город: Ночной автомат, рамка, светлый фон](AURA%20Profile/previews/cyberpunk/rare-frame-light.png) |

#### Эпический · Маглев

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Неоновый город: Маглев, аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/epic-avatar-dark.png) | ![Неоновый город: Маглев, аватар, светлый фон](AURA%20Profile/previews/cyberpunk/epic-avatar-light.png) |
| Рамка | ![Неоновый город: Маглев, рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/epic-frame-dark.png) | ![Неоновый город: Маглев, рамка, светлый фон](AURA%20Profile/previews/cyberpunk/epic-frame-light.png) |

#### Мифический · Кассетный горизонт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Неоновый город: Кассетный горизонт, аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/mythic-avatar-dark.png) | ![Неоновый город: Кассетный горизонт, аватар, светлый фон](AURA%20Profile/previews/cyberpunk/mythic-avatar-light.png) |
| Рамка | ![Неоновый город: Кассетный горизонт, рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/mythic-frame-dark.png) | ![Неоновый город: Кассетный горизонт, рамка, светлый фон](AURA%20Profile/previews/cyberpunk/mythic-frame-light.png) |

#### Легендарный · Вертикальный мегаполис

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Неоновый город: Вертикальный мегаполис, аватар, тёмный фон](AURA%20Profile/previews/cyberpunk/legendary-avatar-dark.png) | ![Неоновый город: Вертикальный мегаполис, аватар, светлый фон](AURA%20Profile/previews/cyberpunk/legendary-avatar-light.png) |
| Рамка | ![Неоновый город: Вертикальный мегаполис, рамка, тёмный фон](AURA%20Profile/previews/cyberpunk/legendary-frame-dark.png) | ![Неоновый город: Вертикальный мегаполис, рамка, светлый фон](AURA%20Profile/previews/cyberpunk/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Сокровища океана»</summary>

#### Редкий · Приливный маяк

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Сокровища океана: Приливный маяк, аватар, тёмный фон](AURA%20Profile/previews/ocean/rare-avatar-dark.png) | ![Сокровища океана: Приливный маяк, аватар, светлый фон](AURA%20Profile/previews/ocean/rare-avatar-light.png) |
| Рамка | ![Сокровища океана: Приливный маяк, рамка, тёмный фон](AURA%20Profile/previews/ocean/rare-frame-dark.png) | ![Сокровища океана: Приливный маяк, рамка, светлый фон](AURA%20Profile/previews/ocean/rare-frame-light.png) |

#### Эпический · Батисфера

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Сокровища океана: Батисфера, аватар, тёмный фон](AURA%20Profile/previews/ocean/epic-avatar-dark.png) | ![Сокровища океана: Батисфера, аватар, светлый фон](AURA%20Profile/previews/ocean/epic-avatar-light.png) |
| Рамка | ![Сокровища океана: Батисфера, рамка, тёмный фон](AURA%20Profile/previews/ocean/epic-frame-dark.png) | ![Сокровища океана: Батисфера, рамка, светлый фон](AURA%20Profile/previews/ocean/epic-frame-light.png) |

#### Мифический · Затонувшая арка

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Сокровища океана: Затонувшая арка, аватар, тёмный фон](AURA%20Profile/previews/ocean/mythic-avatar-dark.png) | ![Сокровища океана: Затонувшая арка, аватар, светлый фон](AURA%20Profile/previews/ocean/mythic-avatar-light.png) |
| Рамка | ![Сокровища океана: Затонувшая арка, рамка, тёмный фон](AURA%20Profile/previews/ocean/mythic-frame-dark.png) | ![Сокровища океана: Затонувшая арка, рамка, светлый фон](AURA%20Profile/previews/ocean/mythic-frame-light.png) |

#### Легендарный · Механизм бездны

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Сокровища океана: Механизм бездны, аватар, тёмный фон](AURA%20Profile/previews/ocean/legendary-avatar-dark.png) | ![Сокровища океана: Механизм бездны, аватар, светлый фон](AURA%20Profile/previews/ocean/legendary-avatar-light.png) |
| Рамка | ![Сокровища океана: Механизм бездны, рамка, тёмный фон](AURA%20Profile/previews/ocean/legendary-frame-dark.png) | ![Сокровища океана: Механизм бездны, рамка, светлый фон](AURA%20Profile/previews/ocean/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Зачарованный лес»</summary>

#### Редкий · Гербарий

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Зачарованный лес: Гербарий, аватар, тёмный фон](AURA%20Profile/previews/forest/rare-avatar-dark.png) | ![Зачарованный лес: Гербарий, аватар, светлый фон](AURA%20Profile/previews/forest/rare-avatar-light.png) |
| Рамка | ![Зачарованный лес: Гербарий, рамка, тёмный фон](AURA%20Profile/previews/forest/rare-frame-dark.png) | ![Зачарованный лес: Гербарий, рамка, светлый фон](AURA%20Profile/previews/forest/rare-frame-light.png) |

#### Эпический · Грибная станция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Зачарованный лес: Грибная станция, аватар, тёмный фон](AURA%20Profile/previews/forest/epic-avatar-dark.png) | ![Зачарованный лес: Грибная станция, аватар, светлый фон](AURA%20Profile/previews/forest/epic-avatar-light.png) |
| Рамка | ![Зачарованный лес: Грибная станция, рамка, тёмный фон](AURA%20Profile/previews/forest/epic-frame-dark.png) | ![Зачарованный лес: Грибная станция, рамка, светлый фон](AURA%20Profile/previews/forest/epic-frame-light.png) |

#### Мифический · Лесной витраж

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Зачарованный лес: Лесной витраж, аватар, тёмный фон](AURA%20Profile/previews/forest/mythic-avatar-dark.png) | ![Зачарованный лес: Лесной витраж, аватар, светлый фон](AURA%20Profile/previews/forest/mythic-avatar-light.png) |
| Рамка | ![Зачарованный лес: Лесной витраж, рамка, тёмный фон](AURA%20Profile/previews/forest/mythic-frame-dark.png) | ![Зачарованный лес: Лесной витраж, рамка, светлый фон](AURA%20Profile/previews/forest/mythic-frame-light.png) |

#### Легендарный · Сердце секвойи

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Зачарованный лес: Сердце секвойи, аватар, тёмный фон](AURA%20Profile/previews/forest/legendary-avatar-dark.png) | ![Зачарованный лес: Сердце секвойи, аватар, светлый фон](AURA%20Profile/previews/forest/legendary-avatar-light.png) |
| Рамка | ![Зачарованный лес: Сердце секвойи, рамка, тёмный фон](AURA%20Profile/previews/forest/legendary-frame-dark.png) | ![Зачарованный лес: Сердце секвойи, рамка, светлый фон](AURA%20Profile/previews/forest/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Строгие костюмы»</summary>

#### Редкий · Чёрный галстук

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Строгие костюмы: Чёрный галстук, аватар, тёмный фон](AURA%20Profile/previews/formal-suits/rare-avatar-dark.png) | ![Строгие костюмы: Чёрный галстук, аватар, светлый фон](AURA%20Profile/previews/formal-suits/rare-avatar-light.png) |
| Рамка | ![Строгие костюмы: Чёрный галстук, рамка, тёмный фон](AURA%20Profile/previews/formal-suits/rare-frame-dark.png) | ![Строгие костюмы: Чёрный галстук, рамка, светлый фон](AURA%20Profile/previews/formal-suits/rare-frame-light.png) |

#### Эпический · Полночный смокинг

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Строгие костюмы: Полночный смокинг, аватар, тёмный фон](AURA%20Profile/previews/formal-suits/epic-avatar-dark.png) | ![Строгие костюмы: Полночный смокинг, аватар, светлый фон](AURA%20Profile/previews/formal-suits/epic-avatar-light.png) |
| Рамка | ![Строгие костюмы: Полночный смокинг, рамка, тёмный фон](AURA%20Profile/previews/formal-suits/epic-frame-dark.png) | ![Строгие костюмы: Полночный смокинг, рамка, светлый фон](AURA%20Profile/previews/formal-suits/epic-frame-light.png) |

#### Мифический · Часы ателье

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Строгие костюмы: Часы ателье, аватар, тёмный фон](AURA%20Profile/previews/formal-suits/mythic-avatar-dark.png) | ![Строгие костюмы: Часы ателье, аватар, светлый фон](AURA%20Profile/previews/formal-suits/mythic-avatar-light.png) |
| Рамка | ![Строгие костюмы: Часы ателье, рамка, тёмный фон](AURA%20Profile/previews/formal-suits/mythic-frame-dark.png) | ![Строгие костюмы: Часы ателье, рамка, светлый фон](AURA%20Profile/previews/formal-suits/mythic-frame-light.png) |

#### Легендарный · Архитектура лацканов

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Строгие костюмы: Архитектура лацканов, аватар, тёмный фон](AURA%20Profile/previews/formal-suits/legendary-avatar-dark.png) | ![Строгие костюмы: Архитектура лацканов, аватар, светлый фон](AURA%20Profile/previews/formal-suits/legendary-avatar-light.png) |
| Рамка | ![Строгие костюмы: Архитектура лацканов, рамка, тёмный фон](AURA%20Profile/previews/formal-suits/legendary-frame-dark.png) | ![Строгие костюмы: Архитектура лацканов, рамка, светлый фон](AURA%20Profile/previews/formal-suits/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Ниндзя»</summary>

#### Редкий · Складной кунай

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Ниндзя: Складной кунай, аватар, тёмный фон](AURA%20Profile/previews/ninja/rare-avatar-dark.png) | ![Ниндзя: Складной кунай, аватар, светлый фон](AURA%20Profile/previews/ninja/rare-avatar-light.png) |
| Рамка | ![Ниндзя: Складной кунай, рамка, тёмный фон](AURA%20Profile/previews/ninja/rare-frame-dark.png) | ![Ниндзя: Складной кунай, рамка, светлый фон](AURA%20Profile/previews/ninja/rare-frame-light.png) |

#### Эпический · Дождь над крышами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Ниндзя: Дождь над крышами, аватар, тёмный фон](AURA%20Profile/previews/ninja/epic-avatar-dark.png) | ![Ниндзя: Дождь над крышами, аватар, светлый фон](AURA%20Profile/previews/ninja/epic-avatar-light.png) |
| Рамка | ![Ниндзя: Дождь над крышами, рамка, тёмный фон](AURA%20Profile/previews/ninja/epic-frame-dark.png) | ![Ниндзя: Дождь над крышами, рамка, светлый фон](AURA%20Profile/previews/ninja/epic-frame-light.png) |

#### Мифический · Лента разведчика

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Ниндзя: Лента разведчика, аватар, тёмный фон](AURA%20Profile/previews/ninja/mythic-avatar-dark.png) | ![Ниндзя: Лента разведчика, аватар, светлый фон](AURA%20Profile/previews/ninja/mythic-avatar-light.png) |
| Рамка | ![Ниндзя: Лента разведчика, рамка, тёмный фон](AURA%20Profile/previews/ninja/mythic-frame-dark.png) | ![Ниндзя: Лента разведчика, рамка, светлый фон](AURA%20Profile/previews/ninja/mythic-frame-light.png) |

#### Легендарный · Сад тихих клинков

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Ниндзя: Сад тихих клинков, аватар, тёмный фон](AURA%20Profile/previews/ninja/legendary-avatar-dark.png) | ![Ниндзя: Сад тихих клинков, аватар, светлый фон](AURA%20Profile/previews/ninja/legendary-avatar-light.png) |
| Рамка | ![Ниндзя: Сад тихих клинков, рамка, тёмный фон](AURA%20Profile/previews/ninja/legendary-frame-dark.png) | ![Ниндзя: Сад тихих клинков, рамка, светлый фон](AURA%20Profile/previews/ninja/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Хакеры»</summary>

#### Редкий · Терминал 01

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Хакеры: Терминал 01, аватар, тёмный фон](AURA%20Profile/previews/hackers/rare-avatar-dark.png) | ![Хакеры: Терминал 01, аватар, светлый фон](AURA%20Profile/previews/hackers/rare-avatar-light.png) |
| Рамка | ![Хакеры: Терминал 01, рамка, тёмный фон](AURA%20Profile/previews/hackers/rare-frame-dark.png) | ![Хакеры: Терминал 01, рамка, светлый фон](AURA%20Profile/previews/hackers/rare-frame-light.png) |

#### Эпический · Пакетный маршрут

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Хакеры: Пакетный маршрут, аватар, тёмный фон](AURA%20Profile/previews/hackers/epic-avatar-dark.png) | ![Хакеры: Пакетный маршрут, аватар, светлый фон](AURA%20Profile/previews/hackers/epic-avatar-light.png) |
| Рамка | ![Хакеры: Пакетный маршрут, рамка, тёмный фон](AURA%20Profile/previews/hackers/epic-frame-dark.png) | ![Хакеры: Пакетный маршрут, рамка, светлый фон](AURA%20Profile/previews/hackers/epic-frame-light.png) |

#### Мифический · Ключ шифрования

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Хакеры: Ключ шифрования, аватар, тёмный фон](AURA%20Profile/previews/hackers/mythic-avatar-dark.png) | ![Хакеры: Ключ шифрования, аватар, светлый фон](AURA%20Profile/previews/hackers/mythic-avatar-light.png) |
| Рамка | ![Хакеры: Ключ шифрования, рамка, тёмный фон](AURA%20Profile/previews/hackers/mythic-frame-dark.png) | ![Хакеры: Ключ шифрования, рамка, светлый фон](AURA%20Profile/previews/hackers/mythic-frame-light.png) |

#### Легендарный · Собор данных

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Хакеры: Собор данных, аватар, тёмный фон](AURA%20Profile/previews/hackers/legendary-avatar-dark.png) | ![Хакеры: Собор данных, аватар, светлый фон](AURA%20Profile/previews/hackers/legendary-avatar-light.png) |
| Рамка | ![Хакеры: Собор данных, рамка, тёмный фон](AURA%20Profile/previews/hackers/legendary-frame-dark.png) | ![Хакеры: Собор данных, рамка, светлый фон](AURA%20Profile/previews/hackers/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Электрические»</summary>

#### Редкий · Небесный пробой

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Электрические: Небесный пробой, аватар, тёмный фон](AURA%20Profile/previews/electric/rare-avatar-dark.png) | ![Электрические: Небесный пробой, аватар, светлый фон](AURA%20Profile/previews/electric/rare-avatar-light.png) |
| Рамка | ![Электрические: Импульс катушки, рамка, тёмный фон](AURA%20Profile/previews/electric/rare-frame-dark.png) | ![Электрические: Импульс катушки, рамка, светлый фон](AURA%20Profile/previews/electric/rare-frame-light.png) |

#### Эпический · Встречный разряд

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Электрические: Встречный разряд, аватар, тёмный фон](AURA%20Profile/previews/electric/epic-avatar-dark.png) | ![Электрические: Встречный разряд, аватар, светлый фон](AURA%20Profile/previews/electric/epic-avatar-light.png) |
| Рамка | ![Электрические: Дуговой мост, рамка, тёмный фон](AURA%20Profile/previews/electric/epic-frame-dark.png) | ![Электрические: Дуговой мост, рамка, светлый фон](AURA%20Profile/previews/electric/epic-frame-light.png) |

#### Мифический · Плазменное ядро

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Электрические: Плазменное ядро, аватар, тёмный фон](AURA%20Profile/previews/electric/mythic-avatar-dark.png) | ![Электрические: Плазменное ядро, аватар, светлый фон](AURA%20Profile/previews/electric/mythic-avatar-light.png) |
| Рамка | ![Электрические: Резонатор Теслы, рамка, тёмный фон](AURA%20Profile/previews/electric/mythic-frame-dark.png) | ![Электрические: Резонатор Теслы, рамка, светлый фон](AURA%20Profile/previews/electric/mythic-frame-light.png) |

#### Легендарный · Грозовой фронт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Электрические: Грозовой фронт, аватар, тёмный фон](AURA%20Profile/previews/electric/legendary-avatar-dark.png) | ![Электрические: Грозовой фронт, аватар, светлый фон](AURA%20Profile/previews/electric/legendary-avatar-light.png) |
| Рамка | ![Электрические: Разрядная камера, рамка, тёмный фон](AURA%20Profile/previews/electric/legendary-frame-dark.png) | ![Электрические: Разрядная камера, рамка, светлый фон](AURA%20Profile/previews/electric/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Гонки»</summary>

#### Редкий · Пит-лейн

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Гонки: Пит-лейн, аватар, тёмный фон](AURA%20Profile/previews/racing/rare-avatar-dark.png) | ![Гонки: Пит-лейн, аватар, светлый фон](AURA%20Profile/previews/racing/rare-avatar-light.png) |
| Рамка | ![Гонки: Пит-лейн, рамка, тёмный фон](AURA%20Profile/previews/racing/rare-frame-dark.png) | ![Гонки: Пит-лейн, рамка, светлый фон](AURA%20Profile/previews/racing/rare-frame-light.png) |

#### Эпический · Апекс

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Гонки: Апекс, аватар, тёмный фон](AURA%20Profile/previews/racing/epic-avatar-dark.png) | ![Гонки: Апекс, аватар, светлый фон](AURA%20Profile/previews/racing/epic-avatar-light.png) |
| Рамка | ![Гонки: Апекс, рамка, тёмный фон](AURA%20Profile/previews/racing/epic-frame-dark.png) | ![Гонки: Апекс, рамка, светлый фон](AURA%20Profile/previews/racing/epic-frame-light.png) |

#### Мифический · Турбина

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Гонки: Турбина, аватар, тёмный фон](AURA%20Profile/previews/racing/mythic-avatar-dark.png) | ![Гонки: Турбина, аватар, светлый фон](AURA%20Profile/previews/racing/mythic-avatar-light.png) |
| Рамка | ![Гонки: Турбина, рамка, тёмный фон](AURA%20Profile/previews/racing/mythic-frame-dark.png) | ![Гонки: Турбина, рамка, светлый фон](AURA%20Profile/previews/racing/mythic-frame-light.png) |

#### Легендарный · Кольцо Ле-Ман

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Гонки: Кольцо Ле-Ман, аватар, тёмный фон](AURA%20Profile/previews/racing/legendary-avatar-dark.png) | ![Гонки: Кольцо Ле-Ман, аватар, светлый фон](AURA%20Profile/previews/racing/legendary-avatar-light.png) |
| Рамка | ![Гонки: Кольцо Ле-Ман, рамка, тёмный фон](AURA%20Profile/previews/racing/legendary-frame-dark.png) | ![Гонки: Кольцо Ле-Ман, рамка, светлый фон](AURA%20Profile/previews/racing/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Пузыри»</summary>

#### Редкий · Капля и круги

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Пузыри: Капля и круги, аватар, тёмный фон](AURA%20Profile/previews/bubbles/rare-avatar-dark.png) | ![Пузыри: Капля и круги, аватар, светлый фон](AURA%20Profile/previews/bubbles/rare-avatar-light.png) |
| Рамка | ![Пузыри: Плавающая капля, рамка, тёмный фон](AURA%20Profile/previews/bubbles/rare-frame-dark.png) | ![Пузыри: Плавающая капля, рамка, светлый фон](AURA%20Profile/previews/bubbles/rare-frame-light.png) |

#### Эпический · Мыльная мембрана

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Пузыри: Мыльная мембрана, аватар, тёмный фон](AURA%20Profile/previews/bubbles/epic-avatar-dark.png) | ![Пузыри: Мыльная мембрана, аватар, светлый фон](AURA%20Profile/previews/bubbles/epic-avatar-light.png) |
| Рамка | ![Пузыри: Радужная линза, рамка, тёмный фон](AURA%20Profile/previews/bubbles/epic-frame-dark.png) | ![Пузыри: Радужная линза, рамка, светлый фон](AURA%20Profile/previews/bubbles/epic-frame-light.png) |

#### Мифический · Спираль невесомости

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Пузыри: Спираль невесомости, аватар, тёмный фон](AURA%20Profile/previews/bubbles/mythic-avatar-dark.png) | ![Пузыри: Спираль невесомости, аватар, светлый фон](AURA%20Profile/previews/bubbles/mythic-avatar-light.png) |
| Рамка | ![Пузыри: Пенная спираль, рамка, тёмный фон](AURA%20Profile/previews/bubbles/mythic-frame-dark.png) | ![Пузыри: Пенная спираль, рамка, светлый фон](AURA%20Profile/previews/bubbles/mythic-frame-light.png) |

#### Легендарный · Перламутровая арка

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Пузыри: Перламутровая арка, аватар, тёмный фон](AURA%20Profile/previews/bubbles/legendary-avatar-dark.png) | ![Пузыри: Перламутровая арка, аватар, светлый фон](AURA%20Profile/previews/bubbles/legendary-avatar-light.png) |
| Рамка | ![Пузыри: Невесомый город, рамка, тёмный фон](AURA%20Profile/previews/bubbles/legendary-frame-dark.png) | ![Пузыри: Невесомый город, рамка, светлый фон](AURA%20Profile/previews/bubbles/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Кристаллы»</summary>

#### Редкий · Срез кварца

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Кристаллы: Срез кварца, аватар, тёмный фон](AURA%20Profile/previews/crystals/rare-avatar-dark.png) | ![Кристаллы: Срез кварца, аватар, светлый фон](AURA%20Profile/previews/crystals/rare-avatar-light.png) |
| Рамка | ![Кристаллы: Срез кварца, рамка, тёмный фон](AURA%20Profile/previews/crystals/rare-frame-dark.png) | ![Кристаллы: Срез кварца, рамка, светлый фон](AURA%20Profile/previews/crystals/rare-frame-light.png) |

#### Эпический · Геода

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Кристаллы: Геода, аватар, тёмный фон](AURA%20Profile/previews/crystals/epic-avatar-dark.png) | ![Кристаллы: Геода, аватар, светлый фон](AURA%20Profile/previews/crystals/epic-avatar-light.png) |
| Рамка | ![Кристаллы: Геода, рамка, тёмный фон](AURA%20Profile/previews/crystals/epic-frame-dark.png) | ![Кристаллы: Геода, рамка, светлый фон](AURA%20Profile/previews/crystals/epic-frame-light.png) |

#### Мифический · Призматический веер

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Кристаллы: Призматический веер, аватар, тёмный фон](AURA%20Profile/previews/crystals/mythic-avatar-dark.png) | ![Кристаллы: Призматический веер, аватар, светлый фон](AURA%20Profile/previews/crystals/mythic-avatar-light.png) |
| Рамка | ![Кристаллы: Призматический веер, рамка, тёмный фон](AURA%20Profile/previews/crystals/mythic-frame-dark.png) | ![Кристаллы: Призматический веер, рамка, светлый фон](AURA%20Profile/previews/crystals/mythic-frame-light.png) |

#### Легендарный · Кристаллический собор

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Кристаллы: Кристаллический собор, аватар, тёмный фон](AURA%20Profile/previews/crystals/legendary-avatar-dark.png) | ![Кристаллы: Кристаллический собор, аватар, светлый фон](AURA%20Profile/previews/crystals/legendary-avatar-light.png) |
| Рамка | ![Кристаллы: Кристаллический собор, рамка, тёмный фон](AURA%20Profile/previews/crystals/legendary-frame-dark.png) | ![Кристаллы: Кристаллический собор, рамка, светлый фон](AURA%20Profile/previews/crystals/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Стихии»</summary>

#### Редкий · Невесомая вода

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Стихии: Невесомая вода, аватар, тёмный фон](AURA%20Profile/previews/elements/rare-avatar-dark.png) | ![Стихии: Невесомая вода, аватар, светлый фон](AURA%20Profile/previews/elements/rare-avatar-light.png) |
| Рамка | ![Стихии: Водяной челнок, рамка, тёмный фон](AURA%20Profile/previews/elements/rare-frame-dark.png) | ![Стихии: Водяной челнок, рамка, светлый фон](AURA%20Profile/previews/elements/rare-frame-light.png) |

#### Эпический · Живое пламя

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Стихии: Живое пламя, аватар, тёмный фон](AURA%20Profile/previews/elements/epic-avatar-dark.png) | ![Стихии: Живое пламя, аватар, светлый фон](AURA%20Profile/previews/elements/epic-avatar-light.png) |
| Рамка | ![Стихии: Кузница жара, рамка, тёмный фон](AURA%20Profile/previews/elements/epic-frame-dark.png) | ![Стихии: Кузница жара, рамка, светлый фон](AURA%20Profile/previews/elements/epic-frame-light.png) |

#### Мифический · Плетение ветра

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Стихии: Плетение ветра, аватар, тёмный фон](AURA%20Profile/previews/elements/mythic-avatar-dark.png) | ![Стихии: Плетение ветра, аватар, светлый фон](AURA%20Profile/previews/elements/mythic-avatar-light.png) |
| Рамка | ![Стихии: Архипелаг ветра, рамка, тёмный фон](AURA%20Profile/previews/elements/mythic-frame-dark.png) | ![Стихии: Архипелаг ветра, рамка, светлый фон](AURA%20Profile/previews/elements/mythic-frame-light.png) |

#### Легендарный · Парящий сад

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Стихии: Парящий сад, аватар, тёмный фон](AURA%20Profile/previews/elements/legendary-avatar-dark.png) | ![Стихии: Парящий сад, аватар, светлый фон](AURA%20Profile/previews/elements/legendary-avatar-light.png) |
| Рамка | ![Стихии: Тектонический цветок, рамка, тёмный фон](AURA%20Profile/previews/elements/legendary-frame-dark.png) | ![Стихии: Тектонический цветок, рамка, светлый фон](AURA%20Profile/previews/elements/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Аниме · без звериных мотивов»</summary>

#### Редкий · Сакура на школьной крыше

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аниме · без звериных мотивов: Сакура на школьной крыше, аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/rare-avatar-dark.png) | ![Аниме · без звериных мотивов: Сакура на школьной крыше, аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/rare-avatar-light.png) |
| Рамка | ![Аниме · без звериных мотивов: Крыша после уроков, рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/rare-frame-dark.png) | ![Аниме · без звериных мотивов: Крыша после уроков, рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/rare-frame-light.png) |

#### Эпический · Переезд на закате

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аниме · без звериных мотивов: Переезд на закате, аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/epic-avatar-dark.png) | ![Аниме · без звериных мотивов: Переезд на закате, аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/epic-avatar-light.png) |
| Рамка | ![Аниме · без звериных мотивов: Плеер и сакура, рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/epic-frame-dark.png) | ![Аниме · без звериных мотивов: Плеер и сакура, рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/epic-frame-light.png) |

#### Мифический · Класс под звёздами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аниме · без звериных мотивов: Класс под звёздами, аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/mythic-avatar-dark.png) | ![Аниме · без звериных мотивов: Класс под звёздами, аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/mythic-avatar-light.png) |
| Рамка | ![Аниме · без звериных мотивов: Ночной экспресс, рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/mythic-frame-dark.png) | ![Аниме · без звериных мотивов: Ночной экспресс, рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/mythic-frame-light.png) |

#### Легендарный · Ночь летнего фестиваля

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Аниме · без звериных мотивов: Ночь летнего фестиваля, аватар, тёмный фон](AURA%20Profile/previews/anime_animal_girls/legendary-avatar-dark.png) | ![Аниме · без звериных мотивов: Ночь летнего фестиваля, аватар, светлый фон](AURA%20Profile/previews/anime_animal_girls/legendary-avatar-light.png) |
| Рамка | ![Аниме · без звериных мотивов: Фестиваль фонарей, рамка, тёмный фон](AURA%20Profile/previews/anime_animal_girls/legendary-frame-dark.png) | ![Аниме · без звериных мотивов: Фестиваль фонарей, рамка, светлый фон](AURA%20Profile/previews/anime_animal_girls/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Военная техника»</summary>

#### Редкий · Мобильная радиолокационная станция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Военная техника: Мобильная радиолокационная станция, аватар, тёмный фон](AURA%20Profile/previews/military/rare-avatar-dark.png) | ![Военная техника: Мобильная радиолокационная станция, аватар, светлый фон](AURA%20Profile/previews/military/rare-avatar-light.png) |
| Рамка | ![Военная техника: Полевой радар, рамка, тёмный фон](AURA%20Profile/previews/military/rare-frame-dark.png) | ![Военная техника: Полевой радар, рамка, светлый фон](AURA%20Profile/previews/military/rare-frame-light.png) |

#### Эпический · Колёсный бронетранспортёр

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Военная техника: Колёсный бронетранспортёр, аватар, тёмный фон](AURA%20Profile/previews/military/epic-avatar-dark.png) | ![Военная техника: Колёсный бронетранспортёр, аватар, светлый фон](AURA%20Profile/previews/military/epic-avatar-light.png) |
| Рамка | ![Военная техника: Бронемодуль, рамка, тёмный фон](AURA%20Profile/previews/military/epic-frame-dark.png) | ![Военная техника: Бронемодуль, рамка, светлый фон](AURA%20Profile/previews/military/epic-frame-light.png) |

#### Мифический · Основной боевой танк

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Военная техника: Основной боевой танк, аватар, тёмный фон](AURA%20Profile/previews/military/mythic-avatar-dark.png) | ![Военная техника: Основной боевой танк, аватар, светлый фон](AURA%20Profile/previews/military/mythic-avatar-light.png) |
| Рамка | ![Военная техника: Командный горизонт, рамка, тёмный фон](AURA%20Profile/previews/military/mythic-frame-dark.png) | ![Военная техника: Командный горизонт, рамка, светлый фон](AURA%20Profile/previews/military/mythic-frame-light.png) |

#### Легендарный · Патрульный вертолёт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Военная техника: Патрульный вертолёт, аватар, тёмный фон](AURA%20Profile/previews/military/legendary-avatar-dark.png) | ![Военная техника: Патрульный вертолёт, аватар, светлый фон](AURA%20Profile/previews/military/legendary-avatar-light.png) |
| Рамка | ![Военная техника: Мобильная цитадель, рамка, тёмный фон](AURA%20Profile/previews/military/legendary-frame-dark.png) | ![Военная техника: Мобильная цитадель, рамка, светлый фон](AURA%20Profile/previews/military/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Историческая военная»</summary>

#### Редкий · Полевая радиостанция

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Историческая военная: Полевая радиостанция, аватар, тёмный фон](AURA%20Profile/previews/ww2/rare-avatar-dark.png) | ![Историческая военная: Полевая радиостанция, аватар, светлый фон](AURA%20Profile/previews/ww2/rare-avatar-light.png) |
| Рамка | ![Историческая военная: Полевая радиостанция, рамка, тёмный фон](AURA%20Profile/previews/ww2/rare-frame-dark.png) | ![Историческая военная: Полевая радиостанция, рамка, светлый фон](AURA%20Profile/previews/ww2/rare-frame-light.png) |

#### Эпический · Карта маршрута

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Историческая военная: Карта маршрута, аватар, тёмный фон](AURA%20Profile/previews/ww2/epic-avatar-dark.png) | ![Историческая военная: Карта маршрута, аватар, светлый фон](AURA%20Profile/previews/ww2/epic-avatar-light.png) |
| Рамка | ![Историческая военная: Карта маршрута, рамка, тёмный фон](AURA%20Profile/previews/ww2/epic-frame-dark.png) | ![Историческая военная: Карта маршрута, рамка, светлый фон](AURA%20Profile/previews/ww2/epic-frame-light.png) |

#### Мифический · Аэродром на рассвете

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Историческая военная: Аэродром на рассвете, аватар, тёмный фон](AURA%20Profile/previews/ww2/mythic-avatar-dark.png) | ![Историческая военная: Аэродром на рассвете, аватар, светлый фон](AURA%20Profile/previews/ww2/mythic-avatar-light.png) |
| Рамка | ![Историческая военная: Аэродром на рассвете, рамка, тёмный фон](AURA%20Profile/previews/ww2/mythic-frame-dark.png) | ![Историческая военная: Аэродром на рассвете, рамка, светлый фон](AURA%20Profile/previews/ww2/mythic-frame-light.png) |

#### Легендарный · Мост между двумя берегами

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Историческая военная: Мост между двумя берегами, аватар, тёмный фон](AURA%20Profile/previews/ww2/legendary-avatar-dark.png) | ![Историческая военная: Мост между двумя берегами, аватар, светлый фон](AURA%20Profile/previews/ww2/legendary-avatar-light.png) |
| Рамка | ![Историческая военная: Мост памяти, рамка, тёмный фон](AURA%20Profile/previews/ww2/legendary-frame-dark.png) | ![Историческая военная: Мост памяти, рамка, светлый фон](AURA%20Profile/previews/ww2/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Космические операции»</summary>

#### Редкий · Орбитальный модуль

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космические операции: Орбитальный модуль, аватар, тёмный фон](AURA%20Profile/previews/space_operation/rare-avatar-dark.png) | ![Космические операции: Орбитальный модуль, аватар, светлый фон](AURA%20Profile/previews/space_operation/rare-avatar-light.png) |
| Рамка | ![Космические операции: Орбитальный модуль, рамка, тёмный фон](AURA%20Profile/previews/space_operation/rare-frame-dark.png) | ![Космические операции: Орбитальный модуль, рамка, светлый фон](AURA%20Profile/previews/space_operation/rare-frame-light.png) |

#### Эпический · Стыковочный узел

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космические операции: Стыковочный узел, аватар, тёмный фон](AURA%20Profile/previews/space_operation/epic-avatar-dark.png) | ![Космические операции: Стыковочный узел, аватар, светлый фон](AURA%20Profile/previews/space_operation/epic-avatar-light.png) |
| Рамка | ![Космические операции: Стыковочный узел, рамка, тёмный фон](AURA%20Profile/previews/space_operation/epic-frame-dark.png) | ![Космические операции: Стыковочный узел, рамка, светлый фон](AURA%20Profile/previews/space_operation/epic-frame-light.png) |

#### Мифический · Выход за борт

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космические операции: Выход за борт, аватар, тёмный фон](AURA%20Profile/previews/space_operation/mythic-avatar-dark.png) | ![Космические операции: Выход за борт, аватар, светлый фон](AURA%20Profile/previews/space_operation/mythic-avatar-light.png) |
| Рамка | ![Космические операции: Выход за борт, рамка, тёмный фон](AURA%20Profile/previews/space_operation/mythic-frame-dark.png) | ![Космические операции: Выход за борт, рамка, светлый фон](AURA%20Profile/previews/space_operation/mythic-frame-light.png) |

#### Легендарный · Станция на терминаторе

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Космические операции: Станция на терминаторе, аватар, тёмный фон](AURA%20Profile/previews/space_operation/legendary-avatar-dark.png) | ![Космические операции: Станция на терминаторе, аватар, светлый фон](AURA%20Profile/previews/space_operation/legendary-avatar-light.png) |
| Рамка | ![Космические операции: Станция на терминаторе, рамка, тёмный фон](AURA%20Profile/previews/space_operation/legendary-frame-dark.png) | ![Космические операции: Станция на терминаторе, рамка, светлый фон](AURA%20Profile/previews/space_operation/legendary-frame-light.png) |

</details>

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

<details>
<summary>Превью каждого аватара и каждой рамки серии «Рисованная сказка»</summary>

#### Редкий · Бумажный корабль

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Рисованная сказка: Бумажный корабль, аватар, тёмный фон](AURA%20Profile/previews/storybook/rare-avatar-dark.png) | ![Рисованная сказка: Бумажный корабль, аватар, светлый фон](AURA%20Profile/previews/storybook/rare-avatar-light.png) |
| Рамка | ![Рисованная сказка: Бумажный корабль, рамка, тёмный фон](AURA%20Profile/previews/storybook/rare-frame-dark.png) | ![Рисованная сказка: Бумажный корабль, рамка, светлый фон](AURA%20Profile/previews/storybook/rare-frame-light.png) |

#### Эпический · Пекарня облаков

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Рисованная сказка: Пекарня облаков, аватар, тёмный фон](AURA%20Profile/previews/storybook/epic-avatar-dark.png) | ![Рисованная сказка: Пекарня облаков, аватар, светлый фон](AURA%20Profile/previews/storybook/epic-avatar-light.png) |
| Рамка | ![Рисованная сказка: Пекарня облаков, рамка, тёмный фон](AURA%20Profile/previews/storybook/epic-frame-dark.png) | ![Рисованная сказка: Пекарня облаков, рамка, светлый фон](AURA%20Profile/previews/storybook/epic-frame-light.png) |

#### Мифический · Театр теней

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Рисованная сказка: Театр теней, аватар, тёмный фон](AURA%20Profile/previews/storybook/mythic-avatar-dark.png) | ![Рисованная сказка: Театр теней, аватар, светлый фон](AURA%20Profile/previews/storybook/mythic-avatar-light.png) |
| Рамка | ![Рисованная сказка: Театр теней, рамка, тёмный фон](AURA%20Profile/previews/storybook/mythic-frame-dark.png) | ![Рисованная сказка: Театр теней, рамка, светлый фон](AURA%20Profile/previews/storybook/mythic-frame-light.png) |

#### Легендарный · Город в раскрытой книге

| Предмет | Тёмный фон | Светлый фон |
|---|---|---|
| Аватар | ![Рисованная сказка: Город в раскрытой книге, аватар, тёмный фон](AURA%20Profile/previews/storybook/legendary-avatar-dark.png) | ![Рисованная сказка: Город в раскрытой книге, аватар, светлый фон](AURA%20Profile/previews/storybook/legendary-avatar-light.png) |
| Рамка | ![Рисованная сказка: Город в раскрытой книге, рамка, тёмный фон](AURA%20Profile/previews/storybook/legendary-frame-dark.png) | ![Рисованная сказка: Город в раскрытой книге, рамка, светлый фон](AURA%20Profile/previews/storybook/legendary-frame-light.png) |

</details>

[↑ К сериям рамок и аватаров](#profile-series)
