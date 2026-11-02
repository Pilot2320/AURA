import type { EquippedItem, ShopItem } from '@aura/contracts'
import { knownRenderer } from './catalog'
export function itemPack(item: Pick<EquippedItem | ShopItem, 'category' | 'definition'> | undefined) {
  if (!item || (item.category !== 'sound_pack' && item.category !== 'animation_pack')) return null
  const renderer = knownRenderer(item)
  if (!renderer || (item.category === 'animation_pack' && !renderer.animated)) return null
  return renderer.rarity
}
