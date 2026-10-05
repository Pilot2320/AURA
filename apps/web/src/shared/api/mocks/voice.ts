import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { channels, me, voiceRooms, voiceSession } from './data'

/** Состояние голоса на моках: где вы сейчас. Меняется входом и выходом, как это будет делать media */
let current: VoiceSession | null = voiceSession

export const getMockSession = () => current

const roomOf = (channelId: string): VoiceRoom => {
  let room = voiceRooms.find((r) => r.channelId === channelId)
  if (!room) {
    room = { channelId, participantIds: [], mutedIds: [], deafenedIds: [] }
    voiceRooms.push(room)
  }
  return room
}

/** Выйти из текущего канала: убрать себя из комнаты */
export function mockLeaveVoice() {
  if (current) {
    const room = roomOf(current.channelId)
    room.participantIds = room.participantIds.filter((id) => id !== me.id)
  }
  current = null
}

/** Войти в голосовой канал: из прошлого выходим сами */
export function mockJoinVoice(guildId: string, channelId: string): VoiceSession {
  mockLeaveVoice()
  const room = roomOf(channelId)
  room.participantIds = [...room.participantIds, me.id]
  current = {
    ...room,
    guildId,
    channelName: channels.find((c) => c.id === channelId)?.name ?? 'Голосовой канал',
    speakingIds: [],
    pingMs: 18 + Math.round(Math.random() * 20),
  }
  return current
}
