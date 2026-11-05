import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { setHostFollow, streamKeys, streamQueries } from '@/entities/stream'
import { Button, toast } from '@/shared/ui'

/** Подписка на игрока, независимо от того, идёт ли сейчас его эфир. */
export function FollowChannelButton({ userId, size = 'sm' }: { userId: string; size?: 'sm' | 'md' }) {
  const { data: channel } = useQuery(streamQueries.channel(userId))
  const qc = useQueryClient()
  const toggle = useMutation({
    mutationFn: () => setHostFollow(userId, !channel?.following),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: streamKeys.all })
    },
    onError: () => toast({ tone: 'error', title: 'Не удалось изменить подписку' }),
  })
  return (
    <Button
      size={size === 'sm' ? 'sm' : undefined}
      variant="ghost"
      icon="heart"
      loading={toggle.isPending}
      disabled={!channel}
      aria-pressed={channel?.following}
      onClick={() => toggle.mutate()}
    >
      {channel?.following ? 'Не отслеживать' : 'Отслеживать'}
      {channel?.followerCount ? ` · ${channel.followerCount}` : ''}
    </Button>
  )
}
