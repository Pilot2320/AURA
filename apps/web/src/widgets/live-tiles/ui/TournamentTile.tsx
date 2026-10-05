import { useQuery } from '@tanstack/react-query'
import { tournamentQueries, useCountdown } from '@/entities/tournament'
import { JoinTournamentButton } from '@/features/join-tournament'
import { formatDuration } from '@/shared/lib'
import { GlassPanel } from '@/shared/ui'

export function TournamentTile({ guildId }: { guildId: string }) {
  const { data: t } = useQuery(tournamentQueries.upcoming(guildId))
  const left = useCountdown(t?.startsAt)
  if (!t) return null
  return (
    <GlassPanel as="section" corners className="tile tour">
      <div className="tile__head">
        <span className="caps">{t.title}</span>
        <span className="tile__muted">
          <b>{t.teamsRegistered}</b>/{t.teamsMax} команд
        </span>
      </div>
      <div className="tour__count">{formatDuration(left)}</div>
      <div className="tour__when">
        до старта ·{' '}
        {new Date(t.startsAt).toLocaleString('ru-RU', {
          weekday: 'long',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </div>
      <div className="tour__foot">
        <span className="tile__muted">
          Приз: <b>{t.prize}</b>
        </span>
        <JoinTournamentButton tournament={t} />
      </div>
    </GlassPanel>
  )
}
