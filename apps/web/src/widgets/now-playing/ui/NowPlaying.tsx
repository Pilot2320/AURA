import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { friendQueries } from '@/entities/friend'
import { Avatar, presenceOrder, useUserMap } from '@/entities/user'
import { GlassPanel } from '@/shared/ui'
import './NowPlaying.css'

/** Правая колонка главной: кто из друзей сейчас в игре или стримит */
export function NowPlaying() {
  const { data: relationships = [] } = useQuery(friendQueries.all())
  const users = useUserMap()
  const active = relationships
    .filter((r) => r.status === 'friend')
    .map((r) => users.get(r.userId))
    .filter((u): u is User => !!u && (u.presence === 'in-game' || u.presence === 'streaming'))
    .toSorted((a, b) => presenceOrder.indexOf(a.presence) - presenceOrder.indexOf(b.presence))

  return (
    <GlassPanel as="aside" corners className="now" aria-label="Сейчас играют">
      <div className="now__head">
        <span className="caps">Сейчас играют</span>
        <span className="now__count">{active.length}</span>
      </div>
      {active.length === 0 ? (
        <p className="now__empty">
          Друзья пока не в игре. Как только кто-то запустит матч, он появится здесь.
        </p>
      ) : (
        <ul className="now__list">
          {active.map((u) => (
            <li key={u.id} className="now__item">
              <Avatar user={u} size={42} presence={u.presence} />
              <div className="now__text">
                <b>{u.nickname}</b>
                <small data-presence={u.presence}>{u.activity}</small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </GlassPanel>
  )
}
