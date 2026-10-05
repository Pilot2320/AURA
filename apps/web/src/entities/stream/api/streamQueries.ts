import type { LiveStream } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { liveStream } from '@/shared/api/mocks/data'
import { env } from '@/shared/config'

export const streamQueries = {
  featured: (guildId: string) =>
    queryOptions({
      queryKey: ['stream', guildId],
      queryFn: async () =>
        env.mocks('media') ? liveStream : http<LiveStream | null>(`/guilds/${guildId}/streams/featured`),
    }),
}
