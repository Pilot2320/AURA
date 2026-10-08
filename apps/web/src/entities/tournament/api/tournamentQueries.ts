import type { Tournament } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const tournamentQueries = {
  upcoming: (guildId: string) =>
    queryOptions({
      queryKey: ['tournament', guildId],
      queryFn: () => http<Tournament | null>(`/guilds/${guildId}/tournaments/upcoming`),
    }),
}
