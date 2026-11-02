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
import { shopKeys, useShopReveal } from '@/entities/shop'
import { tournamentKeys } from '@/entities/tournament'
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
      if (result.tournament)
        void qc.invalidateQueries({ queryKey: tournamentKeys.upcoming(result.tournament.guildId) })
      if (result.management) {
        void qc.invalidateQueries({ queryKey: ['shop'] })
      }
      if (result.catalogEntry) {
        void qc.invalidateQueries({ queryKey: shopKeys.catalog })
        void qc.invalidateQueries({ queryKey: shopKeys.admin(intent.accountId) })
        void qc.invalidateQueries({ queryKey: ['shop', intent.accountId, 'audit'] })
      }
      if (result.petPublication) {
        void qc.invalidateQueries({ queryKey: ['shop', 'appearance'] })
        void qc.invalidateQueries({ queryKey: shopKeys.inventory(intent.accountId) })
      }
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
      if (intent.action.kind === 'case' && result.item && result.inventoryId) {
        useShopReveal.getState().show({
          accountId: intent.accountId,
          key: intent.key,
          inventoryId: result.inventoryId,
          item: result.item,
          caseId: intent.action.caseId,
          duplicate: result.duplicate,
          refund: result.refund,
        })
      }
      if (intent.action.kind === 'purchase' && result.item && result.inventoryId) {
        useShopReveal.getState().showPurchase({
          accountId: intent.accountId,
          key: intent.key,
          inventoryId: result.inventoryId,
          item: result.item,
        })
      }
      if (['purchase', 'case', 'equip', 'preferences'].includes(intent.action.kind)) {
        void qc.invalidateQueries({ queryKey: shopKeys.inventory(intent.accountId) })
        void qc.invalidateQueries({ queryKey: shopKeys.appearance(intent.accountId, intent.accountId) })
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
      if (error instanceof ApiError && error.status === 403)
        void qc.invalidateQueries({ queryKey: shopKeys.capabilities(intent.accountId) })
      if (['purchase', 'case', 'equip', 'preferences'].includes(intent.action.kind)) {
        void qc.invalidateQueries({ queryKey: shopKeys.inventory(intent.accountId) })
        void qc.invalidateQueries({ queryKey: shopKeys.appearance(intent.accountId, intent.accountId) })
      }
      if (error instanceof ApiError && error.code === 'catalog_changed') {
        void qc.invalidateQueries({ queryKey: shopKeys.catalog })
        void qc.invalidateQueries({ queryKey: shopKeys.admin(intent.accountId) })
      }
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
