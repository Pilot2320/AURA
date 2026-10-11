import type { LiveStream } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setFollow, streamKeys } from '@/entities/stream'
import { Button, toast } from '@/shared/ui'

/** Подписка на ведущего (а не на один эфир): его следующие эфиры попадут в «Подписки» */
export function FollowButton({ stream }: { stream: LiveStream }) {
  const qc = useQueryClient()
  const following = !!stream.following
  const toggle = useMutation({
    mutationFn: () => setFollow(stream.id, !following),
    onSuccess: (state) => {
      qc.setQueryData<LiveStream>(streamKeys.one(stream.id), (cur) =>
        cur ? { ...cur, following: state.following, followerCount: state.followerCount } : cur,
      )
      void qc.invalidateQueries({ queryKey: streamKeys.following })
    },
    onError: () => toast({ tone: 'error', title: 'Не получилось', description: 'Попробуйте ещё раз.' }),
  })
  return (
    <Button
      size="sm"
      variant={following ? 'ghost' : 'secondary'}
      icon={following ? 'check' : 'heart'}
      loading={toggle.isPending}
      aria-pressed={following}
      onClick={() => toggle.mutate()}
    >
      {following ? 'Вы подписаны' : 'Подписаться'}
      {stream.followerCount ? ` · ${stream.followerCount}` : ''}
    </Button>
  )
}
