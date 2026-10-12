import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { friendQueries } from '@/entities/friend'
import { streamQueries } from '@/entities/stream'
import { Avatar, presenceOrder, useUserMap } from '@/entities/user'
import { GlassPanel } from '@/shared/ui'
import './NowPlaying.css'

/**
 * Эфиры тех, на кого вы подписаны (GET /me/following/streams): ведущий может быть в любом клане,
 * поэтому событий сокета на всех нет — список обновляется раз в минуту и при stream:changed своих кланов
 */
function FollowingStreams() {
  const { data: streams = [] } = useQuery({ ...streamQueries.following(), refetchInterval: 60_000 })
  const users = useUserMap()
  const live = streams.filter((s) => s.guildId)
  if (live.length === 0) return null
  return (
    <section className="now__section" aria-label="Подписки в эфире">
      <div className="now__head">
        <span className="caps">Подписки в эфире</span>
        <span className="now__count">{live.length}</span>
      </div>
      <ul className="now__list">
        {live.map((s) => {
          const host = users.get(s.hostId)
          return (
            <li key={s.id}>
              <Link
                to="/g/$guildId/s/$streamId"
                params={{ guildId: s.guildId ?? '', streamId: s.id }}
                className="now__item now__item--link"
              >
                {host && <Avatar user={host} size={42} presence="streaming" />}
                <div className="now__text">
                  <b>{host?.nickname ?? 'Ведущий'}</b>
                  <small data-presence="streaming">{s.title}</small>
                </div>
                <span className="badge-live">LIVE</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Правая колонка главной: эфиры подписок и кто из друзей сейчас в игре или стримит */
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
      <FollowingStreams />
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
