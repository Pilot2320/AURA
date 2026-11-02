import type { ShopCategory, ShopItem, ShopRarity } from '@aura/contracts'
import { profileArt } from '@/shared/ui/aura-profile/catalog'
import { collectionFromDefinition, collectionPacks } from './collectionAssets'

type Filterable = Pick<ShopItem, 'category' | 'rarity' | 'definition'>
export type ShopFilters = { category: ShopCategory | 'all'; rarity: ShopRarity | 'all'; collection: string }
export const emptyShopFilters: ShopFilters = { category: 'all', rarity: 'all', collection: 'all' }
export const activeShopCategories: ShopCategory[] = ['pet', 'theme', 'avatar', 'avatar_frame']
export function itemCollection(item: Filterable): { value: string; label: string } {
  const skin = collectionFromDefinition(item.definition)
  if (skin)
    return {
      value: skin.packId,
      label: collectionPacks.find((p) => p.id === skin.packId)?.name ?? skin.packId,
    }
  const art = profileArt.find((p) => p.rendererKey === item.definition.renderer_key)
  if (art)
    return {
      value: art.theme,
      label: collectionPacks.find((p) => p.id === art.theme)?.name ?? art.themeLabel,
    }
  if (item.category === 'theme') return { value: 'aura-themes', label: 'Темы AURA' }
  return { value: 'custom', label: 'Авторские предметы' }
}
export function matchesShopFilters(item: Filterable, filters: ShopFilters) {
  return (
    (filters.category === 'all' || item.category === filters.category) &&
    (filters.rarity === 'all' || item.rarity === filters.rarity) &&
    (filters.collection === 'all' || itemCollection(item).value === filters.collection)
  )
}
export function collectionOptions(items: Filterable[]) {
  return [
    ...new Map(
      items.map((item) => {
        const c = itemCollection(item)
        return [c.value, c]
      }),
    ).values(),
  ].sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}
