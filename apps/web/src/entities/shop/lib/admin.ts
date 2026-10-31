import type { AdminCaseInput, AdminItemInput } from '@aura/contracts'
import { shopCategories, shopRarities } from '@aura/contracts'
import { validShopId } from './catalog'

const price = (n: number) => Number.isSafeInteger(n) && n >= 1 && n <= 1_000_000
const base = (v: AdminCaseInput | AdminItemInput) =>
  !!v &&
  Number.isSafeInteger(v.expectedRevision) &&
  v.expectedRevision >= 0 &&
  typeof v.name === 'string' &&
  v.name.trim().length > 0 &&
  v.name.length <= 100 &&
  price(v.price) &&
  typeof v.enabled === 'boolean'
export function validAdminItem(v: AdminItemInput) {
  return (
    base(v) &&
    shopCategories.includes(v.category) &&
    shopRarities.includes(v.rarity) &&
    !!v.definition &&
    validShopId(v.definition.renderer_key) &&
    new TextEncoder().encode(JSON.stringify(v.definition)).length <= 16000
  )
}
export function validAdminCase(v: AdminCaseInput) {
  return (
    base(v) &&
    Array.isArray(v.pool) &&
    v.pool.length >= 1 &&
    v.pool.length <= 500 &&
    v.pool.every(
      (e) =>
        e &&
        validShopId(e.item_id) &&
        Number.isSafeInteger(e.weight) &&
        e.weight > 0 &&
        e.weight <= 1_000_000_000,
    ) &&
    new Set(v.pool.map((e) => e.item_id)).size === v.pool.length &&
    v.pool.reduce((n, e) => n + e.weight, 0) <= 1e12
  )
}
