import type { LiveStream } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setFollow, streamKeys } from '@/entities/stream'
import { Button, toast } from '@/shared/ui'

/** «Отслеживать» ведущего (а не один эфир), как на Twitch: его следующие эфиры — слева в «Отслеживаемых» */
export function FollowButton({ stream, size = 'sm' }: { stream: LiveStream; size?: 'sm' | 'md' }) {
  const qc = useQueryClient()
  const following = !!stream.following
  const toggle = useMutation({
    mutationFn: () => setFollow(stream.id, !following),
    onSuccess: (state) => {
      qc.setQueryData<LiveStream>(streamKeys.one(stream.id), (cur) =>
        cur ? { ...cur, following: state.following, followerCount: state.followerCount } : cur,
      )
      void qc.invalidateQueries({ queryKey: streamKeys.following })
      void qc.invalidateQueries({ queryKey: streamKeys.followedChannels })
      void qc.invalidateQueries({ queryKey: streamKeys.channel(stream.hostId) })
    },
    onError: () => toast({ tone: 'error', title: 'Не получилось', description: 'Можно повторить попытку.' }),
  })
  return (
    <Button
      size={size === 'sm' ? 'sm' : undefined}
      variant={following ? 'ghost' : 'secondary'}
      icon={following ? 'check' : 'heart'}
      loading={toggle.isPending}
      aria-pressed={following}
      data-active
      onClick={() => toggle.mutate()}
    >
      {following ? 'Не отслеживать' : 'Отслеживать'}
      {stream.followerCount ? ` · ${stream.followerCount}` : ''}
    </Button>
  )
}
