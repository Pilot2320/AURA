/**
 * Доменные сущности AURA — единый источник правды для фронтенда и (через схемы) для сервисов.
 * Меняете контракт — обновляете здесь и в docs/contracts.md, затем сервисы.
 */

export type Id = string

export type PresenceStatus = 'online' | 'in-game' | 'streaming' | 'dnd' | 'offline'

export interface User {
  id: Id
  nickname: string
  initials: string
  /** Цвет аватара-заглушки, пока нет загруженного изображения */
  color: string
  rank?: string
  role?: GuildRole
  presence: PresenceStatus
  /** Короткий статус: «Ранкед · 24 мин», «Ищет пати» */
  activity?: string
  /** Загруженный аватар; нет — кружок с инициалами цвета color */
  avatarUrl?: string
  /** «О себе» в карточке игрока, до 190 символов */
  bio?: string
  /** Баннер в шапке карточки игрока (картинка); нет — градиент из color */
  bannerUrl?: string
  /** Оформление профиля: ник, рамка, статус, страница (задача бэкенду #46) */
  look?: ProfileLook
  /** Роли в команде разработчиков AURA (frontend, backend, lead…) — ставит только сервер; нет — обычный игрок */
  team?: string[]
}

/** Роль в клане: капитан — один, офицеры помогают управлять, бойцы — все остальные */
export type GuildRole = 'captain' | 'officer' | 'member'

/** Участник клана: GET /guilds/:id/members */
export interface GuildMember extends User {
  role: GuildRole
  /** Ник внутри этого клана, если задан */
  guildNickname?: string
}

/** Сцена фона сервера: палитра и раскладка фигур. Выбирается при создании клана */
export type GuildScene = 'violet' | 'pink' | 'teal' | 'gold' | 'indigo'

export interface Guild {
  id: Id
  name: string
  /** Тег 2–4 символа — на иконке в колонке серверов */
  short: string
  kind: 'clan' | 'community'
  /** Нет — сцена по умолчанию (violet) */
  scene?: GuildScene
  /** Значок клана в колонке серверов; нет — тег short на ромбе */
  iconUrl?: string
  /** Баннер на экране приглашения и в настройках клана */
  bannerUrl?: string
  membersTotal: number
  membersOnline: number
  /** Первый текстовый канал — куда открывать сервер */
  defaultChannelId?: string
  unread?: number
}

export interface Channel {
  id: Id
  guildId: Id
  name: string
  topic?: string
  kind: 'text' | 'voice'
  unread?: number
}

export interface Reaction {
  key: 'fire' | 'thumbs-up' | 'gg' | 'heart'
  count: number
  reactedByMe: boolean
}

export type Attachment =
  | { kind: 'clip'; title: string; durationSec: number; views: number }
  | { kind: 'file'; name: string; sizeBytes: number }
  | {
      kind: 'image' | 'video' | 'audio'
      note?: 'voice' | 'circle' | null
      fileId: string
      name: string
      url: string
      sizeBytes: number
      contentType: string
    }

/** На что отвечает сообщение: начало текста оригинала, чтобы показать цитату без загрузки истории */
export interface MessageReplyRef {
  id: Id
  authorId: Id
  /** Начало текста оригинала, до 140 символов */
  text: string
  /** Оригинал удалён */
  deleted?: boolean
}

export interface Message {
  id: Id
  channelId: Id
  authorId: Id
  text: string
  createdAt: string
  reactions?: Reaction[]
  attachments?: Attachment[]
  /** Когда сообщение изменили (ждёт messaging; пока фронт отмечает правки из сокета полем edited) */
  editedAt?: string
  /** Ответ на сообщение. Сервис отдаёт поле; старые тексты с маркером «↪id» фронт по-прежнему понимает */
  replyTo?: MessageReplyRef
  /** Изменено за эту сессию — пришло событие message:updated. Только на клиенте */
  edited?: boolean
  /** Сообщение ещё не подтверждено сервером (оптимистичное обновление). Только на клиенте */
  pending?: boolean
  /** Локальный ключ отправки: сохраняется, когда временный id сменяется настоящим, чтобы сообщение
   *  не перерисовывалось заново. Только на клиенте, сервер его не присылает */
  clientKey?: string
}

/** Голосовой канал: кто в нём сейчас. Видно всем участникам сервера, даже если вы не в канале */
export interface VoiceRoom {
  channelId: Id
  participantIds: Id[]
  /** Микрофон выключен */
  mutedIds: Id[]
  /** Звук выключен (не слышит других) */
  deafenedIds: Id[]
  /** Кто показывает экран */
  streamerId?: Id
  /** Что происходит: «Ранкед 5×5 · счёт 9:7» */
  activity?: string
}

/** Голосовой канал, в котором сейчас вы (одновременно — только один) */
export interface VoiceSession extends VoiceRoom {
  guildId: Id
  channelName: string
  /** Кто говорит прямо сейчас — обновляется событием voice:speaking */
  speakingIds: Id[]
  pingMs: number
}

/** scheduled — ждёт старта, live — идёт, finished — завершён, cancelled — отменён */
export type TournamentStatus = 'scheduled' | 'live' | 'finished' | 'cancelled'

export interface Tournament {
  id: Id
  guildId: Id
  title: string
  startsAt: string
  teamsRegistered: number
  teamsMax: number
  prize: string
  /** Backend 0.2.0: monetary prize is distinct from its descriptive label. */
  auronPrize?: number
  prizeSponsored?: boolean
  creatorId?: Id | null
  winnerUserId?: Id | null
  joined: boolean
  /** Нет у бэкенда до 0.1.9 — тогда статус выводим из startsAt */
  status?: TournamentStatus
  /** Победитель, когда турнир завершён */
  winner?: string | null
}

export interface LiveStream {
  id: Id
  hostId: Id
  guildId?: Id | null
  title: string
  category?: string
  viewers: number
  status?: 'idle' | 'live' | 'ended'
  chatChannelId?: Id
  /** Чат эфира открыт всем зрителям (свой чат эфира, как на Twitch), а не текстовый канал клана */
  chatOpen?: boolean
  /** Имя комнаты LiveKit */
  room?: string
  startedAt?: string
  followerCount?: number
  following?: boolean
}

/**
 * Канал ведущего (как на Twitch): есть и когда эфира нет — подписчики, подписаны ли вы, идёт ли эфир.
 * GET /users/:id/stream-channel (бэкенд, задача про эфиры без клана)
 */
export interface StreamChannel {
  userId: Id
  followerCount: number
  following: boolean
  /** Идущий эфир или null */
  live: LiveStream | null
  /** Когда был последний эфир — «был в эфире 3 дня назад» */
  lastLiveAt?: string | null
}

/** Связь с другим игроком: друг, входящая или исходящая заявка */
export type RelationshipStatus = 'friend' | 'incoming' | 'outgoing'

export interface Relationship {
  userId: Id
  status: RelationshipStatus
  /** Когда стали друзьями или отправлена заявка */
  since: string
}

/** Личная переписка один на один. Сообщения — обычные Message с channelId = id переписки */
export interface DirectChannel {
  id: Id
  userId: Id
  lastMessage?: string
  lastMessageAt?: string
  unread?: number
}

/** Как выглядит ник: обычный цветом, градиентом из двух цветов или со свечением */
export type NickStyle = 'plain' | 'gradient' | 'glow'
/** Начертание ника: обычное, «клинок» (наклонный жирный, как AURA), капс */
export type NickFont = 'regular' | 'blade' | 'caps'
/** Значок рядом с ником */
export type NickEmblem = 'chevron' | 'blade' | 'diamond' | 'flame' | 'crown' | 'shield'
/** Рамка аватара — в фирменных острых формах */
export type AvatarFrame = 'accent' | 'chevron' | 'blade' | 'facets' | 'gold' | 'double' | 'flame' | 'ice'
/** Узор шапки карточки игрока и страницы профиля (когда нет своего баннера) */
export type CardPattern = 'plain' | 'facets' | 'stripes' | 'chevrons' | 'diamonds'

/** Загруженная картинка из media (POST /media/uploads) — для витрины-галереи */
export interface LookImage {
  fileId: string
  url: string
}

/**
 * Оформление профиля, как в Steam: видно всем, где есть ник или аватар игрока.
 * Хранится в core одним полем (PATCH /users/me { look }) — задача #46; пустое поле — без оформления
 */
export interface ProfileLook {
  nick?: { style: NickStyle; colors: [string, string]; emblem?: NickEmblem; font?: NickFont }
  frame?: AvatarFrame
  /** Шапка карточки и страницы профиля: узор и два цвета */
  card?: { pattern: CardPattern; colors: [string, string] }
  /** Свой статус под ником: «🎯 собираю пати» */
  status?: { emoji?: string; text: string }
  /** Страница профиля /u/:id */
  page?: {
    scene?: GuildScene
    /** Цвет акцентов страницы (#rrggbb) */
    accent?: string
    games?: string[]
    /** Ссылки: Steam, Twitch, YouTube, Telegram, Discord, сайт — только https, до 5 */
    links?: string[]
    /** Галерея скриншотов, до 4 */
    gallery?: LookImage[]
  }
}

/** Мини-приложение «Места»: общий список мест у лички или канала (задача бэкенду #47) */
export type PlaceStatus = 'want' | 'planned' | 'visited'
export type PlaceCategory = 'food' | 'coffee' | 'bar' | 'fun' | 'nature' | 'culture' | 'other'

export interface Place {
  id: Id
  /** Личка или канал, к которому привязан список */
  chatId: Id
  title: string
  address?: string
  category: PlaceCategory
  link?: string
  note?: string
  /** Фото — обычные вложения media (POST /media/uploads) */
  photos: Extract<Attachment, { fileId: string }>[]
  status: PlaceStatus
  /** Оценка 1–5, когда уже сходили */
  rating?: number
  /** Когда идём (ISO), если запланировали */
  plannedAt?: string
  createdBy: Id
  createdAt: string
  updatedAt: string
}

/** Что игрок вводит в форме места; остальное ставит сервер */
export type PlaceInput = Pick<Place, 'title' | 'category' | 'status' | 'photos'> &
  Partial<Pick<Place, 'address' | 'link' | 'note' | 'rating' | 'plannedAt'>>
