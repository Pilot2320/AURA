import type { Relationship } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { friendKeys } from '@/entities/friend'
import { http } from '@/shared/api'

/**
 * Действия с друзьями и заявками. Список меняется сразу (оптимистично), при ошибке откатывается.
 * API — core: /users/me/relationships.
 */
export function useFriendActions() {
  const qc = useQueryClient()

  const optimistic = (change: (list: Relationship[]) => Relationship[]) => async () => {
    await qc.cancelQueries({ queryKey: friendKeys.all })
    const before = qc.getQueryData<Relationship[]>(friendKeys.all)
    qc.setQueryData<Relationship[]>(friendKeys.all, (old = []) => change(old))
    return { before }
  }
  const rollback = (_e: unknown, _v: unknown, ctx?: { before?: Relationship[] }) =>
    ctx?.before && qc.setQueryData(friendKeys.all, ctx.before)

  const accept = useMutation({
    mutationFn: (userId: string) => http(`/users/me/relationships/${userId}`, { method: 'PUT' }),
    onMutate: (userId) =>
      optimistic((list) =>
        list.map((r) =>
          r.userId === userId ? { ...r, status: 'friend' as const, since: new Date().toISOString() } : r,
        ),
      )(),
    onError: rollback,
  })

  /** Отклонить входящую, отменить исходящую или удалить из друзей — на бэке одно и то же */
  const remove = useMutation({
    mutationFn: (userId: string) => http(`/users/me/relationships/${userId}`, { method: 'DELETE' }),
    onMutate: (userId) => optimistic((list) => list.filter((r) => r.userId !== userId))(),
    onError: rollback,
  })

  const add = useMutation({
    mutationFn: (nickname: string) =>
      http<Relationship>('/users/me/relationships', {
        method: 'POST',
        body: JSON.stringify({ nickname }),
      }),
    onSuccess: (rel) => qc.setQueryData<Relationship[]>(friendKeys.all, (old = []) => [...old, rel]),
  })

  return { accept, remove, add }
}
