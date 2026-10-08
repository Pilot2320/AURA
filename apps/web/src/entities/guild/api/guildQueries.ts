import type { Guild } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { withLocalScene } from '../model/localScenes'

export const guildQueries = {
  list: () =>
    queryOptions({
      queryKey: ['guilds'],
      queryFn: async () => (await http<Guild[]>('/guilds')).map(withLocalScene),
    }),
}
