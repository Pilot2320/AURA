import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { guildQueries } from '@/entities/guild'
import { streamQueries } from '@/entities/stream'
import { Avatar, useUserMap } from '@/entities/user'
import { formatCompact } from '@/shared/lib'
import { GlassPanel, Icon } from '@/shared/ui'

/**
 * «Клан в эфире»: кто из участников клана сейчас ведёт эфир — где бы он ни шёл (эфиры живут в разделе
 * «Эфиры», а не в клане, как на Twitch). Клик — на страницу эфира. Список эфиров обновляется сам раз в 30 с
 */
export function StreamTile({ guildId }: { guildId: string }) {
  const { data: live = [] } = useQuery(streamQueries.live())
  const { data: members = [] } = useQuery(guildQueries.members(guildId))
  const users = useUserMap()
  const memberIds = new Set(members.map((m) => m.id))
  const clanLive = live.filter((s) => memberIds.has(s.hostId) || s.guildId === guildId)

  return (
    <GlassPanel as="section" corners className="tile stream" data-idle={clanLive.length === 0 || undefined}>
      <div className="tile__head">
        <span className="caps">Клан в эфире</span>
        {clanLive.length > 0 && <span className="badge-live">{clanLive.length} LIVE</span>}
      </div>
      {clanLive.length === 0 ? (
        <p className="stream__idle">Сейчас никто из клана не в эфире.</p>
      ) : (
        <ul className="stream__list">
          {clanLive.slice(0, 3).map((s) => {
            const host = users.get(s.hostId)
            return (
              <li key={s.id}>
                <Link to="/live/$streamId" params={{ streamId: s.id }} className="stream__item">
                  {host && (
                    <span className="stream__ring">
                      <Avatar user={host} size={30} />
                    </span>
                  )}
                  <span className="stream__who">
                    <b>{host?.nickname ?? 'Ведущий'}</b>
                    <small>{s.title}</small>
                  </span>
                  <span className="stream__viewers">{formatCompact(s.viewers)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <div className="stream__links">
        <Link to="/live/new" search={{ guild: guildId }} className="stream__golive">
          <Icon name="play" size={14} />
          Начать эфир
        </Link>
        <Link to="/live" className="stream__all">
          Все эфиры →
        </Link>
      </div>
    </GlassPanel>
  )
}
