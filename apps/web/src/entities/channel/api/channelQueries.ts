import type { Channel } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { channels } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export const channelQueries = {
  byGuild: (guildId: string) =>
    queryOptions({
      queryKey: ['channels', guildId],
      queryFn: async () =>
        env.mocks('core')
          ? mockResponse(channels.filter((c) => c.guildId === guildId))
          : http<Channel[]>(`/guilds/${guildId}/channels`),
    }),
}
