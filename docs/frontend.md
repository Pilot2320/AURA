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

**Новый раздел настроек** (профиль — `?settings=…`, клан — `?clan=…`):
1. Компонент раздела в фиче: `features/<фича>/ui/<Раздел>Settings.tsx`, собран из `SettingsGroup` и `SettingsRow`
   (`shared/ui/Settings.tsx`). Переключатель — `Switch`, выбор из вариантов — `Segmented`, список — `Select`.
2. Ключ раздела — в `userSettingsSections` или `guildSettingsSections` (`shared/lib/settings`), пункт меню
   с иконкой — в `UserSettings.tsx` или `GuildSettings.tsx` (`widgets/settings-sheet`).
3. Сервис пункт пока не умеет — `SettingsRow soon="PATCH /…"`, управление выключить. Эндпоинт описать в
   `docs/team/backend.md`, раздел 6.2, тип запроса — в `packages/contracts`.
4. Открыть из кода: `useSettingsNav().openUser('voice')` или `.openGuild('members')`.

Раздел «Приложение» (`?settings=app`) берёт ссылки из `GET /desktop/downloads`.
Каталог отдаёт `.exe` для Windows и `.dmg` для macOS. После публикации поля `android`
раздел и уведомление подхватят `.apk`. Исходники клиента и локальная сборка описаны в
[apps/android](../apps/android/README.md).

Личные настройки, которые сервисам не нужны, хранятся в браузере (zustand `persist`): внешний вид —
`features/appearance-settings`, звук — `features/voice-settings`, уведомления — `features/notification-settings`,
уровень уведомлений и скрытые каналы клана — `entities/guild` (`guildPrefs`), сцена клана до появления API —
`entities/guild` (`localScenes`). Уведомления о сообщениях — `app/providers/NotificationSync.tsx`.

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

## API

Моков нет (убраны 2026-10-07): каждый запрос в `entities/*/api` и `features/*/model` идёт в настоящий сервис.
Запросы — на относительные `/api` и `/socket`. В dev Vite проксирует их прямо в сервисы 4001–4004
(`vite.config.ts`), в проде Caddy отдаёт фронт и API с одного домена, поэтому CORS не нужен.
Эндпоинта ещё нет на бэке (голосовые комнаты, вход в голос) — запрос отвечает 404/501, интерфейс показывает
«пусто» или «скоро», а не ошибку сервера.

## Сессия и вход

- `entities/session`: стор сессии (`useSession`), API входа (`authApi`), `bootstrapSession()` — восстанавливает
  сессию при старте по refresh-cookie. Access-токен хранится только в памяти.
- `shared/api/http` подставляет токен и при 401 один раз обновляет его. Сессию он не знает: её регистрирует
  `configureAuth()`.
- Маршруты: `_auth` (`/login`, `/register`, только для гостей) и `_app` (всё остальное, нужен вход).
- **Код на почту:** регистрация (всегда) и вход (если включён «Код при входе» в меню профиля) отвечают
  `{challengeId, purpose}` — `authApi` превращает это в `CodeChallenge`, карточка входа показывает шаг ввода кода
  (`features/auth/ui/CodeStep`, поле `shared/ui/OtpInput`).
- **Steam и Google:** готово на фронте (кнопки, `/auth/callback`), но выключено флагом `OAUTH_ENABLED`
  в `entities/session/api/authApi.ts` — включить, когда в auth появится `GET /auth/oauth/:provider`.
- **Письма:** шаблоны в `packages/email-templates`, посмотреть — `/kit`, раздел «Письма».

## Движение и UI-кит

- Длительности и кривые: CSS-токены `--dur-*`, `--ease-*`. Те же значения для Motion — `shared/lib/motion`
  (`dur`, `ease`, `spring`, `fadeUp`, `stagger`, `shake`). Свои значения в компонентах не придумываем.
- «Уменьшить движение» включено глобально: `<MotionConfig reducedMotion="user">` в `app/App.tsx`.
- `shared/ui`: `Button` (`loading`, `chamfer`), `Field` (ошибка с тряской, показ пароля), `Segmented`,
  `toast()` и `Toaster`, `Emblem` (полная эмблема с анимацией сборки), `Wordmark`, `GlassPanel`, `Icon`, `Logo`.

