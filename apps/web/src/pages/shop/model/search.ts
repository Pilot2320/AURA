import { type ShopCategory, type ShopRarity, shopRarities } from '@aura/contracts'
import { activeShopCategories } from '@/entities/shop/lib/validation'

export interface ShopSearch {
  tab: 'catalog' | 'cases' | 'inventory'
  q: string
  category: ShopCategory | 'all'
  rarity: ShopRarity | 'all'
  collection: string
  sort: 'default' | 'price-up' | 'price-down'
  filter: 'all' | 'worn' | 'duplicates'
}

export function parseShopSearch(s: Record<string, unknown>): ShopSearch {
  return {
    tab: s.tab === 'cases' || s.tab === 'inventory' ? s.tab : ('catalog' as const),
    q: typeof s.q === 'string' ? s.q.slice(0, 100) : '',
    category: activeShopCategories.find((value) => value === s.category) ?? ('all' as const),
    rarity: shopRarities.find((value) => value === s.rarity) ?? ('all' as const),
    collection: typeof s.collection === 'string' && s.collection.length <= 100 ? s.collection : 'all',
    sort: s.sort === 'price-up' || s.sort === 'price-down' ? s.sort : ('default' as const),
    filter: s.filter === 'worn' || s.filter === 'duplicates' ? s.filter : ('all' as const),
  }
}
