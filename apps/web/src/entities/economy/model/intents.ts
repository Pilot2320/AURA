import { type EconomyAction, type EconomyIntent, shopCategories } from '@aura/contracts'
import { useSyncExternalStore } from 'react'
import { validAdminCase, validAdminItem, validShopId } from '@/entities/shop'
import { canonicalProject } from '@/shared/lib/petProject'

const revision = (v: number) => Number.isSafeInteger(v) && v >= 0
function validProject(value: unknown) {
  try {
    canonicalProject(value)
    return true
  } catch {
    return false
  }
}

const STORAGE_KEY = 'aura-economy-intents-v1'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const parseAurons = (text: string) =>
  /^\d{1,7}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 1_000_000 ? Number(text) : null

export function isIntent(value: unknown): value is EconomyIntent {
  if (!value || typeof value !== 'object') return false
  const v = value as EconomyIntent
  if (
    !UUID.test(v.accountId) ||
    typeof v.key !== 'string' ||
    !/^[a-zA-Z0-9_-]{16,100}$/.test(v.key) ||
    !Number.isFinite(v.createdAt) ||
    typeof v.label !== 'string' ||
    v.label.length > 200 ||
    !v.action
  )
    return false
  const a = v.action
  return (
    (a.kind === 'admin-grant' &&
      validShopId(a.id) &&
      typeof a.nickname === 'string' &&
      a.nickname.trim().length > 0 &&
      a.nickname.length <= 100) ||
    (a.kind === 'admin-batch' &&
      Array.isArray(a.items) &&
      a.items.length > 0 &&
      a.items.length <= 1000 &&
      a.items.every((i) => validShopId(i.id) && revision(i.expectedRevision)) &&
      new Set(a.items.map((i) => i.id)).size === a.items.length &&
      (a.action === 'delete' ||
        (a.action === 'update' &&
          !!a.changes &&
          Object.keys(a.changes).length > 0 &&
          Object.keys(a.changes).every((k) => ['price', 'enabled'].includes(k)) &&
          (a.changes.price === undefined ||
            (Number.isSafeInteger(a.changes.price) &&
              a.changes.price >= 1 &&
              a.changes.price <= 1_000_000)) &&
          (a.changes.enabled === undefined || typeof a.changes.enabled === 'boolean')))) ||
    (a.kind === 'pet-project' &&
      validShopId(a.id) &&
      revision(a.expectedRevision) &&
      validProject(a.project)) ||
    (a.kind === 'pet-publish' &&
      validShopId(a.id) &&
      validShopId(a.itemId) &&
      revision(a.expectedRevision) &&
      revision(a.expectedProjectRevision) &&
      a.expectedProjectRevision > 0 &&
      typeof a.enabled === 'boolean' &&
      (a.addToInventory === undefined || typeof a.addToInventory === 'boolean')) ||
    (a.kind === 'admin-item' && validShopId(a.id) && validAdminItem(a.input)) ||
    (a.kind === 'admin-case' && validShopId(a.id) && validAdminCase(a.input)) ||
    (a.kind === 'tournament' &&
      UUID.test(a.guildId) &&
      typeof a.title === 'string' &&
      a.title.trim().length >= 3 &&
      a.title.length <= 60 &&
      Number.isFinite(Date.parse(a.startsAt)) &&
      Number.isSafeInteger(a.teamsMax) &&
      a.teamsMax >= 2 &&
      a.teamsMax <= 64 &&
      typeof a.prize === 'string' &&
      a.prize.trim().length > 0 &&
      a.prize.length <= 60 &&
      Number.isSafeInteger(a.auronPrize) &&
      a.auronPrize >= 1 &&
      a.auronPrize <= 1_000_000 &&
      typeof a.prizeSponsored === 'boolean') ||
    (a.kind === 'purchase' && validShopId(a.itemId) && Number.isSafeInteger(a.revision) && a.revision > 0) ||
    (a.kind === 'case' && validShopId(a.caseId) && Number.isSafeInteger(a.revision) && a.revision > 0) ||
    (a.kind === 'equip' &&
      shopCategories.includes(a.category) &&
      (a.inventoryId === null || UUID.test(a.inventoryId))) ||
    (a.kind === 'preferences' && typeof a.petsEnabled === 'boolean') ||
    (a.kind === 'gift' &&
      UUID.test(a.recipientId) &&
      Number.isSafeInteger(a.amount) &&
      a.amount > 0 &&
      a.amount <= 1_000_000) ||
    (a.kind === 'nickname' &&
      typeof a.nickname === 'string' &&
      a.nickname.length >= 2 &&
      a.nickname.length <= 24) ||
    (a.kind === 'claim' &&
      typeof a.taskId === 'string' &&
      /^[a-z0-9_-]{1,80}$/i.test(a.taskId) &&
      /^\d{4}-\d{2}-\d{2}$/.test(a.day))
  )
}

export function readIntents(text: string | null): EconomyIntent[] {
  if (!text) return []
  const values: unknown = JSON.parse(text)
  if (
    !Array.isArray(values) ||
    values.length > 8 ||
    !values.every(isIntent) ||
    new Set(values.map((v) => v.accountId)).size !== values.length
  ) {
    throw new Error(
      'Не удалось прочитать незавершённые операции. Повторная оплата может привести к двойному списанию.',
    )
  }
  return values
}

export function createIntent(accountId: string, action: EconomyAction, label: string): EconomyIntent {
  const intent = {
    accountId,
    action: structuredClone(action),
    label,
    key: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  if (!isIntent(intent)) throw new Error('Некорректные параметры операции.')
  return intent
}

let snapshot: EconomyIntent[] = []
let storageError: string | null = null
const listeners = new Set<() => void>()
const emit = () => {
  for (const listener of listeners) listener()
}
function load() {
  try {
    snapshot = readIntents(localStorage.getItem(STORAGE_KEY))
    storageError = null
  } catch {
    storageError = 'Хранилище операций недоступно или повреждено. Оплата приостановлена.'
  }
}
if (typeof window !== 'undefined') {
  load()
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      load()
      emit()
    }
  })
}
function persist(next: EconomyIntent[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  snapshot = next
  storageError = null
  emit()
}
export function beginIntent(accountId: string, action: EconomyAction, label: string) {
  load()
  if (storageError) throw new Error(storageError)
  if (snapshot.some((v) => v.accountId === accountId))
    throw new Error('Сначала требуется проверка незавершённой операции в кошельке.')
  if (snapshot.length >= 8)
    throw new Error(
      'Достигнут лимит незавершённых операций. Сначала требуется их проверка в исходных аккаунтах.',
    )
  const intent = createIntent(accountId, action, label)
  persist([...snapshot, intent])
  return intent
}
export function completeIntent(intent: EconomyIntent) {
  load()
  if (storageError) throw new Error(storageError)
  persist(snapshot.filter((v) => v.accountId !== intent.accountId || v.key !== intent.key))
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function usePendingIntent(uid: string) {
  return useSyncExternalStore(subscribe, () => snapshot.find((v) => v.accountId === uid))
}
export function useIntentStorageError() {
  return useSyncExternalStore(subscribe, () => storageError)
}
