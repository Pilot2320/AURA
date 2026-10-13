import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useParams } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { setChannelFollow, streamKeys, streamQueries } from '@/entities/stream'
import { Avatar, userQueries, useUserMap } from '@/entities/user'
import { ApiError } from '@/shared/api'
import { formatCompact } from '@/shared/lib'
import { Button, Emblem, GlassPanel, Icon, LogoLoader, toast } from '@/shared/ui'
import './LiveChannelPage.css'

/**
 * Канал ведущего, как на Twitch: идёт эфир — сразу открываем его; нет — шапка канала (баннер, аватар,
 * подписчики), «Отслеживать» и когда он был в эфире
 */
export function LiveChannelPage() {
  const { userId } = useParams({ from: '/_app/live/u/$userId' })
  const qc = useQueryClient()
  const user = useUserMap().get(userId)
  const { data: me } = useQuery(userQueries.me())
  const { data: channel, isLoading, isFetchedAfterMount } = useQuery(streamQueries.channel(userId))
  const own = me?.id === userId
  const follow = useMutation({
    mutationFn: () => setChannelFollow(userId, !channel?.following),
    onSuccess: (state) => {
      qc.setQueryData(streamKeys.channel(userId), { ...channel, ...state, live: channel?.live ?? null })
      void qc.invalidateQueries({ queryKey: streamKeys.following })
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Не получилось',
        description:
          err instanceof ApiError && (err.status === 404 || err.status === 405)
            ? 'Отслеживать канал вне эфира сервер научится с обновлением. Сейчас — кнопкой на странице эфира.'
            : 'Попробуйте ещё раз.',
      }),
  })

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
          <h1>{user.nickname}</h1>
          <span>
            {channel?.partial
              ? 'канал'
              : `${formatCompact(channel?.followerCount ?? 0)} ${plural(channel?.followerCount ?? 0)}`}
          </span>
        </div>
        {own ? (
          <Link to="/live/new" className="lchan__golive">
            <Icon name="play" size={14} />
            Начать эфир
          </Link>
        ) : (
          <Button
            variant={channel?.following ? 'ghost' : 'primary'}
            icon={channel?.following ? 'check' : 'heart'}
            loading={follow.isPending}
            aria-pressed={!!channel?.following}
            data-active
            onClick={() => follow.mutate()}
          >
            {channel?.following ? 'Отслеживаете' : 'Отслеживать'}
          </Button>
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

/** «1 подписчик», «3 подписчика», «12 подписчиков» */
function plural(n: number) {
  const d = n % 10
  const dd = n % 100
  if (d === 1 && dd !== 11) return 'подписчик'
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'подписчика'
  return 'подписчиков'
}
