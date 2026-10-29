import type { LiveStream } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { categoryLabel, streamQueries } from '@/entities/stream'
import { Avatar, Nick, useUserMap } from '@/entities/user'
import { formatCompact } from '@/shared/lib'
import { GlassPanel, Icon, Soon } from '@/shared/ui'
import './LiveSidebar.css'

function ChannelRow({ stream }: { stream: LiveStream }) {
  const host = useUserMap().get(stream.hostId)
  return (
    <li>
      <Link to="/live/$streamId" params={{ streamId: stream.id }} className="lside__row">
        {host && (
          <span className="lside__avatar">
            <Avatar user={host} size={32} />
          </span>
        )}
        <span className="lside__who">
          <b>{host ? <Nick user={host} /> : 'Ведущий'}</b>
          <small>{categoryLabel(stream.category) ?? stream.title}</small>
        </span>
        <span className="lside__viewers" title={`${stream.viewers} зрителей`}>
          <i aria-hidden="true" />
          {formatCompact(stream.viewers)}
        </span>
      </Link>
    </li>
  )
}

/**
 * Левая колонка раздела «Эфиры», как на Twitch: кто из отслеживаемых сейчас в эфире, ниже — самые
 * смотримые из остальных. Списки обновляются сами (раз в 30–60 с) и по stream:changed / stream:live
 */
export function LiveSidebar() {
  const { data: following = [] } = useQuery({ ...streamQueries.following(), refetchInterval: 60_000 })
  const { data: live = [] } = useQuery(streamQueries.live())
  const followed = new Set(following.map((s) => s.id))
  const recommended = live.filter((s) => !followed.has(s.id)).slice(0, 8)

  return (
    <GlassPanel as="aside" className="lside" aria-label="Каналы">
      <Link to="/live/new" className="lside__golive">
        <Icon name="play" size={14} />
        Начать эфир
      </Link>
      <section aria-labelledby="lside-following">
        <h2 id="lside-following" className="caps lside__title">
          Отслеживаемые
        </h2>
        {following.length > 0 ? (
          <ul className="lside__list">
            {following.map((s) => (
              <ChannelRow key={s.id} stream={s} />
            ))}
          </ul>
        ) : (
          <p className="lside__empty">Сейчас никто из отслеживаемых не в эфире.</p>
        )}
        <p className="lside__empty lside__soon">
          Отслеживаемые вне эфира <Soon api="GET /me/following, #37" />
        </p>
      </section>
      {recommended.length > 0 && (
        <section aria-labelledby="lside-recommended">
          <h2 id="lside-recommended" className="caps lside__title">
            Рекомендуем
          </h2>
          <ul className="lside__list">
            {recommended.map((s) => (
              <ChannelRow key={s.id} stream={s} />
            ))}
          </ul>
        </section>
      )}
    </GlassPanel>
  )
}
