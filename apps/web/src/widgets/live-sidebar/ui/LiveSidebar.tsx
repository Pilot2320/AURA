import type { LiveStream } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { categoryLabel, streamQueries } from '@/entities/stream'
import { Avatar, Nick, useUserMap } from '@/entities/user'
import { formatCompact } from '@/shared/lib'
import { Button, GlassPanel, Icon } from '@/shared/ui'
import './LiveSidebar.css'

function ChannelRow({ stream }: { stream: LiveStream }) {
  const host = useUserMap([stream.hostId]).get(stream.hostId)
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
  const channelsQuery = useQuery(streamQueries.followedChannels())
  const { data: channels = [] } = channelsQuery
  const offline = channels.filter((c) => !c.live)
  const followingQuery = useQuery({ ...streamQueries.following(), refetchInterval: 60_000 })
  const { data: following = [] } = followingQuery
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
        ) : followingQuery.isSuccess ? (
          <p className="lside__empty">Сейчас никто из отслеживаемых не в эфире.</p>
        ) : null}
        {(followingQuery.isPending || channelsQuery.isPending) && (
          <p className="lside__empty" role="status">
            Загрузка подписок…
          </p>
        )}
        {(followingQuery.isError || channelsQuery.isError) && (
          <div className="lside__empty" role="alert">
            <p>Не удалось загрузить подписки.</p>
            <Button
              size="sm"
              variant="ghost"
              loading={followingQuery.isFetching || channelsQuery.isFetching}
              onClick={() => {
                void followingQuery.refetch()
                void channelsQuery.refetch()
              }}
            >
              Повторить
            </Button>
          </div>
        )}
        <ul className="lside__list">
          {offline.map((c) => (
            <OfflineRow key={c.userId} userId={c.userId} />
          ))}
        </ul>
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

function OfflineRow({ userId }: { userId: string }) {
  const user = useUserMap([userId]).get(userId)
  return (
    <li>
      <Link to="/live/u/$userId" params={{ userId }} className="lside__row">
        {user && <Avatar user={user} size={32} />}
        <span className="lside__who">
          <b>{user ? <Nick user={user} /> : 'Игрок'}</b>
          <small>Не в эфире</small>
        </span>
      </Link>
    </li>
  )
}
