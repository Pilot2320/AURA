import type { Tournament } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { tournamentQueries } from '@/entities/tournament'
import { Button } from '@/shared/ui'

export function JoinTournamentButton({ tournament }: { tournament: Tournament }) {
  const qc = useQueryClient()
  const join = useMutation({
    mutationFn: async () => ({
      ...tournament,
      joined: true,
      teamsRegistered: tournament.teamsRegistered + 1,
    }),
    onSuccess: (t) => qc.setQueryData(tournamentQueries.upcoming(tournament.guildId).queryKey, t),
  })
  return (
    <Button
      variant="primary"
      chamfer
      disabled={tournament.joined || join.isPending}
      onClick={() => join.mutate()}
    >
      {tournament.joined ? 'Вы в сетке' : 'Участвовать'}
    </Button>
  )
}
