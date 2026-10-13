import type {
  Guild,
  Id,
  LiveStream,
  Message,
  PresenceStatus,
  Reaction,
  Tournament,
  VoiceRoom,
} from './domain'

/**
 * Real-time события, которые приходят из messaging-сервиса (Phoenix Channels).
 * Имя события = топик + действие. Добавляя новое событие, расширяйте union ниже —
 * TypeScript подскажет все места, где его нужно обработать.
 */
export type RealtimeEvent =
  | { type: 'message:created'; payload: Message }
  | { type: 'message:updated'; payload: Message }
  | { type: 'message:deleted'; payload: { id: Id; channelId: Id } }
  | {
      type: 'reaction:changed'
      payload: {
        messageId: Id
        channelId: Id
        key: Reaction['key']
        count: number
        userId: Id
        reacted: boolean
      }
    }
  | { type: 'typing:started'; payload: { channelId: Id; userId: Id } }
  | { type: 'typing:stopped'; payload: { channelId: Id; userId: Id } }
  | { type: 'presence:changed'; payload: { userId: Id; presence: PresenceStatus; activity?: string } }
  | { type: 'voice:speaking'; payload: { channelId: Id; userId: Id; speaking: boolean } }
  | { type: 'read:changed'; payload: { channelId: Id; lastReadMessageId: Id } }
  | { type: 'voice:changed'; payload: VoiceRoom & { guildId: Id } }
  | { type: 'stream:changed'; payload: LiveStream }
  /** Тот, на кого вы подписаны, начал эфир — в user:<id> (бэкенд, задача про эфиры без клана) */
  | { type: 'stream:live'; payload: LiveStream }
  | { type: 'call:ringing'; payload: { channelId: Id; callerId: Id } }
  | { type: 'call:ended'; payload: { channelId: Id } }
  | { type: 'guild:updated'; payload: Guild }
  | { type: 'tournament:changed'; payload: Tournament }

export type RealtimeEventType = RealtimeEvent['type']
export type EventPayload<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>['payload']
