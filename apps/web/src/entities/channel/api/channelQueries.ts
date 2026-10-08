import type { Channel } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const channelQueries = {
  byGuild: (guildId: string) =>
    queryOptions({
      queryKey: ['channels', guildId],
      queryFn: () => http<Channel[]>(`/guilds/${guildId}/channels`),
    }),
}
