import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { categoryLabel, streamQueries } from '@/entities/stream'
import { Avatar, userQueries, useUserMap } from '@/entities/user'
import { formatCompact } from '@/shared/lib'
import { GlassPanel, Icon } from '@/shared/ui'

/**
 * Эфир клана: идёт — превью с ведущим и зрителями, клик открывает эфир; нет — «Выйти в эфир».
 * Обновляется событием stream:changed (RealtimeSync), без опроса.
 */
export function StreamTile({ guildId }: { guildId: string }) {
  const { data: stream } = useQuery(streamQueries.featured(guildId))
  const { data: me } = useQuery(userQueries.me())
  const host = useUserMap().get(stream?.hostId ?? '')

  if (!stream) {
    return (
      <GlassPanel as="section" corners className="tile stream stream--idle">
        <div className="tile__head">
          <span className="caps">Стрим</span>
        </div>
        <p className="stream__idle">Сейчас в клане никто не в эфире.</p>
        <Link to="/g/$guildId/s/new" params={{ guildId }} className="stream__golive">
          <Icon name="play" size={14} />
          Выйти в эфир
        </Link>
      </GlassPanel>
    )
  }

  const mine = stream.hostId === me?.id
  return (
    <GlassPanel as="section" corners className="tile stream">
      <div className="tile__head">
        <span className="caps">{mine ? 'Вы в эфире' : 'Стрим'}</span>
        <span className="badge-live">LIVE</span>
      </div>
      <Link
        to="/g/$guildId/s/$streamId"
        params={{ guildId, streamId: stream.id }}
        className="stream__screen"
        aria-label={`Смотреть эфир «${stream.title}»`}
      >
        <span className="stream__play" aria-hidden="true">
          <Icon name="play" size={22} />
        </span>
        {stream.category && <span className="stream__cat">{categoryLabel(stream.category)}</span>}
      </Link>
      <div className="stream__row">
        {host && <Avatar user={host} size={24} />}
        <span className="stream__title">
          {host?.nickname} · {stream.title}
        </span>
        <span className="stream__viewers">{formatCompact(stream.viewers)} зрителей</span>
      </div>
    </GlassPanel>
  )
}
