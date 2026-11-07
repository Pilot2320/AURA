import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useParams } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { streamQueries } from '@/entities/stream'
import { Avatar, Nick, userQueries, useUserMap } from '@/entities/user'
import { FollowChannelButton } from '@/features/stream-follow'
import { Button, Emblem, GlassPanel, Icon, LogoLoader } from '@/shared/ui'
import './LiveChannelPage.css'

/**
 * Канал ведущего, как на Twitch: идёт эфир — сразу открываем его; нет — шапка канала (баннер, аватар, «о себе»).
 * Подписчики и подписка доступны и вне эфира.
 */
export function LiveChannelPage() {
  const { userId } = useParams({ from: '/_app/live/u/$userId' })
  const users = useUserMap()
  const { data: me } = useQuery(userQueries.me())
  const profileQuery = useQuery({
    ...userQueries.one(userId),
    enabled: !users.has(userId) && me?.id !== userId,
  })
  const user = me?.id === userId ? me : (users.get(userId) ?? profileQuery.data)
  const channelQuery = useQuery(streamQueries.channel(userId))
  const { data: channel, isFetchedAfterMount } = channelQuery
  const own = me?.id === userId
  // В кэше может лежать давно закончившийся эфир — переходим на него только по свежему ответу
  if (channel?.live && isFetchedAfterMount)
    return <Navigate to="/live/$streamId" params={{ streamId: channel.live.id }} replace />
  if (channelQuery.isError || (!user && profileQuery.isError)) {
    return (
      <GlassPanel as="main" variant="dense" className="lchan">
        <div className="lchan__empty" role="alert">
          <b>Не удалось открыть канал</b>
          <p>Канал недоступен или данные не удалось загрузить.</p>
          <Button
            loading={channelQuery.isFetching || profileQuery.isFetching}
            onClick={() => {
              void channelQuery.refetch()
              void profileQuery.refetch()
            }}
          >
            Повторить загрузку
          </Button>
          <Link to="/live" className="lchan__back">
            Все эфиры
          </Link>
        </div>
      </GlassPanel>
    )
  }
  if (channelQuery.isPending || !user || (channel?.live && !isFetchedAfterMount)) {
    return (
      <GlassPanel as="main" variant="dense" className="lchan" aria-busy="true">
        <LogoLoader label="Открываем канал" size={120} />
      </GlassPanel>
    )
  }

  return (
    <GlassPanel as="main" variant="dense" className="lchan">
      <header
        className="lchan__banner"
        style={{ '--host': 'var(--accent)' } as CSSProperties}
        data-image={user.bannerUrl ? true : undefined}
      >
        {user.bannerUrl && <img src={user.bannerUrl} alt="" draggable={false} />}
        <span className="lchan__offline">Не в эфире</span>
      </header>
      <div className="lchan__head">
        <span className="lchan__avatar">
          <Avatar user={user} size={88} />
        </span>
        <div className="lchan__who">
          <h1>
            <Nick user={user} />
          </h1>
          <span>Подписчики · {channel?.followerCount ?? 0}</span>
        </div>
        {own ? (
          <Link to="/live/new" className="lchan__golive">
            <Icon name="play" size={14} />
            Начать эфир
          </Link>
        ) : (
          <FollowChannelButton userId={userId} size="md" />
        )}
      </div>
      {user.bio && <p className="lchan__bio">{user.bio}</p>}
      <Followers userId={userId} />
      <div className="lchan__empty">
        <Emblem size={96} className="empty-emblem" />
        <b>{own ? 'Канал сейчас не в эфире' : `${user.nickname} сейчас не в эфире`}</b>
        <p>
          {own
            ? 'Трансляция появится в разделе «Эфиры». Подписчики получат уведомление.'
            : 'Подписка добавит новые эфиры в список «Отслеживаемые».'}
        </p>
        <Link to="/live" className="lchan__back">
          ← Все эфиры
        </Link>
      </div>
    </GlassPanel>
  )
}

function Followers({ userId }: { userId: string }) {
  const followersQuery = useQuery(streamQueries.followers(userId))
  const { data: list = [] } = followersQuery
  const users = useUserMap(list.map((f) => f.userId))
  return (
    <details className="lchan__followers">
      <summary>Подписчики · {list.length}</summary>
      {followersQuery.isPending && <p role="status">Загрузка подписчиков…</p>}
      {followersQuery.isError && (
        <div role="alert">
          <p>Не удалось загрузить подписчиков.</p>
          <Button size="sm" loading={followersQuery.isFetching} onClick={() => void followersQuery.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      {followersQuery.isSuccess && list.length === 0 && <p>Пока нет подписчиков.</p>}
      {list.length > 0 && (
        <ul>
          {list.map((f) => {
            const user = users.get(f.userId)
            return (
              <li key={f.userId}>
                <Link to="/u/$userId" params={{ userId: f.userId }}>
                  {user ? <Nick user={user} /> : 'Игрок'}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </details>
  )
}
