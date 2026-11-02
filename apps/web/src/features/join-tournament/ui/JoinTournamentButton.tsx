import type { Tournament } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setTournamentJoined, tournamentKeys } from '@/entities/tournament'
import { ApiError } from '@/shared/api'
import { Button, toast } from '@/shared/ui'

/** «Участвовать» записывает в турнир на сервере; записавшийся может отменить запись */
export function JoinTournamentButton({ tournament }: { tournament: Tournament }) {
  const qc = useQueryClient()
  const full = tournament.teamsRegistered >= tournament.teamsMax
  const toggle = useMutation({
    mutationFn: () => setTournamentJoined(tournament.id, !tournament.joined),
    onSuccess: (t) => qc.setQueryData(tournamentKeys.upcoming(tournament.guildId), t),
    onError: (err) => {
      void qc.invalidateQueries({ queryKey: tournamentKeys.upcoming(tournament.guildId) })
      toast({
        tone: 'error',
        title: tournament.joined ? 'Запись не отменена' : 'Не удалось записаться',
        description:
          err instanceof ApiError && err.status === 409
            ? 'Запись на турнир уже закрыта или мест больше нет.'
            : 'Попробуйте ещё раз.',
      })
    },
  })
  if (tournament.joined) {
    return (
      <Button
        variant="ghost"
        loading={toggle.isPending}
        onClick={() => toggle.mutate()}
        title="Отменить запись"
      >
        Вы в сетке · отменить
      </Button>
    )
  }
  return (
    <Button variant="primary" loading={toggle.isPending} disabled={full} onClick={() => toggle.mutate()}>
      {full ? 'Мест нет' : 'Участвовать'}
    </Button>
  )
}
