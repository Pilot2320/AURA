export const shopCategories = [
  'avatar',
  'avatar_frame',
  'theme',
  'sound_pack',
  'animation_pack',
  'nickname_style',
  'pet',
] as const
export type ShopCategory = (typeof shopCategories)[number]
export const shopRarities = ['blue', 'pink', 'gold', 'red'] as const
export type ShopRarity = (typeof shopRarities)[number]
export interface ItemDefinition {
  renderer_key: string
  animated?: boolean
  species?: string | null
  sound_key?: string | null
  assets?: Record<string, string>
}
export interface ShopItem {
  id: string
  category: ShopCategory
  rarity: ShopRarity
  name: string
  price: number
  enabled: boolean
  revision: number
  definition: ItemDefinition
  updated_at: string
}
export interface CaseOdds {
  denominator: number
  entries: { item_id: string; weight: number }[]
}
export interface ShopCase {
  id: string
  name: string
  price: number
  enabled: boolean
  revision: number
  pool: CaseOdds['entries']
  odds: CaseOdds
  updated_at: string
}
export interface EquippedItem {
  inventoryId: string
  itemId: string
  category: ShopCategory
  rarity: ShopRarity
  name: string
  definition: ItemDefinition
}
export interface InventoryItem extends EquippedItem {
  acquiredAt: string
  source: string
}
export interface ShopInventory {
  items: InventoryItem[]
  equipped: EquippedItem[]
  preferences: { petsEnabled: boolean }
}
export interface ShopCatalog {
  items: ShopItem[]
  cases: ShopCase[]
}

export interface AdminItemInput {
  expectedRevision: number
  name: string
  category: ShopCategory
  rarity: ShopRarity
  price: number
  enabled: boolean
  definition: ItemDefinition
}
export interface AdminCaseInput {
  expectedRevision: number
  name: string
  price: number
  enabled: boolean
  pool: CaseOdds['entries']
}
export interface ShopAuditEntry {
  id: string
  actor_id: string
  action: string
  target: string
  before: unknown
  after: unknown
  created_at: string
}
