import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { ApiError, http } from '@/shared/api'

export const voiceKeys = {
  current: ['voice', 'current'] as const,
  dmRooms: ['voice', 'dm-rooms'] as const,
  rooms: (guildId: string) => ['voice', 'rooms', guildId] as const,
}

export const voiceQueries = {
  /** Звонки в личках, где кто-то сейчас есть (media, бэкенд 0.1.8) — для отметки «идёт звонок» */
  dmRooms: () =>
    queryOptions({
      queryKey: voiceKeys.dmRooms,
      queryFn: async () => {
        try {
          return await http<VoiceRoom[]>('/voice/rooms/dm')
        } catch (err) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 501)) return []
          throw err
        }
      },
    }),
  /** Голосовой канал, в котором сейчас вы (media) */
  current: () =>
    queryOptions({
      queryKey: voiceKeys.current,
      queryFn: () => http<VoiceSession | null>('/voice/current'),
    }),
  /** Кто в каких голосовых каналах клана (media); дальше обновляется событием voice:changed. Нет ручки — никого */
  rooms: (guildId: string) =>
    queryOptions({
      queryKey: voiceKeys.rooms(guildId),
      queryFn: async () => {
        try {
          return await http<VoiceRoom[]>(`/guilds/${guildId}/voice`)
        } catch (err) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 501)) return []
          throw err
        }
      },
    }),
}
