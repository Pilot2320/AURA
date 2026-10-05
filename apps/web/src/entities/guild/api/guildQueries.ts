import type { Guild } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { guilds } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export const guildQueries = {
  list: () =>
    queryOptions({
      queryKey: ['guilds'],
      queryFn: async () => (env.mocks('core') ? mockResponse(guilds) : http<Guild[]>('/guilds')),
    }),
}
