import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useMyRole } from '@/entities/guild'
import { tournamentQueries, useCountdown } from '@/entities/tournament'
import { JoinTournamentButton } from '@/features/join-tournament'
import { formatDuration } from '@/shared/lib'
import { GlassPanel, Icon } from '@/shared/ui'

/** Ближайший турнир клана с отсчётом и записью; нет турнира — капитану и офицерам «Создать турнир» */
export function TournamentTile({ guildId }: { guildId: string }) {
  const { data: t } = useQuery(tournamentQueries.upcoming(guildId))
  const left = useCountdown(t?.startsAt)
  const role = useMyRole(guildId)
  if (!t) {
    if (role !== 'captain' && role !== 'officer') return null
    return (
      <GlassPanel as="section" corners className="tile tour tour--empty">
        <div className="tile__head">
          <span className="caps">Турнир</span>
        </div>
        <p className="tour__empty">Ближайших турниров нет.</p>
        <Link to="/g/$guildId/t/new" params={{ guildId }} className="stream__golive">
          <Icon name="plus" size={14} />
          Создать турнир
        </Link>
      </GlassPanel>
    )
  }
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
