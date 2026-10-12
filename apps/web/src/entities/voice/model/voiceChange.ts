import type { EventPayload, VoiceRoom, VoiceSession } from '@aura/contracts'

type VoiceChange = EventPayload<'voice:changed'>

/** Комната без лишнего guildId из события — в кэше лежат VoiceRoom */
const roomOf = ({ guildId: _, ...room }: VoiceChange): VoiceRoom => room

/** voice:changed → список комнат клана: комната заменяется, пустая (никого нет) — убирается */
export function applyRoomChange(rooms: VoiceRoom[], change: VoiceChange): VoiceRoom[] {
  const rest = rooms.filter((r) => r.channelId !== change.channelId)
  return change.participantIds.length === 0 ? rest : [...rest, roomOf(change)]
}

/** voice:changed → своя сессия: состав, значки и кто показывает экран; чужие каналы не трогаем */
export function applySessionChange(session: VoiceSession, change: VoiceChange): VoiceSession {
  if (session.channelId !== change.channelId) return session
  return {
    ...session,
    participantIds: change.participantIds,
    mutedIds: change.mutedIds,
    deafenedIds: change.deafenedIds,
    streamerId: change.streamerId,
  }
}
