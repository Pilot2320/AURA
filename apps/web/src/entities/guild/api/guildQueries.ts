import type { Guild } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const guildQueries = {
  list: () =>
    queryOptions({
      queryKey: ['guilds'],
      queryFn: () => http<Guild[]>('/guilds'),
    }),
}
