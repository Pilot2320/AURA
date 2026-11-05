import type { EquippedItem, InventoryItem, ShopInventory, ShopItem } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { collectionDefinition, collectionFromDefinition, collectionSkin } from '@/entities/shop'
import { galleryItems, sameOffer } from './gallery'

const item = (id: string, renderer = 'avatar-frame-one'): ShopItem => ({
  id,
  name: id,
  category: 'avatar_frame',
  rarity: 'blue',
  price: 100,
  enabled: true,
  revision: 1,
  updated_at: '2026-11-05T00:00:00Z',
  definition: { renderer_key: renderer },
})
const copy = (item: ShopItem, id = item.id): InventoryItem => ({
  ...item,
  inventoryId: id,
  itemId: item.id,
  source: 'purchase',
  acquiredAt: '2026-11-05T00:00:00Z',
})
const page = (items: InventoryItem[], equipped: EquippedItem[] = []): ShopInventory => ({
  items,
  equipped,
  preferences: { petsEnabled: true },
})
const frame = (entry: Pick<ShopItem, 'definition'>) => entry.definition.renderer_key === 'avatar-frame-one'

describe('gallery purchase and equipment', () => {
  it('finds an older purchase after the first inventory page', () => {
    const owned = copy(item('old-frame'))
    const state = galleryItems(
      [item('new-listing')],
      [page([copy(item('other', 'other'))]), page([owned])],
      frame,
    )
    expect(state.owned).toEqual(owned)
    expect(state.sale?.id).toBe('new-listing')
  })
  it('prefers the worn copy even if it is outside the loaded pages', () => {
    const worn = copy(item('worn'))
    expect(galleryItems([], [page([copy(item('spare'))], [worn])], frame).owned).toEqual(worn)
  })
  it('keeps a delisted purchase wearable and ignores inactive offers', () => {
    const owned = copy(item('old'))
    const state = galleryItems([{ ...item('inactive'), enabled: false }], [page([owned])], frame)
    expect(state.sale).toBeUndefined()
    expect(state.owned).toEqual(owned)
  })
  it('distinguishes pets sharing the same renderer and supports old default pets', () => {
    const selected = collectionSkin('default/rare/kitten')
    const other = collectionSkin('default/rare/puppy')
    if (!selected || !other) throw new Error('Missing collection fixtures')
    const kitten = { ...item('kitten'), category: 'pet' as const, definition: collectionDefinition(selected) }
    const puppy = { ...item('puppy'), category: 'pet' as const, definition: collectionDefinition(other) }
    const matches = (entry: Pick<ShopItem, 'definition'>) =>
      collectionFromDefinition(entry.definition)?.id === selected.id
    const state = galleryItems([puppy, kitten], [page([copy(puppy)])], matches)
    expect(state.sale?.id).toBe('kitten')
    expect(state.owned).toBeUndefined()
    const legacy = copy({ ...kitten, id: 'legacy-kitten', definition: { renderer_key: 'pet-kitten-blue' } })
    expect(galleryItems([kitten], [page([legacy])], matches).owned).toEqual(legacy)
  })
  it('requires the exact confirmed price and revision of an enabled offer', () => {
    const confirmed = item('frame')
    expect(sameOffer({ ...confirmed }, confirmed)).toBe(true)
    for (const changed of [
      undefined,
      { ...confirmed, id: 'other' },
      { ...confirmed, price: 200 },
      { ...confirmed, revision: 2 },
      { ...confirmed, enabled: false },
    ]) {
      expect(sameOffer(changed, confirmed)).toBe(false)
    }
  })
})
