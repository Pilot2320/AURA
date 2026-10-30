import type {
  Channel,
  DirectChannel,
  Guild,
  GuildRole,
  Id,
  LiveStream,
  Message,
  Place,
  PresenceStatus,
  Reaction,
  RelationshipStatus,
  Tournament,
  VoiceRoom,
} from './domain'

/**
 * Real-time события, которые приходят из messaging-сервиса (Phoenix Channels).
 * Имя события = топик + действие. Добавляя новое событие, расширяйте union ниже —
 * TypeScript подскажет все места, где его нужно обработать.
 */
export type RealtimeEvent =
  | { type: 'place:changed'; payload: { place: Place } | { deleted: Id; chatId: Id } }
  | { type: 'place:reminder'; payload: { place: Place; minutes: number; guildId?: Id | null; dmUserId?: Id } }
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
  /*
   * Ниже — события задачи #43 (бэкенд): маленькие, «что и где изменилось», подробности фронт перезапрашивает сам.
   * Фронт слушает их с 2.8.0; пока сервер их не шлёт, списки страхует перезапрос (см. app/providers/RealtimeSync).
   */
  /** Канал создан в клане — guild:<id> */
  | { type: 'channel:created'; payload: { id: Id; guildId: Id; kind: Channel['kind'] } }
  /** Канал удалён — guild:<id> */
  | { type: 'channel:deleted'; payload: { id: Id; guildId: Id } }
  /** Вступил, сменилась роль (role) или вышел/исключён (role: null) — guild:<id>; исключённому ещё и user:<id> */
  | { type: 'member:changed'; payload: { guildId: Id; userId: Id; role: GuildRole | null } }
  /** Клан удалён — guild:<id> */
  | { type: 'guild:deleted'; payload: { guildId: Id } }
  /** Игрок сменил ник, аватар, цвет, «о себе» — в кланах игрока и его собеседникам (без почты!) */
  | { type: 'user:updated'; payload: { userId: Id } }
  /** С вами начали новую личку — user:<id>; userId в переписке — тот, кто её открыл */
  | { type: 'dm:created'; payload: DirectChannel }
  /** Заявка, принятие, удаление из друзей, блокировка — user:<id>; status: null — отношений больше нет */
  | { type: 'relationship:changed'; payload: { userId: Id; status: RelationshipStatus | null } }

export type RealtimeEventType = RealtimeEvent['type']
export type EventPayload<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>['payload']
