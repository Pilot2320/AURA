import type { LiveStream } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const streamQueries = {
  featured: (guildId: string) =>
    queryOptions({
      queryKey: ['stream', guildId],
      queryFn: () => http<LiveStream | null>(`/guilds/${guildId}/streams/featured`),
    }),
}
