import type { PresenceStatus } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { guildQueries } from '@/entities/guild'
import { Avatar, userQueries } from '@/entities/user'
import { GlassPanel } from '@/shared/ui'

const presenceColor: Record<PresenceStatus, string> = {
  online: 'var(--success)',
  'in-game': 'var(--accent)',
  streaming: 'var(--danger)',
  dnd: 'var(--danger)',
  offline: 'var(--text-muted)',
}
const order: PresenceStatus[] = ['streaming', 'in-game', 'online', 'dnd', 'offline']

export function ClanOnlineTile({ guildId }: { guildId: string }) {
  const { data: users = [] } = useQuery(userQueries.all())
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const guild = guilds.find((g) => g.id === guildId)
  const visible = users
    .filter((u) => u.presence !== 'offline' && u.id !== 'u-max')
    .sort((a, b) => order.indexOf(a.presence) - order.indexOf(b.presence))
    .slice(0, 5)
  return (
    <GlassPanel as="section" className="tile tile--fill">
      <div className="tile__head">
        <span className="caps">Клан онлайн</span>
        <span className="tile__muted">
          <b>{guild?.membersOnline}</b> из {guild?.membersTotal}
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
