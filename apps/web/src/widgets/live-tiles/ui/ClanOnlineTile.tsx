import { useQuery } from '@tanstack/react-query'
import { guildQueries } from '@/entities/guild'
import { Avatar, presenceOrder as order, presenceColor, userQueries } from '@/entities/user'
import { GlassPanel } from '@/shared/ui'

export function ClanOnlineTile({ guildId }: { guildId: string }) {
  const { data: users = [] } = useQuery(userQueries.all())
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const guild = guilds.find((g) => g.id === guildId)
  const online = users
    .filter((u) => u.presence !== 'offline' && u.id !== 'u-max')
    .sort((a, b) => order.indexOf(a.presence) - order.indexOf(b.presence))
  const visible = online.slice(0, 5)
  return (
    <GlassPanel as="section" className="tile tile--fill">
      <div className="tile__head">
        <span className="caps">Клан онлайн</span>
        <span className="tile__muted">
          <b>{online.length}</b> из {guild?.membersTotal}
        </span>
      </div>
      <div className="online">
        {visible.map((u) => (
          <div key={u.id} className="person">
            <Avatar user={u} size={30} />
            <div className="person__n">
              {u.nickname}
              <small data-presence={u.presence}>{u.activity}</small>
            </div>
            <i className="person__st" style={{ background: presenceColor[u.presence] }} />
          </div>
        ))}
      </div>
    </GlassPanel>
  )
}
