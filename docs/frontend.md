# Фронтенд: структура и правила

Фронтенд построен по [Feature-Sliced Design](https://feature-sliced.design). Код разложен по слоям,
и каждый слой может импортировать **только слои ниже себя**:

```
app       → инициализация: провайдеры, роутер, глобальные стили
pages     → страницы и каркасы (GuildLayout, ChannelPage)
widgets   → крупные самостоятельные блоки (ChatPanel, VoiceHud, LiveTiles, ServerRail, TopBar)
features  → действия пользователя (отправить сообщение, реакция, войти в турнир, настройки)
entities  → бизнес-сущности (user, guild, channel, message, voice, tournament, stream)
shared    → общий фундамент без бизнес-логики (UI-кит, Liquid Glass, API-клиент, утилиты)
```

Внутри слайса: `api/` (запросы), `model/` (состояние, хуки), `ui/` (компоненты), `lib/` (утилиты),
и `index.ts` — **публичный API слайса**. Снаружи импортируем только из `index.ts`:

```ts
import { MessageItem } from '@/entities/message'      // да
import { MessageItem } from '@/entities/message/ui/MessageItem' // нет
```

## Стек

| Задача | Инструмент |
|---|---|
| UI | React 19 + React Compiler (мемоизация автоматически) |
| Сборка | Vite 8 |
| Типы | TypeScript 7, strict |
| Серверные данные | TanStack Query (кэш, оптимистичные обновления) |
| Маршруты | TanStack Router (типобезопасные пути и параметры) |
| Клиентское состояние | Zustand |
| Анимации | Motion |
| Стили | CSS-переменные из design-tokens + стили рядом с виджетом; Tailwind v4 для утилит |
| Линтер и форматтер | Biome |
| Тесты | Vitest |

## Как добавить…

**Новую плитку справа** (например, «Последний матч»):
1. `widgets/live-tiles/ui/MatchTile.tsx` — компонент на `GlassPanel`.
2. Добавить его в массив `tiles` в `LiveTiles.tsx`.

**Новое действие** (например, «Ответить на сообщение»):
1. `features/reply-to-message/` с `model/` и `ui/`, экспорт в `index.ts`.
2. Передать кнопку в слот `actions` у `MessageItem` (в `ChatPanel`). Сущность сообщения не меняется.

**Новую страницу** (например, турнирная сетка):
1. `pages/tournament/ui/TournamentPage.tsx`.
2. Маршрут в `app/router/router.tsx`, например `/g/$guildId/tournaments/$id` внутри `guildRoute` —
   каркас (колонка серверов, HUD) сохранится, поменяется только центральная часть.

**Новое real-time событие:**
1. Добавить вариант в union `RealtimeEvent` (`packages/contracts/src/events.ts`).
2. Подписаться через `realtime.subscribe('тип', handler)` в нужной фиче.

**Новую тему или фон:**
- Тема — блок `[data-theme='имя']` в `packages/design-tokens/tokens.css`.
- Фон — новая сцена (массив полос и фигур) по образцу `widgets/background-scene/model/scene.ts`;
  можно хранить отдельную сцену для каждого сервера.

## Liquid Glass

`shared/ui/GlassPanel` — основа всех панелей. Варианты:
- `clear` — прозрачное стекло с преломлением (навигация, плитки, HUD);
- `dense` — плотная подложка для текста (чат).

Преломление считает хук `shared/lib/liquid-glass/useLiquidGlass` (работает в Chromium-браузерах),
в остальных браузерах остаётся матовое стекло из CSS. Учитываются настройки «уменьшить прозрачность»
(ручная и системная).

## Моки и настоящий API

Каждый запрос в `entities/*/api` проверяет `env.mocks('<сервис>')`. Переключаемся на настоящий API
по одному сервису, в `apps/web/.env.local`:

```bash
VITE_REAL_API=auth,core      # эти сервисы настоящие, остальные на моках
VITE_USE_MOCKS=false         # или: всё настоящее
```

Запросы идут на относительные `/api` и `/socket`. В dev Vite проксирует их на gateway `http://localhost:8080`
(`vite.config.ts`), поэтому CORS не нужен.

## Сессия и вход

- `entities/session`: стор сессии (`useSession`), API входа (`authApi`), `bootstrapSession()` — восстанавливает
  сессию при старте по refresh-cookie. Access-токен хранится только в памяти.
- `shared/api/http` подставляет токен и при 401 один раз обновляет его. Сессию он не знает: её регистрирует
  `configureAuth()`.
- Маршруты: `_auth` (`/login`, `/register`, только для гостей) и `_app` (всё остальное, нужен вход).
- На моках подходят любые данные. Пароль `wrong-password` показывает ошибку входа, почта `taken@aura.gg` —
  «почта занята».
- **2FA (код на почту):** регистрация и вход с нового устройства возвращают `CodeChallenge` — карточка входа
  показывает шаг ввода кода (`features/auth/ui/CodeStep`, поле `shared/ui/OtpInput`). На моках код всегда `123456`;
  «Запомнить устройство» ставит флаг `aura-mock-trusted-device`, чтобы снова увидеть шаг кода — удалите его.
- **Steam и Google:** кнопки ведут на `/api/auth/oauth/:provider`, auth возвращает на `/auth/callback`
  (`pages/auth-callback`), там сессия берётся по refresh-cookie. На моках — сразу на страницу возврата.
- **Письма:** шаблоны в `packages/email-templates`, посмотреть — `/kit`, раздел «Письма».

## Движение и UI-кит

- Длительности и кривые: CSS-токены `--dur-*`, `--ease-*`. Те же значения для Motion — `shared/lib/motion`
  (`dur`, `ease`, `spring`, `fadeUp`, `stagger`, `shake`). Свои значения в компонентах не придумываем.
- «Уменьшить движение» включено глобально: `<MotionConfig reducedMotion="user">` в `app/App.tsx`.
- `shared/ui`: `Button` (`loading`, `chamfer`), `Field` (ошибка с тряской, показ пароля), `Segmented`,
  `toast()` и `Toaster`, `Emblem` (полная эмблема с анимацией сборки), `Wordmark`, `GlassPanel`, `Icon`, `Logo`.

