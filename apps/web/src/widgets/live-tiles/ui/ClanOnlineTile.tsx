import { useQuery } from '@tanstack/react-query'
import { guildQueries } from '@/entities/guild'
import {
  Avatar,
  DevBadge,
  isTeam,
  Nick,
  presenceOrder as order,
  presenceColor,
  withLivePresence,
} from '@/entities/user'
import { GlassPanel } from '@/shared/ui'

export function ClanOnlineTile({ guildId }: { guildId: string }) {
  // Участники этого клана с живым статусом из сокета (раньше считались все игроки платформы)
  const { data: members = [] } = useQuery({ ...guildQueries.members(guildId), select: withLivePresence })
  const online = members
    .filter((u) => u.presence !== 'offline')
    .sort((a, b) => order.indexOf(a.presence) - order.indexOf(b.presence))
  const visible = online.slice(0, 5)
  return (
    <GlassPanel as="section" className="tile tile--fill">
      <div className="tile__head">
        <span className="caps">Клан онлайн</span>
        <span className="tile__muted">
          <b>{online.length}</b> из {members.length}
        </span>
      </div>
      <div className="online">
        {visible.map((u) => (
          <div key={u.id} className="person">
            <Avatar user={u} size={30} />
            <div className="person__n">
              <span className={isTeam(u) ? 'person__nick dev-nick' : 'person__nick'}>
                <Nick user={u} />
                <DevBadge user={u} compact />
              </span>
              <small data-presence={u.presence}>{u.activity}</small>
            </div>
            <i className="person__st" style={{ background: presenceColor[u.presence] }} />
          </div>
        ))}
      </div>
    </GlassPanel>
  )
}
