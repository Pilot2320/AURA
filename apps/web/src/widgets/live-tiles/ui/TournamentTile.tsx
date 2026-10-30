import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useMyRole } from '@/entities/guild'
import { tournamentQueries, tournamentStatus, useCountdown } from '@/entities/tournament'
import { JoinTournamentButton } from '@/features/join-tournament'
import { TournamentManage } from '@/features/manage-tournament'
import { formatDuration } from '@/shared/lib'
import { GlassPanel, Icon } from '@/shared/ui'

/**
 * Ближайший турнир клана с отсчётом и записью; уже начался — «Идёт». Капитану и офицерам — шестерёнка
 * (завершить, отменить), а когда турнира нет — «Создать турнир»
 */
export function TournamentTile({ guildId }: { guildId: string }) {
  const { data: t } = useQuery(tournamentQueries.upcoming(guildId))
  const left = useCountdown(t?.startsAt)
  const role = useMyRole(guildId)
  const manager = role === 'captain' || role === 'officer'
  if (!t) {
    if (!manager) return null
    return (
      <GlassPanel as="section" corners className="tile tour tour--empty">
        <div className="tile__head">
          <span className="caps">Турнир</span>
        </div>
        <p className="tour__empty">Ближайших турниров нет.</p>
        <Link to="/g/$guildId/t/new" params={{ guildId }} className="tile__action">
          <Icon name="plus" size={14} />
          Создать турнир
        </Link>
      </GlassPanel>
    )
  }
  const status = tournamentStatus(t)
  const live = status === 'live' || (status === 'scheduled' && left <= 0)
  const when = new Date(t.startsAt).toLocaleString('ru-RU', {
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
  return (
    <GlassPanel as="section" corners className="tile tour" data-live={live || undefined}>
      <div className="tile__head">
        <span className="caps tour__title">{t.title}</span>
        <span className="tile__muted">
          <b>{t.teamsRegistered}</b>/{t.teamsMax} команд
        </span>
        {manager && <TournamentManage tournament={t} live={live} />}
      </div>
      {live ? (
        <div className="tour__count tour__live">
          <span className="badge-live">LIVE</span> Идёт
        </div>
      ) : (
        <div className="tour__count">{formatDuration(left)}</div>
      )}
      <div className="tour__when">{live ? `начался · ${when}` : `до старта · ${when}`}</div>
      <div className="tour__foot">
        <span className="tile__muted">
          Приз: <b>{t.prize}</b>
          {(t.auronPrize ?? 0) > 0 && <span> · {t.auronPrize?.toLocaleString('ru-RU')} Ауронов</span>}
        </span>
        {!live && <JoinTournamentButton tournament={t} />}
      </div>
    </GlassPanel>
  )
}
