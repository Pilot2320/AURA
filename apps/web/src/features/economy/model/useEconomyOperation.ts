import type { EconomyAction, EconomyIntent, User } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  beginIntent,
  completeIntent,
  definitiveRejection,
  economyKeys,
  sendEconomyIntent,
} from '@/entities/economy'
import { useSession } from '@/entities/session'
import { userQueries } from '@/entities/user'
import { ApiError } from '@/shared/api'
import { toast } from '@/shared/ui'

export function useEconomyOperation() {
  const qc = useQueryClient()
  const mutation = useMutation({
    retry: false,
    mutationFn: async (intent: EconomyIntent) => {
      if (useSession.getState().user?.id !== intent.accountId)
        throw new ApiError(401, 'Войдите в исходный аккаунт, чтобы проверить операцию.', 'account_changed')
      return sendEconomyIntent(intent)
    },
    onSuccess: (result, intent) => {
      if (useSession.getState().user?.id !== intent.accountId) return
      if (result.user) {
        const user = result.user
        qc.setQueryData(userQueries.me().queryKey, user)
        qc.setQueryData(userQueries.one(user.id).queryKey, user)
        qc.setQueryData<User[]>(userQueries.all().queryKey, (old) =>
          old?.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
        )
        useSession.setState((s) => (s.user?.id === intent.accountId ? { user: { ...s.user, ...user } } : s))
        void qc.invalidateQueries({ queryKey: ['guilds'] })
      }
      try {
        completeIntent(intent)
      } catch {
        toast({
          tone: 'error',
          title: 'Операция выполнена, но проверка ещё сохранена в браузере.',
          description: 'Повторная проверка тем же ключом безопасна.',
        })
      }
      // A replay contains an old balance snapshot. Always refetch the current wallet.
      void qc.invalidateQueries({ queryKey: economyKeys.all(intent.accountId) })
      toast({ tone: 'success', title: 'Операция выполнена', description: intent.label })
    },
    onError: (error, intent) => {
      if (useSession.getState().user?.id !== intent.accountId) return
      if (definitiveRejection(error)) {
        try {
          completeIntent(intent)
        } catch {
          /* Keep the original key if storage is unavailable. */
        }
      }
      void qc.invalidateQueries({ queryKey: economyKeys.all(intent.accountId) })
    },
  })
  const start = (accountId: string, action: EconomyAction, label: string) => {
    if (mutation.isPending) return
    try {
      mutation.mutate(beginIntent(accountId, action, label))
    } catch (error) {
      toast({
        tone: 'error',
        title: error instanceof Error ? error.message : 'Не удалось сохранить операцию.',
      })
    }
  }
  return { ...mutation, start }
}
