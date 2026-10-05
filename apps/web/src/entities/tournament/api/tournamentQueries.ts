import type { Tournament } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { tournament } from '@/shared/api/mocks/data'
import { env } from '@/shared/config'

export const tournamentQueries = {
  upcoming: (guildId: string) =>
    queryOptions({
      queryKey: ['tournament', guildId],
      queryFn: async () =>
        env.mocks('core') ? tournament : http<Tournament | null>(`/guilds/${guildId}/tournaments/upcoming`),
    }),
}
