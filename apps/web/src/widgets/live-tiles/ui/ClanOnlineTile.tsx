import type { GuildRole } from '@aura/contracts'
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

const groups: ReadonlyArray<{ role: GuildRole; title: string }> = [
  { role: 'captain', title: 'Капитан' },
  { role: 'officer', title: 'Офицеры' },
  { role: 'member', title: 'Бойцы' },
]

/** Участники клана по ролям, как в Discord: в каждой роли сверху те, кто в сети, ниже — приглушённо остальные */
export function ClanOnlineTile({ guildId }: { guildId: string }) {
  // Участники этого клана с живым статусом из сокета (раньше считались все игроки платформы)
  const { data: members = [] } = useQuery({ ...guildQueries.members(guildId), select: withLivePresence })
  const online = members.filter((u) => u.presence !== 'offline').length
  const sorted = members.toSorted(
    (a, b) =>
      order.indexOf(a.presence) - order.indexOf(b.presence) ||
      (a.guildNickname ?? a.nickname).localeCompare(b.guildNickname ?? b.nickname, 'ru'),
  )
  return (
    <GlassPanel as="section" className="tile tile--fill">
      <div className="tile__head">
        <span className="caps">Клан онлайн</span>
        <span className="tile__muted">
          <b>{online}</b> из {members.length}
        </span>
      </div>
      <div className="online">
        {groups.map(({ role, title }) => {
          const list = sorted.filter((u) => u.role === role)
          if (list.length === 0) return null
          return (
            <section key={role} className="online__group" aria-label={title}>
              <h4 className="online__role caps">
                {title} — {list.length}
              </h4>
              {list.map((u) => (
                <div key={u.id} className="person" data-offline={u.presence === 'offline' || undefined}>
                  <Avatar user={u} size={30} />
                  <div className="person__n">
                    <span className={isTeam(u) ? 'person__nick dev-nick' : 'person__nick'}>
                      <Nick user={u} name={u.guildNickname} />
                      <DevBadge user={u} compact />
                    </span>
                    {u.activity && <small data-presence={u.presence}>{u.activity}</small>}
                  </div>
                  <i className="person__st" style={{ background: presenceColor[u.presence] }} />
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </GlassPanel>
  )
}
