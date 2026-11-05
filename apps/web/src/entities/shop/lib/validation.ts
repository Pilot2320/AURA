import {
  type CaseOdds,
  type EquippedItem,
  type ShopCatalog,
  type ShopCategory,
  type ShopInventory,
  type ShopItem,
  shopCategories,
  shopRarities,
} from '@aura/contracts'

export const activeShopCategories: ShopCategory[] = ['pet', 'theme', 'avatar', 'avatar_frame']

const SLUG = /^[a-z0-9][a-z0-9_-]{0,79}$/
export const validShopId = (value: unknown): value is string => typeof value === 'string' && SLUG.test(value)

export function validEquipped(value: unknown): value is EquippedItem {
  if (!value || typeof value !== 'object') return false
  const v = value as EquippedItem
  return (
    typeof v.inventoryId === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.inventoryId) &&
    validShopId(v.itemId) &&
    shopCategories.includes(v.category) &&
    shopRarities.includes(v.rarity) &&
    typeof v.name === 'string' &&
    v.name.length <= 100 &&
    !!v.definition &&
    typeof v.definition === 'object' &&
    validShopId(v.definition.renderer_key)
  )
}
export function validShopItem(value: unknown): value is ShopItem {
  if (!value || typeof value !== 'object') return false
  const v = value as ShopItem
  return (
    validEquipped({ ...v, inventoryId: '00000000-0000-4000-8000-000000000000', itemId: v.id }) &&
    Number.isSafeInteger(v.price) &&
    v.price > 0 &&
    Number.isSafeInteger(v.revision) &&
    v.revision > 0 &&
    typeof v.enabled === 'boolean'
  )
}
export function validOdds(value: unknown): value is CaseOdds {
  if (!value || typeof value !== 'object') return false
  const v = value as CaseOdds
  if (
    !Number.isSafeInteger(v.denominator) ||
    v.denominator <= 0 ||
    !Array.isArray(v.entries) ||
    !v.entries.length ||
    v.entries.length > 500
  )
    return false
  return (
    v.entries.every((e) => e && validShopId(e.item_id) && Number.isSafeInteger(e.weight) && e.weight > 0) &&
    new Set(v.entries.map((e) => e.item_id)).size === v.entries.length &&
    v.entries.reduce((sum, e) => sum + e.weight, 0) === v.denominator
  )
}
export function validCatalog(value: ShopCatalog) {
  if (
    !value ||
    !Array.isArray(value.items) ||
    !value.items.every(validShopItem) ||
    !Array.isArray(value.cases) ||
    value.cases.some(
      (c) =>
        !c ||
        !validShopId(c.id) ||
        typeof c.name !== 'string' ||
        !Number.isSafeInteger(c.price) ||
        c.price < 1 ||
        !Number.isSafeInteger(c.revision) ||
        c.revision < 1 ||
        !validOdds(c.odds) ||
        typeof c.enabled !== 'boolean' ||
        !Array.isArray(c.pool) ||
        c.pool.length !== c.odds.entries.length ||
        c.pool.some(
          (entry, index) =>
            entry.item_id !== c.odds.entries[index]?.item_id ||
            entry.weight !== c.odds.entries[index]?.weight,
        ),
    ) ||
    new Set(value.items.map((i) => i.id)).size !== value.items.length
  )
    throw new Error('Каталог загружен не полностью. Для покупки требуется обновление.')
  return value
}
export function validInventory(value: ShopInventory) {
  if (
    !value ||
    !Array.isArray(value.items) ||
    value.items.some((v) => !validEquipped(v) || !Number.isFinite(Date.parse(v.acquiredAt))) ||
    !Array.isArray(value.equipped) ||
    !value.equipped.every(validEquipped) ||
    new Set(value.items.map((i) => i.inventoryId)).size !== value.items.length ||
    new Set(value.equipped.map((i) => i.category)).size !== value.equipped.length ||
    typeof value.preferences?.petsEnabled !== 'boolean'
  )
    throw new Error('Не удалось загрузить инвентарь. Доступна повторная загрузка.')
  return value
}
