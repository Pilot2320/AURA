# Инструкция фронту: ответы, непрочитанное, звонки, экран, эфиры

Бэкенд **0.1.7**. Прод: `https://auraoff.space`. Все HTTP-ручки ниже с префиксом `/api` (Caddy его снимает). Сокет Phoenix без префикса: `wss://auraoff.space/socket`.

LiveKit для браузера: адрес берётся **только из поля `url` ответа**, на проде это `wss://lk.auraoff.space`. Не подставлять `ws://livekit:7880` и не хардкодить порт 7880: это внутренний адрес контейнера. Медиа (UDP 7882, TCP 7881) идёт на белый IP сервера, его настраивает LiveKit сам через `node-ip`. Фронт открывает только сигнальный WebSocket из `url` и отдаёт туда `token`.

Типы уже в `packages/contracts`: `Message.replyTo`, `UnreadState`, `VoiceJoinResponse`, `StreamTokenResponse`, события `read:changed`, `voice:changed`, `stream:changed`.

Пакет клиента: `livekit-client` (`Room`, `RoomEvent`, `Track`).

---

## 1. Ответы на сообщения

Пока в объекте сообщения есть `replyTo`, **не писать** маркер `↪<id>` в текст. Старые сообщения, где маркер уже лежит первой строкой, разбирать по-старому, если `replyTo` нет.

### Создать

`POST /api/channels/:channelId/messages`

```json
{ "text": "я за", "replyToId": "uuid-оригинала" }
```

`replyToId` можно не передавать. Вложения как раньше.

Ответ `201` — обычный `Message` плюс:

```ts
replyTo?: {
  id: string
  authorId: string
  text: string          // начало оригинала, не больше 140 символов, без вложений
  deleted?: boolean     // оригинал удалён
}
```

То же приходит в сокет `message:created` топика `channel:<channelId>`, в `GET /api/channels/:id/messages` и в `message:updated`.

### Ошибки

| Ситуация | Ответ |
|---|---|
| `replyToId` из другого канала, несуществующий или уже удалённый | `422 validation_failed`, `fields.replyToId` |
| Пустой текст и нет вложений | `422`, `fields.text` |
| Нет прав на канал | `403 forbidden` |

### Удаление и правка

Удаление оригинала **не** удаляет ответы. У них в истории `replyTo.deleted === true`, `text` пустой. Показывать «Сообщение удалено» и не скроллить.

Правка оригинала **не** рассылается в уже отданные `replyTo.text`. Если оригинал есть в загруженной ленте, цитату брать из него. Иначе оставлять `replyTo.text`.

Клик по цитате: `scroll` к `replyTo.id`. Если сообщения нет в загруженной странице истории, догрузить историю до него (как сейчас) или ничего не делать, если `deleted`.

---

## 2. Непрочитанное

Счётчики общие на аккаунт, не на браузер.

### Отметить прочитанным

`PUT /api/channels/:channelId/read`

```json
{ "messageId": "uuid" }
```

`204` и пустое тело. Если это сообщение старше уже сохранённого курсора, сервер ничего не меняет и всё равно отвечает `204`.

Вызывать, когда пользователь реально видит канал (открыл его и доскроллил до низа), передавая id **последнего видимого** сообщения. Не вызывать на каждое входящее, если канал не на экране.

`GET` истории тоже двигает курсор до самого нового сообщения **первой страницы** (запрос без `before`). Пагинация назад (`before`) курсор не трогает.

Чужого `messageId` или id не из этого канала: `422`, `fields.messageId`.

### Снимок

`GET /api/me/unread`

```ts
Array<{
  channelId: string
  guildId: string | null   // null — личка
  unread: number           // чужие сообщения после курсора, потолок 99
  mentions: number         // из них с @ник или @everyone
  lastReadMessageId: string | null
}>
```

Свои сообщения не входят. Удалённые не входят. `99` значит «99 или больше», не рисуйте «100».

Запрашивать после логина и когда окно снова в фокусе.

### Другое устройство

Подписаться на топик `user:<мой userId>` (чужой `user:` сервер не пустит).

Событие `read:changed`:

```ts
{ channelId: string, lastReadMessageId: string }
```

По нему обнулить локальный счётчик этого канала. Сообщения новее `lastReadMessageId`, которые уже лежат в памяти, можно пересчитать на клиенте; надёжнее ещё раз взять `GET /me/unread`.

Бейдж клана — сумма `unread` каналов с этим `guildId`. Бейдж личек — сумма, где `guildId === null`. Точка упоминания — `mentions > 0`.

---

## 3. Голосовой канал и демонстрация экрана

Сервис `media`. Комната LiveKit: `voice-<channelId>`. Одновременно человек только в одном голосовом канале: новый `join` выкидывает его из предыдущего и в базе, и из списка участников старого канала.

В канал пускают только если messaging подтвердил членство и канал `voice` или личка (`dm`). Текстовый канал: `422`, `fields.channelId`. Чужой канал: `403`. Не-uuid: `422`.

`guildId` с клиента **игнорируется**. Клан берётся из канала на сервере. Передавать `channelName` можно, это подпись в `session.channelName`.

### Войти

`POST /api/voice/join` (то же самое делает `POST /api/voice/token`)

```json
{ "channelId": "uuid", "channelName": "ранкед" }
```

```ts
{
  session: VoiceSession
  token: string
  url: string
}
```

`session`:

```ts
{
  channelId: string
  guildId?: string
  channelName: string
  participantIds: string[]
  mutedIds: string[]
  deafenedIds: string[]
  streamerId?: string
  speakingIds: []   // всегда пустой, см. ниже
  pingMs: 0         // всегда 0, пинг считать в SDK
}
```

Дальше, и только после успешного ответа:

```ts
import { Room, RoomEvent, Track } from 'livekit-client'

const room = new Room()
await room.connect(url, token)
await room.localParticipant.setMicrophoneEnabled(true)
```

Порядок выхода обязательный: сначала `room.disconnect()`, потом `POST /api/voice/leave` (`204`). Если закрыть только LiveKit, сервер снимет человека по вебхуку `participant_left`, но с задержкой. Если вызвать только `leave` и не дисконнектить Room, микрофон останется в комнате LiveKit.

Повторный `join` в другой канал: `disconnect()` старой комнаты, потом новый `join` и новый `connect`. Иначе старый участник ещё секунду висит в LiveKit, хотя в списке клана его уже нет.

### Кто в каналах клана

`GET /api/guilds/:guildId/voice` → `VoiceRoom[]` (без `channelName`, `speakingIds`, `pingMs`).

Пустой канал в массив не попадает. Чужой клан: `403`.

Обновления: топик `guild:<guildId>`, событие `voice:changed`. Полезная нагрузка — одна комната плюс `guildId`. Если `participantIds` пустой, канал очистить.

Личка в этот список не входит (`guildId` нет). Состав звонка в личке смотреть по участникам `Room` в SDK.

`GET /api/voice/current` — сессия этого пользователя или JSON `null`, если он никуда не вошёл. Звать после перезагрузки страницы: если не `null`, заново `connect` тем же способом (нужен новый токен через `POST /voice/token` с тем же `channelId`).

### Микрофон, звук, экран

Сервер **не** слышит уровень голоса. `speakingIds` не приходят с бэка. Кто говорит:

```ts
room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => { /* их identity = userId */ })
```

Событие `voice:speaking` по сокету для этого больше не нужно. Его можно оставить как локальный жест, но источник правды — SDK.

Выключенный микрофон и «не слышу канал» сервер хранит, чтобы нарисовать значки у тех, кто не в вашем Room (список клана):

`POST /api/voice/state`

```json
{ "muted": true, "deafened": false }
```

Можно прислать только одно поле, второе не сбросится. Не boolean — `422`. Если человек не в канале — `404`.

Параллельно обязательно сказать это LiveKit, иначе остальные продолжат слышать:

```ts
await room.localParticipant.setMicrophoneEnabled(!muted)
```

Демонстрация экрана — два вызова, оба нужны:

```ts
await room.localParticipant.setScreenShareEnabled(true)
await api.post('/voice/screen', { active: true })
```

Выключение: `setScreenShareEnabled(false)` и `{ active: false }`.

`streamerId` в комнате — кто сейчас шарит экран. Его ставит `POST /voice/screen` и вебхук LiveKit (`track_published` с `SCREEN_SHARE`). Смотреть чужой экран: `RoomEvent.TrackSubscribed`, `track.source === Track.Source.ScreenShare`, вешать `track.attach()` на `<video>`.

Токен уже разрешает публиковать `microphone`, `camera`, `screen_share`, `screen_share_audio`. Отдельный токен на экран не нужен.

Камера, если понадобится: `setCameraEnabled(true)`. Трек `Track.Source.Camera`.

### Токен

Живёт 6 часов (`exp`). Поле `sub` — это `userId`, его же LiveKit кладёт в `participant.identity`. За минуту до истечения снова `POST /voice/token` с тем же `channelId` и `room.connect` заново, либо `room.prepareConnection` + новый токен, если обновите SDK.

Не логировать токен и не класть его в query страницы.

---

## 4. Эфиры

Комната ведущего: `stream-<streamId>`. Это не голосовой канал клана. Зритель не публикует микрофон.

Подписка «фоллов» вешается на **ведущего**, а не на конкретный эфир. `POST /streams/:id/follow` просто узнаёт `hostId` из этого эфира. Повторная подписка идемпотентна. На себя подписаться нельзя: `422`, `fields.hostId`.

### Ведущий

`POST /api/guilds/:guildId/streams`

```json
{ "title": "Ранкед с чата", "category": "fps", "chatChannelId": "uuid текстового канала или не передавать" }
```

`201`:

```ts
{ stream: LiveStream, token: string, url: string }
```

`stream.status === "live"`. `room === "stream-<id>"`. Токен с `canPublish: true` и теми же источниками, что у созвона (камера, микрофон, экран).

Пустой `title` — `422`, `fields.title`. Не член клана — `403`.

Если у ведущего уже был живой эфир, сервер его завершает (`status: "ended"`, `viewers: 0`) и шлёт `stream:changed`. Новый эфир — вторым событием.

Подключение:

```ts
await room.connect(url, token)
await room.localParticipant.setMicrophoneEnabled(true)
await room.localParticipant.setCameraEnabled(true)
// или экран:
await room.localParticipant.setScreenShareEnabled(true)
```

Закончить: `room.disconnect()`, затем `POST /api/streams/:id/end`. Ответ — `LiveStream` со `status: "ended"`. Чужой эфир завершить нельзя (`403`). Если ведущий просто отвалился, LiveKit пришлёт вебхук, и сервер сам переведёт эфир в `ended`.

### Зритель

`POST /api/streams/:id/token` → `{ stream, token, url }`.

`canPublish` у токена `false`, список источников пустой. `connect` и только слушать треки (`TrackSubscribed`). Микрофон не включать: LiveKit отклонит публикацию.

Эфир уже `ended` или ещё не `live`: `422`, `fields.status` («Эфир уже закончился»). Несуществующий id: `404`.

Счётчик `viewers` увеличивает сервер по вебхуку входа в комнату. Ведущий в счётчик не входит. Фронту не надо слать «я смотрю» отдельной ручкой: достаточно `connect`. Уход из комнаты (`disconnect`) уменьшает счётчик тем же вебхуком, с задержкой в секунду-две.

### Лента

| Метод | Что это |
|---|---|
| `GET /api/guilds/:id/streams/featured` | Один текущий эфир клана или JSON `null` |
| `GET /api/guilds/:id/streams` | Все `live` этого клана, массив (обычно 0 или 1). Чужой клан: `403` |
| `GET /api/streams/live` | Все живые эфиры |
| `GET /api/streams/:id` | Карточка, в том числе уже завершённая |
| `GET /api/me/following/streams` | Живые эфиры тех, на кого вы подписаны. У них `following: true` |

`POST /api/streams/:id/follow` → `{ hostId, following: true, followerCount }`.

`DELETE /api/streams/:id/follow` → `{ hostId, following: false, followerCount }`. Отписка по id любого эфира этого ведущего, даже завершённого.

Событие `stream:changed` в топике `guild:<guildId>`, полезная нагрузка — `LiveStream`. По `status: "ended"` убрать плитку. По `viewers` обновить число. Если открыт экран этого эфира, карточку заменить целиком.

Чат эфира — обычные сообщения канала `chatChannelId`, если ведущий его передал. Отдельного чата стрима нет.

---

## 5. Что фронт не вызывает

`POST /api/voice/webhook` — только LiveKit с подписью. С браузера будет `401`.

Не хранить «прочитано» только в `localStorage`: после `PUT /read` и `GET /me/unread` локальный кэш можно оставить как ускорение, но при фокусе и при `read:changed` верить серверу.

Не собирать цитату из текста сообщения, если пришёл `replyTo`.

---

## 6. Сокеты, которые надо открыть

Уже есть `channel:<id>` и `guild:<id>`. Добавить:

| Топик | Кто | Зачем |
|---|---|---|
| `user:<мой id>` | только сам пользователь | `read:changed` |
| `guild:<id>` | участник клана | `voice:changed`, `stream:changed` (рядом с presence) |

`voice:speaking` с сервера не приходит. Говорящих брать из LiveKit.

---

## 7. Короткая схема звонка

1. Кнопка канала → `POST /voice/join`.
2. `room.connect(url, token)`, включить микрофон.
3. Локальный mute → SDK + `POST /voice/state`.
4. Шаринг → SDK + `POST /voice/screen`.
5. Чужие треки → `TrackSubscribed` / `TrackUnsubscribed`.
6. Кто говорит → `ActiveSpeakersChanged`.
7. Список людей в других каналах клана → `GET /guilds/:id/voice` и `voice:changed`.
8. Выход → `room.disconnect()`, затем `POST /voice/leave`.
