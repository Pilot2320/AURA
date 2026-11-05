import type {
  EconomyIntent,
  EconomyResult,
  LedgerEntry,
  Referrals,
  Tournament,
  Wallet,
} from '@aura/contracts'
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { validEquipped, validOdds, validShopItem } from '@/entities/shop'
import { ApiError, http } from '@/shared/api'
import { canonicalProject } from '@/shared/lib/petProject'

export const economyKeys = {
  all: (uid: string) => ['economy', uid] as const,
  wallet: (uid: string) => ['economy', uid, 'wallet'] as const,
}

export function validWallet(value: Wallet): Wallet {
  if (
    !value ||
    !Number.isSafeInteger(value.balance) ||
    value.balance < 0 ||
    value.currency !== 'AURON' ||
    typeof value.verified !== 'boolean' ||
    !Number.isSafeInteger(value.nicknamePrice) ||
    value.nicknamePrice < 0 ||
    !Number.isSafeInteger(value.dailyLogin) ||
    value.dailyLogin < 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.day) ||
    !Number.isFinite(Date.parse(value.resetsAt)) ||
    !Array.isArray(value.tasks) ||
    value.tasks.length !== 5 ||
    value.tasks.some(
      (t) =>
        !t ||
        typeof t.id !== 'string' ||
        typeof t.name !== 'string' ||
        !Number.isSafeInteger(t.target) ||
        t.target < 1 ||
        !Number.isSafeInteger(t.progress) ||
        t.progress < 0 ||
        !Number.isSafeInteger(t.reward) ||
        t.reward < 0 ||
        typeof t.claimed !== 'boolean',
    )
  )
    throw new Error('Данные кошелька неполные. Требуется обновление.')
  return value
}

function validHistory(value: { entries: LedgerEntry[] }) {
  if (
    !value ||
    !Array.isArray(value.entries) ||
    value.entries.some(
      (entry) =>
        !entry ||
        typeof entry.id !== 'string' ||
        !/^\d+$/.test(entry.id) ||
        !Number.isSafeInteger(entry.delta) ||
        !Number.isSafeInteger(entry.balance) ||
        typeof entry.reason !== 'string' ||
        !Number.isFinite(Date.parse(entry.created_at)),
    )
  )
    throw new Error('История операций загружена не полностью. Доступна повторная загрузка.')
  return value
}
export const economyQueries = {
  wallet: (uid: string) =>
    queryOptions({
      queryKey: economyKeys.wallet(uid),
      enabled: !!uid,
      queryFn: async () => validWallet(await http<Wallet>('/economy/wallet')),
      staleTime: 0,
      retry: false,
      refetchOnWindowFocus: 'always',
    }),
  history: (uid: string) =>
    infiniteQueryOptions({
      queryKey: [...economyKeys.all(uid), 'history'],
      enabled: !!uid,
      initialPageParam: undefined as string | undefined,
      queryFn: async ({ pageParam }) =>
        validHistory(
          await http<{ entries: LedgerEntry[] }>(
            `/economy/history${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`,
          ),
        ),
      getNextPageParam: (page) => (page.entries.length === 50 ? page.entries.at(-1)?.id : undefined),
      retry: false,
    }),
  referrals: (uid: string) =>
    queryOptions({
      queryKey: [...economyKeys.all(uid), 'referrals'],
      enabled: !!uid,
      queryFn: () => http<Referrals>('/economy/referrals'),
      retry: false,
    }),
}

export function intentRequest(intent: EconomyIntent) {
  const action = intent.action
  if (action.kind === 'admin-batch')
    return {
      path: '/shop/admin/batch',
      body: { items: action.items, action: action.action, changes: action.changes },
    }
  if (action.kind === 'admin-grant')
    return {
      path: `/shop/admin/items/${encodeURIComponent(action.id)}/grant`,
      body: { nickname: action.nickname },
    }
  if (action.kind === 'pet-project')
    return {
      path: `/shop/admin/pet-projects/${encodeURIComponent(action.id)}`,
      method: 'PUT',
      body: { expectedRevision: action.expectedRevision, project: action.project },
    }
  if (action.kind === 'pet-publish')
    return {
      path: `/shop/admin/pet-projects/${encodeURIComponent(action.id)}/publish`,
      body: {
        expectedProjectRevision: action.expectedProjectRevision,
        expectedRevision: action.expectedRevision,
        itemId: action.itemId,
        enabled: action.enabled,
        addToInventory: action.addToInventory,
      },
    }
  if (action.kind === 'tournament') {
    const { kind: _kind, guildId, ...body } = action
    return { path: `/guilds/${encodeURIComponent(guildId)}/tournaments`, body }
  }
  if (action.kind === 'admin-item' || action.kind === 'admin-case')
    return {
      path: `/shop/admin/${action.kind === 'admin-item' ? 'items' : 'cases'}/${encodeURIComponent(action.id)}`,
      body: action.input,
      method: 'PUT',
    }
  if (action.kind === 'purchase')
    return {
      path: `/shop/items/${encodeURIComponent(action.itemId)}/buy`,
      body: { revision: action.revision },
    }
  if (action.kind === 'case')
    return {
      path: `/shop/cases/${encodeURIComponent(action.caseId)}/open`,
      body: { revision: action.revision },
    }
  if (action.kind === 'equip')
    return {
      path: `/shop/equipment/${action.category}`,
      body: { inventoryId: action.inventoryId },
      method: 'PUT',
    }
  if (action.kind === 'preferences')
    return { path: '/shop/preferences', body: { petsEnabled: action.petsEnabled }, method: 'PATCH' }
  if (action.kind === 'gift')
    return { path: '/economy/gifts', body: { recipientId: action.recipientId, amount: action.amount } }
  if (action.kind === 'nickname') return { path: '/economy/nickname', body: { nickname: action.nickname } }
  return { path: `/economy/tasks/${encodeURIComponent(action.taskId)}/claim`, body: { day: action.day } }
}

export async function sendEconomyIntent(intent: EconomyIntent): Promise<EconomyResult> {
  const { path, body, method = 'POST' } = intentRequest(intent)
  const response = await http<EconomyResult & Tournament & { id: string; revision: number }>(path, {
    method,
    headers: { 'Idempotency-Key': intent.key },
    body: JSON.stringify(body),
  })
  const action = intent.action
  if (action.kind === 'admin-batch') {
    const value = response as unknown as { changed: string[] }
    if (
      !Array.isArray(value.changed) ||
      value.changed.length !== action.items.length ||
      !action.items.every((i) => value.changed.includes(i.id))
    )
      throw new Error('Результат не подтверждён. Требуется проверка исходной операции.')
    return { management: true }
  }
  if (action.kind === 'admin-grant') {
    const value = response as unknown as { recipientId: string; inventoryId: string; itemId: string }
    if (
      value.itemId !== action.id ||
      !/^[0-9a-f-]{36}$/i.test(value.recipientId) ||
      !/^[0-9a-f-]{36}$/i.test(value.inventoryId)
    )
      throw new Error('Результат не подтверждён. Требуется проверка исходной операции.')
    return { management: true, recipientId: value.recipientId }
  }
  if (action.kind === 'pet-project') {
    const draft = response as unknown as { id: string; revision: number; project: unknown }
    if (
      draft?.id !== action.id ||
      draft.revision !== action.expectedRevision + 1 ||
      JSON.stringify(canonicalProject(draft.project)) !== JSON.stringify(canonicalProject(action.project))
    )
      throw new Error('Сохранение не подтверждено. Требуется проверка исходной операции.')
    return { petProject: draft }
  }
  if (action.kind === 'pet-publish') {
    const published = response as unknown as {
      publicationId: string
      projectRevision: number
      item: import('@aura/contracts').ShopItem
      inventoryId?: string
    }
    if (
      !published ||
      !/^[0-9a-f-]{36}$/i.test(published.publicationId) ||
      published.projectRevision !== action.expectedProjectRevision ||
      !validShopItem(published.item) ||
      published.item.id !== action.itemId ||
      published.item.revision !== action.expectedRevision + 1 ||
      (action.addToInventory === true && !/^[0-9a-f-]{36}$/i.test(published.inventoryId ?? ''))
    )
      throw new Error('Публикация не подтверждена. Требуется проверка исходной операции.')
    return { petPublication: published, catalogEntry: published.item }
  }
  if (action.kind === 'tournament') {
    if (
      !response?.id ||
      response.guildId !== action.guildId ||
      response.title !== action.title ||
      response.auronPrize !== action.auronPrize ||
      response.prizeSponsored !== action.prizeSponsored
    )
      throw new Error('Результат не подтверждён. Требуется проверка исходной операции.')
    return { tournament: response }
  }
  if (action.kind === 'admin-item' || action.kind === 'admin-case') {
    if (response?.id !== action.id || response.revision !== action.input.expectedRevision + 1)
      throw new Error('Результат не подтверждён. Требуется проверка исходной операции.')
    return { catalogEntry: response }
  }
  const result = response
  if (
    !result ||
    (!['equip', 'preferences'].includes(action.kind) &&
      (!Number.isSafeInteger(result.balance) || (result.balance ?? -1) < 0)) ||
    ((action.kind === 'purchase' || action.kind === 'case') &&
      (!validShopItem(result.item) || !/^[0-9a-f-]{36}$/i.test(result.inventoryId ?? ''))) ||
    (action.kind === 'purchase' && result.item?.id !== action.itemId) ||
    (action.kind === 'case' &&
      (result.caseId !== action.caseId ||
        result.caseRevision !== action.revision ||
        (result.duplicate !== undefined && typeof result.duplicate !== 'boolean') ||
        (result.refund !== undefined && (!Number.isSafeInteger(result.refund) || result.refund < 0)) ||
        !validOdds(result.odds) ||
        !result.odds.entries.some((entry) => entry.item_id === result.item?.id))) ||
    (action.kind === 'equip' &&
      (!Array.isArray(result.equipped) ||
        !result.equipped.every(validEquipped) ||
        (action.inventoryId === null
          ? result.equipped.some((e) => e.category === action.category)
          : !result.equipped.some(
              (e) => e.category === action.category && e.inventoryId === action.inventoryId,
            )))) ||
    (action.kind === 'preferences' && result.petsEnabled !== action.petsEnabled) ||
    (action.kind === 'nickname' &&
      (result.user?.id !== intent.accountId || typeof result.user?.nickname !== 'string')) ||
    (action.kind === 'gift' &&
      (result.recipientId !== action.recipientId || result.amount !== action.amount)) ||
    (action.kind === 'claim' && (result.taskId !== action.taskId || result.day !== action.day))
  ) {
    throw new Error('Результат не подтверждён. Требуется проверка исходной операции.')
  }
  return result
}

/** Only an explicit business rejection proves that this attempt did not succeed. */
export function definitiveRejection(error: unknown) {
  return (
    error instanceof ApiError &&
    [400, 403, 404, 409, 422].includes(error.status) &&
    !['unknown', 'idempotency_conflict', 'account_changed'].includes(error.code)
  )
}
