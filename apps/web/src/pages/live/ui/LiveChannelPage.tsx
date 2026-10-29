import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useParams } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { streamQueries } from '@/entities/stream'
import { Avatar, Nick, userQueries, useUserMap } from '@/entities/user'
import { FollowChannelButton } from '@/features/stream-follow'
import { Emblem, GlassPanel, Icon, LogoLoader, Soon } from '@/shared/ui'
import './LiveChannelPage.css'

/**
 * Канал ведущего, как на Twitch: идёт эфир — сразу открываем его; нет — шапка канала (баннер, аватар, «о себе»).
 * Подписчики и «Отслеживать» вне эфира — когда сервер научится (#37), пока «скоро»
 */
export function LiveChannelPage() {
  const { userId } = useParams({ from: '/_app/live/u/$userId' })
  const user = useUserMap().get(userId)
  const { data: me } = useQuery(userQueries.me())
  const { data: channel, isLoading, isFetchedAfterMount } = useQuery(streamQueries.channel(userId))
  const own = me?.id === userId
  // В кэше может лежать давно закончившийся эфир — переходим на него только по свежему ответу
  if (channel?.live && isFetchedAfterMount)
    return <Navigate to="/live/$streamId" params={{ streamId: channel.live.id }} replace />
  if (isLoading || !user || (channel?.live && !isFetchedAfterMount)) {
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
        style={{ '--host': user.color } as CSSProperties}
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
          <span>
            подписчики <Soon api="GET /users/:id/stream-channel, #37" />
          </span>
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
      <div className="lchan__empty">
        <Emblem size={96} className="empty-emblem" />
        <b>{own ? 'Вы сейчас не в эфире' : `${user.nickname} сейчас не в эфире`}</b>
        <p>
          {own
            ? 'Начните эфир — его увидят все в «Эфирах», а те, кто вас отслеживает, получат уведомление.'
            : 'Отслеживайте канал — когда начнётся эфир, он появится у вас слева в «Отслеживаемых».'}
        </p>
        <Link to="/live" className="lchan__back">
          ← Все эфиры
        </Link>
      </div>
    </GlassPanel>
  )
}
