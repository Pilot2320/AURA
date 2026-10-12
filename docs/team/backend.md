# AURA: инструкция для бэкенда

Рабочая инструкция для бэкендеров и их ИИ-ассистентов. Сошлись на неё из `CLAUDE.md` своего сервиса
(шаблон — в разделе 9). Инфраструктура, gateway, CI и деплой — в [architect-devops.md](architect-devops.md),
сроки — в [../plan.md](../plan.md).

**Главное за минуту.** Фронтенд работает только с настоящими сервисами (моки убраны к релизу 1). Ваша задача —
сервисы, которые отдают **ровно** то, что описано в `packages/contracts/src` (`domain.ts`, `api.ts`, `events.ts`).
Чего нет на бэке — того нет и в интерфейсе. Всё, что ниже, служит этой цели.

| Сервис | Владелец | Отвечает за | База | Локальный порт |
|---|---|---|---|---|
| `auth` | архитектор (бэк 1) | регистрация, вход, JWT, JWKS | `auth` | 4001 |
| `core` | бэк 2 | профили, серверы, участники, роли, каналы, приглашения, турниры | `core` | 4002 |
| `messaging` | бэк 3 | сообщения, реакции, real-time (Phoenix Channels), онлайн, «печатает» | `messaging` | 4003 |
| `media` | архитектор (бэк 1), с недели 4 | файлы (MinIO), токены и вебхуки LiveKit, стримы | нет или `media` | 4004 |

| Когда | Что должно работать **в браузере** |
|---|---|
| 11 окт (M0) | Все сервисы сгенерированы, `GET /api/health/<сервис>` отвечает через gateway, CI зелёный |
| 18 окт (M1) | Регистрация, вход, создание сервера и канала на настоящем API |
| **25 окт (M2)** | **Два браузера переписываются в реальном времени: «печатает», реакции, онлайн. Самая важная точка** |
| 8 ноя (M3) | Голосовое лобби через LiveKit. Обязательная часть закрыта |
| 22 ноя | Заморозка функций, дальше только исправления |

## 1. Окружение и первый запуск

Пошаговая установка (WSL2, Elixir, Docker) — в `services/README.md`, её готовит архитектор. Коротко:
работаем в **Ubuntu под WSL2**, репозиторий клонируем внутрь WSL (`~/code/aura`), версии Erlang и Elixir
берутся из `.tool-versions` командой `mise install`.

```bash
# 1. Инфраструктура (Postgres, NATS, MinIO, LiveKit)
docker compose -f infra/docker-compose.yml up -d

# 2. Сгенерировать свой сервис (один раз), из папки services/
cd services
mix phx.new core --no-html --no-assets --no-mailer --database postgres --binary-id
#   media можно без базы: mix phx.new media --no-html --no-assets --no-mailer --no-ecto
#   Папка уже есть (в ней README-заготовка): на «continue?» — Y, на перезапись README.md — n
```

Сразу после генерации:

1. **Порт.** В `config/dev.exs` порт по умолчанию `4000` → свой (`4001`…`4004`). В Docker все слушают 4000.
2. **База.** В `config/dev.exs` и `config/test.exs` `username/password` → `"aura"/"aura"` (так в compose и в CI).
3. **Health.** В роутере вне всех scope: `get "/health", HealthController, :show` → `json(conn, %{status: "ok"})`.
4. **Зависимости** в `mix.exs` (версии — последние на hex.pm):
   ```elixir
   {:joken, "~> 2.6"}, {:joken_jwks, "~> 1.7"},   # проверка JWT (в auth — только joken)
   {:gnat, "~> 1.18"},                             # NATS и JetStream
   {:credo, "~> 1.7", only: [:dev, :test], runtime: false}
   ```
   У `auth` ещё `{:argon2_elixir, "~> 4.0"}` и `{:hammer, "~> 7.0"}`, у `messaging` — `{:hammer, "~> 7.0"}`,
   у `media` — `{:ex_aws_s3, "~> 2.5"}` и `{:hackney, "~> 1.20"}`.
5. **`CLAUDE.md`** сервиса — шаблон в разделе 9. **`.env.example`**: `PORT`, `DATABASE_URL`, `NATS_HOST`,
   `AUTH_JWKS_URL`, `SECRET_KEY_BASE`.
6. `mix setup && mix phx.server`, проверить `curl localhost:4002/health`, затем через gateway
   (`infra/dev-gateway.sh`): `curl localhost:8080/api/health/core`.

### Правило путей (запомнить)

Gateway снимает только `/api`. **Путь в таблице API ниже = путь в вашем `router.ex`.** Фронт зовёт
`/api/guilds/42/channels` → `core` получает `/guilds/42/channels`. Никаких `scope "/api"` в роутерах сервисов.

## 2. Соглашения для всех сервисов (с готовым кодом)

Код ниже — образцы. Имена модулей даны для `core`, в своём сервисе замените `Core`/`CoreWeb` на свои.
Структура: логика в контекстах `lib/core/...`, контроллеры тонкие (`action_fallback CoreWeb.FallbackController`),
JSON собирается в модулях `*JSON`.

### 2.1. JSON: camelCase и без обёртки `data`

В базе и в Elixir — snake_case. Наружу — camelCase, как в `packages/contracts`. **Генератор Phoenix оборачивает
ответ в `%{data: …}`, а фронт ждёт объект или массив напрямую — обёртку убираем.**

```elixir
defmodule CoreWeb.GuildJSON do
  def index(%{guilds: guilds}), do: Enum.map(guilds, &data/1)
  def show(%{guild: guild}), do: data(guild)

  def data(g) do
    %{id: g.id, name: g.name, short: g.short, kind: g.kind, membersTotal: g.members_total, membersOnline: 0}
  end
end
```

Входящий JSON переводим в snake_case один раз, плагом в pipeline `:api` — дальше changeset'ы работают как обычно:

```elixir
defmodule CoreWeb.Plugs.SnakeCaseParams do
  @moduledoc "Входящие ключи camelCase → snake_case (channelId → channel_id)."
  @behaviour Plug
  def init(opts), do: opts
  def call(conn, _opts), do: %{conn | params: snake(conn.params)}

  defp snake(%_{} = struct), do: struct
  defp snake(map) when is_map(map), do: Map.new(map, fn {k, v} -> {underscore(k), snake(v)} end)
  defp snake(list) when is_list(list), do: Enum.map(list, &snake/1)
  defp snake(other), do: other

  defp underscore(key) when is_binary(key), do: Macro.underscore(key)
  defp underscore(key), do: key
end
```

Даты — ISO 8601 в UTC. Используйте `timestamps(type: :utc_datetime_usec)`: Jason сам отдаст `"2026-10-05T18:30:00.123456Z"`.
`id` — UUID-строки (`--binary-id`).

### 2.2. Ошибки — один формат везде

Тип — `ApiErrorBody` в `packages/contracts/src/api.ts`. Фронт показывает `message` пользователю и ветвится по `code`.

```json
{ "error": { "code": "validation_failed", "message": "Проверьте поля", "fields": { "email": ["Эта почта уже занята"] } } }
```

| HTTP | `code` | Когда |
|---|---|---|
| 401 | `unauthorized` | нет токена или он истёк — фронт сам сделает refresh и повторит запрос |
| 401 | `invalid_credentials` | неверная почта или пароль (только `auth`) |
| 403 | `forbidden` | нет прав |
| 404 | `not_found` | нет такой сущности |
| 409 | `conflict` | уже существует (например, уже участник) |
| 422 | `validation_failed` | ошибки полей, `fields` с ключами в camelCase |
| 429 | `rate_limited` | слишком часто |

```elixir
defmodule CoreWeb.FallbackController do
  use CoreWeb, :controller

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    conn
    |> put_status(422)
    |> json(%{error: %{code: "validation_failed", message: "Проверьте поля", fields: fields(changeset)}})
  end

  def call(conn, {:error, :not_found}), do: error(conn, 404, "not_found", "Не найдено")
  def call(conn, {:error, :forbidden}), do: error(conn, 403, "forbidden", "Недостаточно прав")
  def call(conn, {:error, :conflict}), do: error(conn, 409, "conflict", "Уже существует")

  def error(conn, status, code, message) do
    conn |> put_status(status) |> json(%{error: %{code: code, message: message}})
  end

  defp fields(changeset) do
    changeset
    |> Ecto.Changeset.traverse_errors(fn {msg, opts} ->
      Regex.replace(~r/%{(\w+)}/, msg, fn _, key -> opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string() end)
    end)
    |> Map.new(fn {field, msgs} -> {camel(field), msgs} end)
  end

  defp camel(field) do
    [first | rest] = field |> to_string() |> String.split("_")
    Enum.join([first | Enum.map(rest, &String.capitalize/1)])
  end
end
```

Тексты ошибок валидации пишем по-русски прямо в changeset: `validate_length(:nickname, min: 3, message: "Не короче 3 символов")`.
Ещё поправьте сгенерированный `CoreWeb.ErrorJSON`, чтобы 404 и 500 тоже шли в этом формате:
`def render(template, _), do: %{error: %{code: "error", message: Phoenix.Controller.status_message_from_template(template)}}`.

### 2.3. Авторизация: проверка JWT в каждом сервисе

`auth` подписывает access-токен ключом RS256 и публикует открытые ключи по адресу
`/auth/.well-known/jwks.json`. Остальные сервисы проверяют токен **сами**, без запроса в `auth`.

Claims access-токена: `sub` (userId), `nickname`, `iss: "aura-auth"`, `aud: "aura"`, `exp` (15 минут), `iat`, `nbf`, `jti`;
в заголовке `kid`.

```elixir
defmodule Core.Auth.Jwks do
  use JokenJwks.DefaultStrategyTemplate
  def init_opts(opts), do: Keyword.merge(opts, jwks_url: Application.fetch_env!(:core, :jwks_url))
end

defmodule Core.Auth.Token do
  use Joken.Config
  add_hook(JokenJwks, strategy: Core.Auth.Jwks)
  @impl true
  def token_config, do: default_claims(iss: "aura-auth", aud: "aura")
end

defmodule Core.Auth do
  @doc "Проверяет access-токен → {:ok, %{user_id: ..., nickname: ...}} | {:error, причина}"
  def verify(token) do
    result =
      case Application.get_env(:core, :jwt_test_pem) do
        # в тестах — локальный ключ, без JWKS
        nil -> Core.Auth.Token.verify_and_validate(token)
        pem -> Joken.verify_and_validate(Core.Auth.Token.token_config(), token, Joken.Signer.create("RS256", %{"pem" => pem}))
      end

    with {:ok, %{"sub" => user_id} = claims} <- result do
      {:ok, %{user_id: user_id, nickname: claims["nickname"]}}
    end
  end
end

defmodule CoreWeb.Plugs.RequireAuth do
  import Plug.Conn
  require Logger
  def init(opts), do: opts

  def call(conn, _opts) do
    with ["Bearer " <> token] <- get_req_header(conn, "authorization"),
         {:ok, %{user_id: user_id} = claims} <- Core.Auth.verify(token) do
      Logger.metadata(user_id: user_id)
      conn |> assign(:current_user_id, user_id) |> assign(:claims, claims)
    else
      _ ->
        conn
        |> put_status(401)
        |> Phoenix.Controller.json(%{error: %{code: "unauthorized", message: "Нужно войти заново"}})
        |> halt()
    end
  end
end
```

- В `config/config.exs`: `config :core, jwks_url: System.get_env("AUTH_JWKS_URL", "http://localhost:4001/auth/.well-known/jwks.json")`
  (на staging — через `runtime.exs`).
- В `application.ex` дочерний процесс `{Core.Auth.Jwks, time_interval: 60_000}` — **кроме тестового окружения**.
- В тестах: один раз `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out test/support/keys/jwt_test.pem`
  (ключ только для тестов, его можно коммитить), в `config/test.exs`:
  `config :core, jwt_test_pem: File.read!("test/support/keys/jwt_test.pem")`, и помощник:

```elixir
# test/support/conn_case.ex, внутри using do … end
def authed(conn, user_id, nickname \\ "tester") do
  signer = Joken.Signer.create("RS256", %{"pem" => Application.fetch_env!(:core, :jwt_test_pem)})
  {:ok, token, _} =
    Joken.generate_and_sign(Core.Auth.Token.token_config(), %{"sub" => user_id, "nickname" => nickname}, signer)
  Plug.Conn.put_req_header(conn, "authorization", "Bearer " <> token)
end
```

Пока `auth` не готов (до середины недели 2), токены для ручной проверки даёт `mix auth.dev_token <userId>` у архитектора.

### 2.4. События между сервисами (NATS JetStream)

Поток `AURA` (субъекты `aura.>`) и durable-консьюмеры `core`, `messaging`, `media` создаёт инфраструктура
(контейнер `nats-init`). Сервису остаётся публиковать и читать.

**Формат события** — одинаковый для всех:

```json
{ "eventId": "uuid", "type": "guild.member_joined", "occurredAt": "2026-10-05T18:30:00Z", "data": { "guildId": "…", "userId": "…", "role": "member" } }
```

Субъект = `"aura." <> type`. Ключи в `data` — camelCase, как в API.

```elixir
# application.ex: подключение
{Gnat.ConnectionSupervisor,
 %{name: :gnat, connection_settings: [%{host: System.get_env("NATS_HOST", "localhost"), port: 4222}]}}

defmodule Core.Events do
  require Logger

  @doc "Публикует событие. Вызывать ПОСЛЕ успешной транзакции, не внутри неё."
  def publish(type, data) do
    body = Jason.encode!(%{eventId: Ecto.UUID.generate(), type: type, occurredAt: DateTime.utc_now(), data: data})

    # request, а не pub: JetStream отвечает подтверждением, что событие сохранено
    case Gnat.request(:gnat, "aura." <> type, body, receive_timeout: 2_000) do
      {:ok, _ack} -> :ok
      {:error, reason} ->
        Logger.error("NATS: не удалось опубликовать #{type}: #{inspect(reason)}")
        {:error, reason}
    end
  end
end
```

**Слушатель.** Консьюмер получает все события потока; нужные обрабатываем, остальные подтверждаем и пропускаем.

```elixir
defmodule Messaging.Events.Consumer do
  use Gnat.Jetstream.PullConsumer
  require Logger

  def start_link(_), do: Gnat.Jetstream.PullConsumer.start_link(__MODULE__, nil)

  @impl true
  def init(nil), do: {:ok, nil, connection_name: :gnat, stream_name: "AURA", consumer_name: "messaging"}

  @impl true
  def handle_message(%{body: body}, state) do
    %{"type" => type, "data" => data} = Jason.decode!(body)

    case Messaging.Projections.apply(type, data) do
      :ok -> {:ack, state}
      :skip -> {:ack, state}
      {:error, reason} ->
        Logger.error("Событие #{type} не обработано: #{inspect(reason)}")
        {:nack, state}   # придёт ещё раз, максимум 10 попыток
    end
  end
end
```

**Обработчики обязаны быть идемпотентными:** одно событие может прийти дважды. Проще всего — upsert:

```elixir
def apply("guild.member_joined", %{"guildId" => g, "userId" => u, "role" => r}) do
  Repo.insert_all("guild_members", [%{guild_id: Ecto.UUID.dump!(g), user_id: Ecto.UUID.dump!(u), role: r}],
    on_conflict: {:replace, [:role]}, conflict_target: [:guild_id, :user_id])
  :ok
end

def apply(_type, _data), do: :skip
```

Если операция по природе неидемпотентна (например, счётчик), заведите таблицу `processed_events(event_id primary key)`
и вставляйте `eventId` в той же транзакции.

### 2.5. Пагинация

Курсором: `?before=<id>&limit=50` (limit не больше 100). Ответ — массив в хронологическом порядке (старые → новые).
Запрос: элементы с `inserted_at` меньше, чем у `before`, сортировка по убыванию, `limit`, затем `Enum.reverse/1`.
Индекс `(channel_id, inserted_at)`.

### 2.6. Тесты, стиль, pull request'ы

- У каждого эндпоинта минимум **два теста: успех и отказ** (нет токена → 401, нет прав → 403, кривые данные → 422).
- Перед пушем: `mix format`, `mix credo --strict`, `mix test`, `mix compile --warnings-as-errors` — то же проверяет CI.
- Одна фича — один PR. В описании своими словами: что сделано, почему так, как проверить.
  **Если не можешь объяснить код, который написал ИИ, — PR не готов.**
- Меняется ответ API или событие → правка `packages/contracts` и `docs/contracts.md` в том же PR, фронтенд в ревьюерах.
- В логах `request_id` (gateway проставляет `X-Request-Id`) и `user_id`:
  `config :logger, :default_formatter, metadata: [:request_id, :user_id]`.

**Готово** = CI зелёный, контракт обновлён, работает на staging (с недели 3), есть ревью другого человека.

## 3. API v0: что ждёт фронтенд

Пути — как в роутере сервиса (снаружи с префиксом `/api`). Типы — из `packages/contracts/src`.
Все эндпоинты, кроме `auth` (вход, регистрация, refresh, JWKS) и `/health`, требуют `Authorization: Bearer <access>`.
Когда договоритесь, таблицы переезжают в `docs/contracts.md` — дальше он главный.

### auth (порт 4001)

| Метод и путь | Тело | Ответ |
|---|---|---|
| `POST /auth/register` | `{ email, password, nickname }` | `202 CodeChallenge` (`reason: email_verification`) — аккаунт создан, письмо с кодом ушло, токенов нет |
| `POST /auth/login` | `{ email, password }` | знакомое устройство → `200 { status: "ok", accessToken, user }` + refresh-cookie; новое устройство или почта не подтверждена → `202 CodeChallenge` |
| `POST /auth/verify` | `{ challengeId, code, trustDevice }` | `200 { status: "ok", accessToken, user }` + refresh-cookie (+ cookie устройства, если `trustDevice`). Ошибки ниже |
| `POST /auth/resend` | `{ challengeId }` | `200 { resendAfter }`; раньше времени → `429 too_early` |
| `GET /auth/oauth/:provider` | — (`steam` / `google`, `?redirect=`) | `302` к провайдеру; после возврата — `302` на `/auth/callback?status=ok` (refresh-cookie уже стоит) или `?status=error&code=…` |
| `POST /auth/refresh` | — (cookie) | `200 { accessToken }`, refresh ротируется |
| `POST /auth/logout` | — (cookie) | `204`, refresh отозван, cookie удалена |
| `GET /auth/.well-known/jwks.json` | — | JWKS для других сервисов |

### core (порт 4002)

| Метод и путь | Ответ / заметки |
|---|---|
| `GET /users/me`, `PATCH /users/me` | `User` |
| `GET /guilds` | `Guild[]` — серверы текущего пользователя |
| `POST /guilds` `{ name, short, kind, scene, channels }` | `201 Guild`; создатель — капитан, текстовые каналы из `channels` создаются сразу (первый — «общий»). `scene` — сцена фона: `violet / pink / teal / gold / indigo`, хранится в `Guild.scene` |
| `GET /guilds/:id/members` | `User[]` с `role` в этом сервере |
| `GET /guilds/:id/channels`, `POST /guilds/:id/channels` `{ name, kind, topic? }` | `Channel[]` / `201 Channel` (создаёт капитан) |
| `POST /guilds/:id/invites` | `201 { code, url }` |
| `GET /invites/:code` | `InvitePreview` — клан, кто пригласил, несколько игроков онлайн, каналы, `alreadyMember`. Доступно без токена (гостю `alreadyMember: false`). `404 invite_not_found` — недействительный код |
| `POST /invites/:code/accept` | `200 Guild`; повторное вступление не ошибка — тот же `Guild` |
| `GET /guilds/:id/tournaments/upcoming` | `Tournament \| null` (`joined` — для текущего пользователя) |
| `POST /tournaments/:id/join` | `200 Tournament` |
| `GET /users/me/relationships` | `Relationship[]` — друзья и заявки (`friend`, `incoming`, `outgoing`) |
| `POST /users/me/relationships` `{ nickname }` | `201 Relationship` (`outgoing`); `404 not_found` — нет игрока, `409 already_exists` — уже в списке |
| `PUT /users/me/relationships/:userId` | принять входящую заявку → `200 Relationship` (`friend`) |
| `DELETE /users/me/relationships/:userId` | отклонить, отменить заявку или удалить из друзей → `204` |

### messaging (порт 4003)

| Метод и путь | Ответ / заметки |
|---|---|
| `GET /channels/:id/messages?before=&limit=` | `Message[]`; `reactions[].reactedByMe` — для текущего пользователя |
| `POST /channels/:id/messages` `{ text, attachments? }` | `201 Message`, затем `message:created` в `channel:<id>` |
| `PATCH /messages/:id`, `DELETE /messages/:id` | правит автор; удаляет автор или капитан |
| `POST /messages/:id/reactions` `{ key }`, `DELETE /messages/:id/reactions/:key` | `200 Message` |
| `GET /dms` | `DirectChannel[]` — личные переписки текущего пользователя; сообщения — обычный `/channels/:id/messages` |
| `POST /dms` `{ userId }` | `200 DirectChannel` — открыть переписку (существующую или новую) |

### media (порт 4004, недели 4–5)

| Метод и путь | Ответ / заметки |
|---|---|
| `POST /media/uploads` `{ filename, contentType, sizeBytes }` | `{ fileId, uploadUrl }` — presigned PUT в MinIO |
| `POST /voice/token` `{ channelId }` | `{ token, url }` — токен LiveKit |
| `GET /voice/current` | `VoiceSession \| null` — голосовой канал, в котором сейчас пользователь |
| `GET /guilds/:id/voice` | `VoiceRoom[]` — кто в каких голосовых каналах сервера (видно и тем, кто не в канале) |
| `POST /voice/join` `{ channelId }` | `200 { session: VoiceSession, token, url }` — войти (из прошлого канала выходит сам), токен LiveKit |
| `POST /voice/leave` | `204` — выйти из голосового канала |
| `GET /guilds/:id/streams/featured` | `LiveStream \| null` |
| `POST /voice/webhook` | вебхуки LiveKit, вызывается только самим LiveKit |

### Общее правило для `User.initials` и `User.color`

`User` собирают и `auth` (в ответе на вход), и `core` — правило должно быть одинаковым, покройте его тестом в обоих:

- `initials` — первая буква ника и первая согласная после неё, заглавными (`lizzy` → `LZ`, `maxwell` → `MX`);
  если согласной нет — первые две буквы; ник из одной буквы — она одна.
- `color` — `Enum.at(@palette, :erlang.phash2(user_id, 6))`,
  `@palette ~w(#2E9F8F #E0569A #3A7BDB #7B4DFF #0E7490 #F08A3C)` (цвета из моков фронта).

## 4. Real-time: Phoenix Channels (`messaging`)

- Сокет: `/socket/websocket?token=<accessToken>&vsn=2.0.0` (так подключается `phoenix.js`).
  В `endpoint.ex`: `socket "/socket", MessagingWeb.UserSocket, websocket: true, longpoll: false`.
- **`check_origin`**: в dev разрешить `http://localhost:5173`, на staging — домен. Иначе сокет молча отклоняется.
- Топики: `channel:<channelId>` — сообщения и «печатает»; `guild:<guildId>` — онлайн; `user:<userId>` — личное (позже).
- **Имя события Phoenix = `type` из `packages/contracts/src/events.ts`, payload в camelCase:**

| Событие | Кто шлёт | Топик | Payload |
|---|---|---|---|
| `message:created` | сервер после `POST` | `channel:` | `Message` |
| `message:deleted` | сервер | `channel:` | `{ id, channelId }` |
| `typing:started` / `typing:stopped` | клиент пушит → сервер рассылает остальным | `channel:` | `{ channelId, userId }` |
| `presence:changed` | сервер (из Presence) | `guild:` | `{ userId, presence, activity? }` |
| `voice:speaking` | **не сервер**: фронт берёт из LiveKit SDK | — | — |

```elixir
defmodule MessagingWeb.UserSocket do
  use Phoenix.Socket
  channel "channel:*", MessagingWeb.ChatChannel
  channel "guild:*", MessagingWeb.GuildChannel

  @impl true
  def connect(%{"token" => token}, socket, _connect_info) do
    case Messaging.Auth.verify(token) do
      {:ok, %{user_id: user_id}} -> {:ok, assign(socket, :user_id, user_id)}
      _ -> :error
    end
  end

  def connect(_params, _socket, _connect_info), do: :error

  @impl true
  def id(socket), do: "user_socket:#{socket.assigns.user_id}"
end

defmodule MessagingWeb.ChatChannel do
  use MessagingWeb, :channel

  @impl true
  def join("channel:" <> channel_id, _params, socket) do
    if Messaging.Membership.can_read?(socket.assigns.user_id, channel_id),
      do: {:ok, assign(socket, :channel_id, channel_id)},
      else: {:error, %{reason: "forbidden"}}
  end

  # userId и channelId берём из сокета, а не из payload клиента — иначе можно «печатать» от чужого имени
  @impl true
  def handle_in("typing:" <> action, _payload, socket) when action in ["started", "stopped"] do
    broadcast_from!(socket, "typing:" <> action, %{channelId: socket.assigns.channel_id, userId: socket.assigns.user_id})
    {:noreply, socket}
  end

  def handle_in(_event, _payload, socket), do: {:noreply, socket}
end
```

После сохранения сообщения: `MessagingWeb.Endpoint.broadcast!("channel:" <> channel_id, "message:created", MessagingWeb.MessageJSON.data(message, nil))`.
Отправитель тоже получит своё событие — фронт убирает дубли по `id`.

**Онлайн через Phoenix.Presence.** Фронт ждёт `presence:changed`, а не стандартные `presence_state`/`presence_diff`,
поэтому переводим изменения Presence в наше событие на сервере:

```elixir
defmodule MessagingWeb.Presence do
  use Phoenix.Presence, otp_app: :messaging, pubsub_server: Messaging.PubSub

  @impl true
  def init(_opts), do: {:ok, %{}}

  @impl true
  def handle_metas(topic, %{joins: joins, leaves: leaves}, presences, state) do
    for {user_id, %{metas: [meta | _]}} <- joins, do: notify(topic, user_id, meta.presence, meta[:activity])
    # ушёл, но открыт во второй вкладке — ещё онлайн
    for {user_id, _} <- leaves, not Map.has_key?(presences, user_id), do: notify(topic, user_id, "offline", nil)
    {:ok, state}
  end

  defp notify(topic, user_id, presence, activity) do
    MessagingWeb.Endpoint.broadcast!(topic, "presence:changed", %{userId: user_id, presence: presence, activity: activity})
  end
end
```

В `GuildChannel.join/3` проверить членство, в ответе на join отдать текущий список онлайн
(`{:ok, %{online: [...]}, socket}`), затем `Presence.track(socket, user_id, %{presence: "online", activity: nil})`.
У `GuildChannel` обязателен `handle_in` на любое событие с `{:noreply, socket}`: фронт рассылает «печатает» во все
подключённые топики, и без такого обработчика канал падает.

«Печатает»: фронт шлёт `typing:started` не чаще раза в 3 секунды и сам гасит индикатор через 6 секунд без `typing:stopped`.

## 5. События NATS

| Субъект | Публикует | Слушает | `data` |
|---|---|---|---|
| `aura.user.registered` | auth | core | `{ userId, email, nickname }` |
| `aura.guild.created` | core | — (на будущее) | `{ guildId, ownerId }` |
| `aura.guild.member_joined` / `member_left` | core | messaging, media | `{ guildId, userId, role }` — **в том числе для создателя** |
| `aura.channel.created` / `deleted` | core | messaging | `{ channelId, guildId, kind }` |
| `aura.message.created` | messaging | позже: непрочитанное | `{ messageId, channelId, authorId }` |
| `aura.user.updated` | core, auth | auth, core, messaging | `{ userId, nickname?, email? }` — новый ник в следующем токене, почта в профиле core |
| `aura.user.deleted` | core | auth, messaging | `{ userId }` |
| `aura.guild.updated` | core | messaging (событие `guild:updated` в `guild:<id>`) | `Guild` |
| `aura.guild.deleted` | core | messaging | `{ guildId }` |
| `aura.tournament.changed` | core | messaging (событие `tournament:changed` в `guild:<id>`) | `Tournament` (`joined: false`) |
| `aura.call.ringing` / `call.ended` | media | messaging (в `user:<id>`) | `{ userId, channelId, callerId? }` |
| `aura.clip.uploaded` | media | messaging | `{ fileId, channelId, title, durationSec }` |
| `aura.voice.joined` / `left` | media (из вебхуков LiveKit) | messaging | `{ guildId, channelId, userId }` |

Новое событие — сначала строка в этой таблице и в `docs/contracts.md`, потом код.

## 6. По сервисам

### auth (архитектор, неделя 2)

Таблицы: `users` (id, email citext unique, nickname, password_hash), `refresh_tokens` (id, user_id, token_hash, expires_at,
revoked_at). Порядок работы: ключи и JWKS → регистрация и вход → refresh и выход.

- **Пароли:** `Argon2.hash_pwd_salt/1`, проверка `Argon2.verify_pass/2`. Если пользователь не найден —
  всё равно вызвать `Argon2.no_user_verify/0`, чтобы время ответа не выдавало, есть ли такая почта.
- **Ошибки:** неверная пара → `401 invalid_credentials` «Неверная почта или пароль» (одна и та же для обоих случаев).
  Почта занята → `422 validation_failed`, `fields: { email: ["Эта почта уже занята"] }` — именно так обрабатывает фронт.
- **Ключ подписи** — файл `JWT_PRIVATE_KEY_PATH` (dev-ключ в `priv/keys/dev_jwt.pem`, на staging — свой, не в git).
  `kid` — отпечаток открытого ключа. Ключ читайте один раз и держите в `:persistent_term`.
  ```elixir
  jwk = JOSE.JWK.from_pem_file(path)
  kid = jwk |> JOSE.JWK.to_public() |> JOSE.JWK.thumbprint()
  signer = Joken.Signer.create("RS256", %{"pem" => File.read!(path)}, %{"kid" => kid})
  {_, public} = jwk |> JOSE.JWK.to_public() |> JOSE.JWK.to_map()
  jwks = %{keys: [Map.merge(public, %{"kid" => kid, "use" => "sig", "alg" => "RS256"})]}
  ```
  Модуль токена: `use Joken.Config` с `default_claims(iss: "aura-auth", aud: "aura", default_exp: 15 * 60)`,
  выпуск — `generate_and_sign(%{"sub" => user.id, "nickname" => user.nickname}, signer)`.
- **Refresh-токен:** случайные 32 байта (`:crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)`),
  в базе — только SHA-256 хэш. Живёт 30 дней. При каждом `/auth/refresh` старый отзывается, выдаётся новый (ротация).
- **Cookie** — внимание на `path`, это **внешний** путь:
  ```elixir
  put_resp_cookie(conn, "aura_refresh", token,
    http_only: true, same_site: "Lax", path: "/api/auth", max_age: 30 * 24 * 3600,
    secure: Application.get_env(:auth, :secure_cookies, false))   # true на staging
  ```
  Читать — после `fetch_cookies(conn)`; при выходе `delete_resp_cookie(conn, "aura_refresh", path: "/api/auth")`.
- **Ответ на вход** — `{ accessToken, user }`, где `user` собран по общему правилу из раздела 3
  (`presence: "online"`, без `rank` и `role`).
- **Брутфорс:** Hammer, не больше 10 попыток входа в минуту на IP + почту → `429 rate_limited`.
- **События:** после регистрации — `user.registered`.
- **Для команды:** `mix auth.dev_token <userId> [nickname]` печатает access-токен на сутки — для curl и тестов фронта.

#### 2FA: код на почту (решение команды, 2026-10-06)

- Код нужен **при регистрации** (подтвердить почту) и **при входе с нового устройства**. Со знакомого устройства — сразу вход.
- Знакомое устройство = httpOnly-cookie `aura_device` (случайный id, 90 дней) + запись в таблице `trusted_devices`
  (user_id, device_hash, user_agent, last_seen_at). Ставится при `verify` с `trustDevice: true`.
- Коды: 6 цифр, живут 10 минут, в базе только хэш. Таблица `login_challenges` (id, user_id, reason, code_hash, expires_at,
  attempts, resend_at). Повторная отправка — не чаще раза в 60 секунд (`resendAfter`).
- Ответ `202 CodeChallenge`: `{ status: "code_required", challengeId, reason, email: "m***@clan.gg", resendAfter, expiresIn }`.
- Ошибки `verify`: неверный код → `401 invalid_code` + `fields: { code: ["Неверный код. Осталось попыток: N"] }`;
  истёк → `410 code_expired`; 5 неудачных попыток → `429 too_many_attempts` (челлендж сгорает, нужно войти заново).
- После входа с нового устройства — письмо «Новый вход в аккаунт» (шаблон `new-login`).

#### Письма

Готовые фирменные шаблоны — `packages/email-templates/templates` (HTML + текстовая версия), описание переменных —
в README пакета. Подставляете значения `{{nickname}}`, `{{code}}` и т. д. и отправляете (Swoosh). Шаблоны:
`verify-email` (код подтверждения почты), `login-code` (код входа с нового устройства), `new-login` (уведомление о входе).

#### Вход через Steam и Google

- `GET /auth/oauth/google` — OAuth 2.0 (библиотека `assent`), берём email (уже подтверждён Google) и имя.
  `GET /auth/oauth/steam` — Steam OpenID 2.0 (`assent` тоже умеет), почты нет, есть SteamID и ник.
- Таблица `identities` (user_id, provider, provider_uid unique). Нашли — входим; нет — создаём пользователя
  (ник из провайдера, при занятости — с цифрами), письмо подтверждения не нужно.
- По завершении: ставите refresh-cookie и делаете `302` на `{FRONT_URL}/auth/callback?status=ok&provider=steam`
  (`&new=1`, если аккаунт только что создан). Ошибка — `?status=error&code=oauth_denied|oauth_failed`.
  Фронт на этой странице сам получает access-токен через `POST /auth/refresh`.
- Код за внешним входом не спрашиваем: Google и Steam — уже второй фактор.


### core (бэк 2)

- **Профиль** появляется двумя путями, оба идемпотентны (upsert по id): из события `user.registered` и при первом
  `GET /users/me`, если событие ещё не дошло (данные — из claims токена: `sub`, `nickname`). Так нет гонки
  «зарегистрировался, а профиля ещё нет».
- **Создание сервера** — одна транзакция: сервер + участник-капитан + канал `общий`. После коммита события:
  `guild.created`, `guild.member_joined` (для создателя) и `channel.created`.
- **Приглашения:** код из 8 символов без похожих букв, срок жизни 7 дней; повторное вступление → `409 conflict`.
- **Права:** создавать каналы и турниры может капитан, иначе `403 forbidden`. Проверка — в контексте, не в контроллере.
- **`membersOnline`** `core` не знает (это онлайн из `messaging`) — пока отдавайте `0`, см. открытые вопросы.
- **OpenAPI** через `open_api_spex`, Swagger UI на `/swaggerui` — пригодится на защите.
- **Сид-данные** (неделя 6): `priv/repo/seeds.exs` — клан «Night Raid», каналы, участники, турнир (как в моках фронта).

### messaging (бэк 3)

- **Проекция «кто где»:** таблицы `guild_members` (guild_id, user_id, role) и `channels` (id, guild_id, kind) заполняются
  только из событий `core`. В `core` не ходим ни HTTP, ни в базу. `can_read?/2` и `can_write?/2` смотрят в проекцию.
- Если канал создан только что и событие ещё не дошло, join вернёт `forbidden`; `phoenix.js` сам повторит попытку.
  Это нормально — на защите это хороший пример «согласованности в конечном счёте».
- **Сообщения:** `messages` (id, channel_id, author_id, text, attachments jsonb, edited_at, deleted_at, timestamps usec),
  `reactions` (message_id, user_id, key, unique по всем трём). Ключи реакций: `fire`, `thumbs-up`, `gg`, `heart`.
- **Антиспам:** Hammer, не больше 10 сообщений за 10 секунд от пользователя → `429 rate_limited`.
- **Ответ `Message`:** `reactions` — `[{ key, count, reactedByMe }]`, посчитанные для текущего пользователя.
- **Демо отказоустойчивости:** после `docker compose stop messaging` и `start` консьюмер дочитывает пропущенные события,
  фронт переподключается сам.

### media (архитектор, недели 4–5)

- **Загрузка:** `POST /media/uploads` проверяет тип и размер (до 100 МБ), создаёт запись и возвращает presigned PUT
  на 10 минут (`ExAws.S3.presigned_url(config, :put, "aura-media", key, expires_in: 600)`).
  **Подписывать под публичный адрес** (`https://files.<домен>`, локально `http://localhost:9000`) — подпись включает хост.
- **Токен LiveKit** — это JWT HS256, подписанный API-секретом LiveKit (Joken, signer `"HS256"`). Claims:
  `iss` = API key, `sub` = userId, `name` = nickname, `exp` (6 часов),
  `video: %{room: channelId, roomJoin: true, canPublish: true, canSubscribe: true}`. Перед выдачей — проверить,
  что пользователь участник сервера (проекция из событий `core`, как в `messaging`).
- **Вебхуки LiveKit** (`POST /voice/webhook`): проверить подпись из заголовка `Authorization` (JWT, подписан тем же
  секретом, содержит sha256 тела), на `participant_joined`/`participant_left` — опубликовать `voice.joined`/`voice.left`,
  на публикацию трека с экраном — обновить «стрим» для `GET /guilds/:id/streams/featured`.
- `VoiceSession.speakingIds` и `pingMs` сервер не знает — фронт берёт их из LiveKit SDK. Сервер отдаёт канал и участников.

## 6.1. Стыковка с фронтом (ветка `prerelease`, бэкенд 0.1.3)

Фронт подстроен под API бэкенда как есть, бэкенд не менялся.

- **Вход и коды.** Фронт работает с `/auth/register`, `/auth/login` (сессия или `{challengeId, purpose}`),
  `/auth/email/verify`, `/auth/email/resend`, `/auth/settings`. Ответ с `challengeId` фронт превращает в экран
  ввода кода (`CodeStep`). Код живёт 10 минут; повтор письма на фронте разрешён раз в 30 секунд.
- **Чего фронту не хватает (по желанию, не блокирует):**
  - вход через Steam и Google (`GET /auth/oauth/:provider` → провайдер → `/auth/callback?status=ok`) —
    на фронте всё готово, включается флагом `OAUTH_ENABLED` в `authApi.ts`;
  - голос: `GET /guilds/:id/voice` (кто в каких голосовых каналах), `POST /voice/join` и `POST /voice/leave` —
    пока их нет, фронт показывает «Голосовые лобби скоро»;
  - `POST /guilds` принимает `scene` (сцена фона клана) и `channels` (стартовые текстовые каналы) — сейчас
    сцена не сохраняется (фронт с 1.1.0 помнит её в localStorage браузера создателя — `entities/guild/model/localScenes.ts`;
    когда core начнёт отдавать `Guild.scene`, его значение главнее), а каналы сверх «общего» фронт создаёт сам через `POST /guilds/:id/channels`;
  - `membersOnline` в `Guild` — сейчас «в сети» фронт считает по присутствию пользователей.
- **Запуск на Windows** (проверено): Erlang/OTP 29 (`winget install Erlang.ErlangOTP --source winget`),
  Elixir 1.20.4 (архив `elixir-otp-29.zip` с GitHub), `argon2_elixir` собирается через MSVC —
  `mix` запускать из окружения `vcvars64.bat` (Visual Studio с C++). Порт 5432 должен быть свободен:
  локальный PostgreSQL надо остановить, иначе сервисы стучатся в него, а не в Docker. Письма через VPN
  могут не уходить: многие VPN режут порты 587/465.

## 6.2. Настройки: что ждёт фронт (фронт 1.2.0)

В интерфейсе есть настройки профиля (меню у аватара → «Профиль», «Настройки») и клана (шестерня у названия клана).
С бэкенда 0.1.8 работают профиль и аккаунт, настройки клана, публичное превью приглашения и турниры —
таблицы ниже. Типы запросов лежат в
`packages/contracts` (`UpdateProfileRequest`, `UpdateGuildRequest`, `UpdateChannelRequest`, `UpdateMemberRequest`,
`UpdateMyMembershipRequest`, `ChangePasswordRequest`, `ChangeEmailRequest`, `GuildInvite`, `GuildMember`, `GuildRole`).

**Профиль (core).** Поля добавляются в `User` и отдаются везде, где отдаётся `User`.

| Эндпоинт | Тело | Ответ и правила |
|---|---|---|
| `PATCH /users/me` | `{ nickname?, color?, bio?, avatarFileId?, bannerFileId? }` | `200 User`. `color` — один из `@palette` (раздел 3, «Общее правило»), иначе `422`; `bio` — до 190 символов; `avatarFileId` и `bannerFileId` — `fileId` из `POST /media/uploads` (картинка до 8 МБ) или `null`, чтобы убрать. В `User` появляются `avatarUrl?`, `bannerUrl?` и `bio?`. После смены ника — событие, чтобы `auth` отдавал новый ник при входе. Задача — #21 |

**Аккаунт (auth).**

| Эндпоинт | Тело | Ответ и правила |
|---|---|---|
| `POST /auth/password` | `{ currentPassword, newPassword }` | `204`; `401 invalid_credentials` — неверный текущий; `422` — новый короче 8. Остальные refresh-токены пользователя отозвать |
| `POST /auth/email/change` | `{ email, password }` | `202 CodeChallenge` на новую почту (как при регистрации), после `POST /auth/email/verify` почта меняется; `409 email_taken` |
| `POST /auth/logout/all` | — | `204`, отозвать все refresh-токены пользователя, кроме текущего |
| `DELETE /users/me` | `{ password }` | `204`; `409 captain_of_guild` — сначала передать капитанство. Событие `aura.user.deleted` для остальных сервисов |

**Клан (core).** Роли: `captain` (один), `officer` (новая — создаёт каналы и приглашения), `member`.

| Эндпоинт | Тело | Кто | Ответ и правила |
|---|---|---|---|
| `PATCH /guilds/:id` | `{ name?, short?, kind?, scene?, iconFileId?, bannerFileId? }` | капитан | `200 Guild`; те же проверки, что в `POST /guilds`. Заодно `scene` начинает храниться и отдаваться в `Guild`; значок и баннер — `fileId` из `POST /media/uploads` или `null`, в `Guild` — `iconUrl?`, `bannerUrl?`. Задача — #22 |
| `DELETE /guilds/:id` | — | капитан | `204`, событие `aura.guild.deleted` (messaging чистит каналы) |
| `PATCH /guilds/:id/channels/:channelId` | `{ name?, topic? }` | капитан, офицер | `200 Channel` |
| `DELETE /guilds/:id/channels/:channelId` | — | капитан, офицер | `204`, событие `aura.channel.deleted`; последний текстовый канал удалить нельзя — `409` |
| `PATCH /guilds/:id/members/:userId` | `{ role }` (`officer` / `member`; `captain` — передать капитанство, прежний капитан становится офицером) | капитан | `200 GuildMember` |
| `DELETE /guilds/:id/members/:userId` | — | капитан; офицер — только бойцов | `204`, событие `aura.guild.member_left` |
| `DELETE /guilds/:id/members/me` | — | любой, кроме капитана (`409 captain_must_transfer`) | `204`, `aura.guild.member_left` |
| `PATCH /guilds/:id/members/me` | `{ guildNickname }` (до 24 символов, `null` — сбросить) | участник | `200 GuildMember`; ник в клане отдавать в `GET /guilds/:id/members` полем `guildNickname` |
| `GET /guilds/:id/invites` | — | капитан, офицер | `GuildInvite[]` — `code`, `url`, `createdAt`, `inviterId`, `uses` |
| `DELETE /invites/:code` | — | капитан, офицер | `204`, код перестаёт работать |

`POST /guilds/:id/channels` и `POST /guilds/:id/invites` доступны капитану и офицеру.

**Что фронт хранит сам и сервисам не нужно:** тема и прозрачность, анимации и движение фона, плотность и размер
текста чата, устройства и обработка звука, уведомления (звук, рабочий стол, личные), уровень уведомлений и скрытые
каналы по кланам. Сцена клана пока тоже в браузере — до `PATCH /guilds/:id { scene }`.

## 6.3. Сообщения и уведомления (фронт 1.3.0)

- Ответы на сообщения — issue [#10](https://github.com/Pilot2320/AURA/issues/10): поле `replyTo` у сообщения
  и `replyToId` при создании. Пока фронт кладёт ссылку на оригинал маркером «↪<id>» первой строкой текста.
- Непрочитанное и счётчики — issue [#11](https://github.com/Pilot2320/AURA/issues/11): `PUT /channels/:id/read`,
  `GET /me/unread`, событие `read:changed`. Пока фронт считает в браузере.
- Правка: фронт уже использует `PATCH /messages/:id` и `message:updated`. Нужно отдавать `editedAt` в сообщении
  (в ответах API и в событии) — тогда пометка «изм.» будет видна и после перезагрузки, а не только в сессии.

## 7. Открытые вопросы к фронтенду (закрыть на неделе 1)

1. **Онлайн.** `Guild.membersOnline`, `User.presence` и `activity` знает только `messaging`. Предложение: `core` отдаёт
   `membersTotal` и `presence: "offline"`, фронт берёт онлайн из ответа на join `guild:<id>` и событий `presence:changed`.
2. **Реакции в реальном времени.** В `events.ts` нет события для реакций, а на M2 они нужны вживую. Предложение:
   `reaction:changed` `{ messageId, channelId, key, count, userId, reacted }` — фронт сам ставит `reactedByMe`, если `userId` свой.
   Плюс `message:updated` (`Message`) для правок.
3. **Вложения.** В `Attachment` нет `url` и `fileId` — без них клип не открыть. Добавить к неделе 4.
4. **Список пользователей.** Фронт сейчас берёт `GET /users` (всех). Переходит на `GET /guilds/:id/members` — это на фронте.
5. **Токен в сокете.** Access живёт 15 минут, а сокет переподключается со старым `token` → `connect` его отклонит.
   Фронт передаёт `params` функцией, которая отдаёт свежий токен.

## 8. Частые ловушки

| Проблема | Решение |
|---|---|
| Фронт получает `{ data: … }` или snake_case | Обёртку убрать, ключи camelCase в `*JSON` (раздел 2.1) |
| Роут не находится через gateway | Gateway снимает только `/api`; в роутере нет `scope "/api"` |
| Все запросы 401, хотя токен свежий | Нет `{Core.Auth.Jwks, …}` в дереве процессов или неверный `AUTH_JWKS_URL` |
| Тесты падают на проверке токена | Подписывайте помощником `authed/2` тестовым ключом (раздел 2.3) |
| Событие обработалось дважды | Обработчик не идемпотентный — upsert или `processed_events` |
| Событие опубликовано, а транзакция откатилась | Публиковать только после успешного `Repo.transaction` |
| Сокет не подключается из браузера | `check_origin` или токен передан не в `params` |
| Канал `guild:` падает при «печатает» | Нет `handle_in` на любые события (раздел 4) |
| Refresh не работает | `path` у cookie должен быть `/api/auth`, а не `/auth` |
| ИИ сделал запрос в базу другого сервиса | Нельзя. Данные чужого сервиса — только из событий |

## 9. Шаблон `CLAUDE.md` сервиса

```markdown
# <сервис> — сервис AURA

Общаемся на русском. Перед работой прочитай ../../docs/team/backend.md (соглашения, API, события)
и типы в ../../packages/contracts/src — ответы API должны им соответствовать.

## Стек
Elixir 1.20, Phoenix 1.8 (только JSON API), Ecto + Postgres (база `<сервис>`), Gnat (NATS JetStream), Joken.

## Команды
mix setup · PORT=400X mix phx.server · mix test · mix format · mix credo --strict

## Правила
- Наружу JSON в camelCase, без обёртки data. Ошибки — в едином формате (backend.md, 2.2).
- Пути в роутере = пути из таблицы API (без /api).
- Чужие базы не трогаем, данные других сервисов — только из событий NATS. Обработчики событий идемпотентны.
- События публикуем после успешной транзакции.
- У каждого эндпоинта тест на успех и на отказ.
- Поменялся ответ API или событие — сначала packages/contracts и docs/contracts.md.
- Перед «готово»: mix format, mix credo --strict, mix test — зелёные.

## Структура
lib/<app>/ — контексты (логика), lib/<app>_web/ — роутер, контроллеры, *JSON, плаги, каналы.
```
