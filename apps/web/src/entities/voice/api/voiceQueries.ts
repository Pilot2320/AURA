import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { channels, voiceRooms } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { getMockSession } from '@/shared/api/mocks/voice'
import { env } from '@/shared/config'

export const voiceKeys = {
  current: ['voice', 'current'] as const,
  rooms: (guildId: string) => ['voice', 'rooms', guildId] as const,
}

export const voiceQueries = {
  /** Голосовой канал, в котором сейчас вы (media) */
  current: () =>
    queryOptions({
      queryKey: voiceKeys.current,
      queryFn: async () =>
        env.mocks('media') ? getMockSession() : http<VoiceSession | null>('/voice/current'),
    }),
  /** Кто в каких голосовых каналах сервера (media) */
  rooms: (guildId: string) =>
    queryOptions({
      queryKey: voiceKeys.rooms(guildId),
      queryFn: async () =>
        env.mocks('media')
          ? mockResponse(
              voiceRooms
                .filter((r) => channels.some((c) => c.id === r.channelId && c.guildId === guildId))
                .map((r) => ({ ...r })),
            )
          : http<VoiceRoom[]>(`/guilds/${guildId}/voice`),
    }),
}
