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
  role?: 'captain' | 'member'
  presence: PresenceStatus
  /** Короткий статус: «Ранкед · 24 мин», «Ищет пати» */
  activity?: string
}

export interface Guild {
  id: Id
  name: string
  short: string
  kind: 'clan' | 'community'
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
      kind: 'image' | 'video'
      fileId: string
      name: string
      url: string
      sizeBytes: number
      contentType: string
    }

export interface Message {
  id: Id
  channelId: Id
  authorId: Id
  text: string
  createdAt: string
  reactions?: Reaction[]
  attachments?: Attachment[]
  /** Сообщение ещё не подтверждено сервером (оптимистичное обновление). Только на клиенте */
  pending?: boolean
  /** Локальный ключ отправки: сохраняется, когда временный id сменяется настоящим, чтобы сообщение
   *  не перерисовывалось заново. Только на клиенте, сервер его не присылает */
  clientKey?: string
}

export interface VoiceSession {
  channelId: Id
  channelName: string
  participantIds: Id[]
  speakingIds: Id[]
  pingMs: number
  activity?: string
}

export interface Tournament {
  id: Id
  guildId: Id
  title: string
  startsAt: string
  teamsRegistered: number
  teamsMax: number
  prize: string
  joined: boolean
}

export interface LiveStream {
  id: Id
  hostId: Id
  title: string
  viewers: number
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
