import { useQuery } from '@tanstack/react-query'
import { streamQueries } from '@/entities/stream'
import { Button, Soon } from '@/shared/ui'
import { FollowButton } from './FollowButton'

/**
 * «Отслеживать» игрока где угодно (карточка игрока, канал). Сервер умеет подписку только через идущий эфир:
 * игрок в эфире — обычная кнопка с числом подписчиков; не в эфире — кнопка неактивна с пометкой «скоро» (#37)
 */
export function FollowChannelButton({ userId, size = 'sm' }: { userId: string; size?: 'sm' | 'md' }) {
  const { data: channel } = useQuery(streamQueries.channel(userId))
  if (channel?.live) return <FollowButton stream={channel.live} size={size} />
  return (
    <Button
      size={size === 'sm' ? 'sm' : undefined}
      variant="ghost"
      icon="heart"
      disabled
      title="Отслеживать игрока вне эфира сервер научится с обновлением"
    >
      Отслеживать <Soon api="POST /users/:id/follow, #37" />
    </Button>
  )
}
