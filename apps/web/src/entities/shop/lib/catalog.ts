import {
  type CaseOdds,
  type EquippedItem,
  type ShopItem,
  type ShopRarity,
  shopRarities,
} from '@aura/contracts'
import { resolveTheme } from '@/shared/themes/aura/engine.js'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { collectionFromDefinition } from './collectionAssets'
import type { PetSpecies } from './petPixels'
import { pixelResources } from './pixelResources'

export {
  validCatalog,
  validEquipped,
  validInventory,
  validOdds,
  validShopId,
  validShopItem,
} from './validation'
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
  gold: 'Мифический',
  red: 'Легендарный',
}
export const rarityColors: Record<ShopRarity, [string, string]> = {
  blue: ['#9dccff', '#4f7cff'],
  pink: ['#ffb1e8', '#db55bb'],
  gold: ['#ffe5a4', '#dfac49'],
  red: ['#ffb1b8', '#f25370'],
}
export const petSpecies = ['kitten', 'puppy', 'hamster', 'fox', 'piglet', 'bunny', 'hippo', 'dragon'] as const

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
