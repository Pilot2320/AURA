import type { Guild, GuildMember } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { withLocalScene } from '../model/localScenes'

export const guildQueries = {
  list: () =>
    queryOptions({
      queryKey: ['guilds'],
      queryFn: async () => (await http<Guild[]>('/guilds')).map(withLocalScene),
    }),
  /** Участники с ролью в этом клане */
  members: (guildId: string) =>
    queryOptions({
      queryKey: ['guilds', guildId, 'members'],
      queryFn: () => http<GuildMember[]>(`/guilds/${guildId}/members`),
      staleTime: 30_000,
    }),
}
