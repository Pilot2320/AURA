import type { Relationship } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { friendKeys } from '@/entities/friend'
import { ApiError, http } from '@/shared/api'
import { relationships, users } from '@/shared/api/mocks/data'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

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
    mutationFn: async (userId: string) =>
      env.mocks('core') ? delay(250) : http(`/users/me/relationships/${userId}`, { method: 'PUT' }),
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
    mutationFn: async (userId: string) =>
      env.mocks('core') ? delay(250) : http(`/users/me/relationships/${userId}`, { method: 'DELETE' }),
    onMutate: (userId) => optimistic((list) => list.filter((r) => r.userId !== userId))(),
    onError: rollback,
  })

  const add = useMutation({
    mutationFn: async (nickname: string): Promise<Relationship> => {
      if (!env.mocks('core')) {
        return http<Relationship>('/users/me/relationships', {
          method: 'POST',
          body: JSON.stringify({ nickname }),
        })
      }
      await delay(500)
      const user = users.find((u) => u.nickname.toLowerCase() === nickname.toLowerCase())
      if (!user) throw new ApiError(404, 'Игрок с таким ником не найден', 'not_found')
      const current = qc.getQueryData<Relationship[]>(friendKeys.all) ?? relationships
      if (current.some((r) => r.userId === user.id)) {
        throw new ApiError(409, 'Этот игрок уже в списке', 'already_exists')
      }
      return { userId: user.id, status: 'outgoing', since: new Date().toISOString() }
    },
    onSuccess: (rel) => qc.setQueryData<Relationship[]>(friendKeys.all, (old = []) => [...old, rel]),
  })

  return { accept, remove, add }
}
