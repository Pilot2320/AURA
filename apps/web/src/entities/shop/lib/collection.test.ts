import type { EquippedItem, InventoryItem } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { collectionByItem } from './collection'

const instance = (inventoryId: string, itemId = 'frame'): InventoryItem => ({
  inventoryId,
  itemId,
  category: 'avatar_frame',
  rarity: 'blue',
  name: 'Рамка',
  definition: { renderer_key: 'avatar_frame-classic-blue' },
  acquiredAt: '2026-10-31T00:00:00Z',
  source: 'purchase',
})

describe('confirmed collection instances', () => {
  it('deduplicates overlapping pages and counts separate copies by definition', () => {
    const a = instance('a')
    const b = instance('b')
    const result = collectionByItem([a, a, b, instance('c', 'other')], [])
    expect(result.get('frame')).toEqual({ count: 2, available: a, worn: false })
    expect(result.get('other')?.count).toBe(1)
    expect(result.has('not-owned')).toBe(false)
  })

  it('recognizes an equipped copy outside the loaded page without double counting it later', () => {
    const a = instance('a')
    const b: EquippedItem = instance('b')
    expect(collectionByItem([a], [b]).get('frame')).toMatchObject({ count: 2, worn: true })
    expect(collectionByItem([a, instance('b')], [b]).get('frame')).toMatchObject({ count: 2, worn: true })
  })

  it('keeps copies owned when another item replaces their category', () => {
    const old = instance('old')
    const current = instance('current', 'new-frame')
    const result = collectionByItem([old, current], [current])
    expect(result.get('frame')).toMatchObject({ count: 1, worn: false })
    expect(result.get('new-frame')).toMatchObject({ count: 1, worn: true })
  })
})
