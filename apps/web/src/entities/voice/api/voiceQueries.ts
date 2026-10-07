import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { ApiError, http } from '@/shared/api'

export const voiceKeys = {
  current: ['voice', 'current'] as const,
  rooms: (guildId: string) => ['voice', 'rooms', guildId] as const,
}

export const voiceQueries = {
  /** Голосовой канал, в котором сейчас вы (media) */
  current: () =>
    queryOptions({
      queryKey: voiceKeys.current,
      queryFn: () => http<VoiceSession | null>('/voice/current'),
    }),
  /**
   * Кто в каких голосовых каналах сервера (media). Пока голос в media не подключён (LiveKit),
   * эндпоинта нет — считаем, что в каналах никого.
   */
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
