import {
  type CaseOdds,
  type EquippedItem,
  type ShopCatalog,
  type ShopInventory,
  type ShopItem,
  type ShopRarity,
  shopCategories,
  shopRarities,
} from '@aura/contracts'
import { resolveTheme } from '@/shared/themes/aura/engine.js'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { collectionFromDefinition } from './collectionAssets'
import type { PetSpecies } from './petPixels'
import { pixelResources } from './pixelResources'

const SLUG = /^[a-z0-9][a-z0-9_-]{0,79}$/
export const validShopId = (value: unknown): value is string => typeof value === 'string' && SLUG.test(value)
export const categoryNames = {
  avatar: 'Аватары',
  avatar_frame: 'Рамки',
  theme: 'Темы',
  sound_pack: 'Звуки',
  animation_pack: 'Анимации',
  nickname_style: 'Никнеймы',
  pet: 'Питомцы',
} as const
export const rarityNames: Record<ShopRarity, string> = {
  blue: 'Редкий',
  pink: 'Эпический',
  red: 'Мифический',
  gold: 'Легендарный',
}
export const rarityColors: Record<ShopRarity, [string, string]> = {
  blue: ['#9dccff', '#4f7cff'],
  pink: ['#ffb1e8', '#db55bb'],
  red: ['#ffb1b8', '#f25370'],
  gold: ['#ffe5a4', '#dfac49'],
}
export const petSpecies = ['kitten', 'puppy', 'hamster', 'fox', 'piglet', 'bunny', 'hippo', 'dragon'] as const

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
    throw new Error('Каталог пришёл не полностью. Обновите его перед покупкой.')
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
    throw new Error('Не удалось прочитать инвентарь. Повторите загрузку.')
  return value
}
/** Known local renderers only. No remote code or styles are evaluated. */
export function knownRenderer(
  item: Pick<EquippedItem, 'category' | 'definition'> & Partial<Pick<EquippedItem, 'rarity'>>,
): {
  rarity: ShopRarity
  species: PetSpecies | 'custom' | null
  animated: boolean
  collection?: string
} | null {
  const collectible = resolveTheme(item)
  if (collectible) return { rarity: collectible.shopRarity, species: null, animated: collectible.animated }
  if (
    (item.category === 'avatar_frame' || item.category === 'avatar') &&
    item.rarity &&
    resolveProfileArt(item.category === 'avatar' ? 'avatar' : 'frame', {
      rendererKey: item.definition.renderer_key,
      rarity: item.rarity,
    })
  )
    return { rarity: item.rarity, species: null, animated: true }
  const key = item.definition.renderer_key
  if (item.category === 'pet') {
    if (pixelResources(item.definition))
      return { rarity: item.rarity ?? 'blue', species: 'custom', animated: true }
    const skin = collectionFromDefinition(item.definition)
    if (skin)
      return {
        rarity: skin.rarity,
        species: skin.species,
        animated: item.definition.animated === true,
        collection: skin.id,
      }
  }
  for (const rarity of shopRarities) {
    if (item.category === 'pet') {
      for (const species of petSpecies)
        if (key === `pet-${species}-${rarity}`)
          return { rarity, species, animated: item.definition.animated === true }
    } else {
      for (const variant of item.category === 'avatar_frame' ? ['classic', 'static'] : ['classic']) {
        if (key === `${item.category}-${variant}-${rarity}`)
          return {
            rarity,
            species: null,
            animated: variant !== 'static' && item.definition.animated === true,
          }
      }
    }
  }
  return null
}
export function rarityOdds(odds: CaseOdds, items: ShopItem[]) {
  const byId = new Map(items.map((item) => [item.id, item]))
  const weights: Record<ShopRarity, number> = { blue: 0, pink: 0, red: 0, gold: 0 }
  for (const entry of odds.entries) {
    const item = byId.get(entry.item_id)
    if (!item) return null
    weights[item.rarity] += entry.weight
  }
  return shopRarities.map((rarity) => ({
    rarity,
    weight: weights[rarity],
    percent: (weights[rarity] / odds.denominator) * 100,
  }))
}
export function formatChance(percent: number) {
  if (percent === 0) return '0%'
  return `${percent.toLocaleString('ru-RU', { maximumFractionDigits: 12 })}%`
}
