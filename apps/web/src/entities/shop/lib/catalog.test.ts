import type { CaseOdds, EquippedItem, ShopItem } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { formatChance, knownRenderer, rarityOdds, validCatalog, validInventory, validOdds } from './catalog'
import { equippedLook } from './equippedLook'

const id = '00000000-0000-4000-8000-000000000001'
const frame: ShopItem = {
  id: 'avatar_frame-classic-blue',
  category: 'avatar_frame',
  rarity: 'blue',
  name: 'Синяя рамка',
  price: 40,
  revision: 1,
  enabled: true,
  definition: { renderer_key: 'avatar_frame-classic-blue', animated: true },
  updated_at: '2026-10-31T00:00:00Z',
}
const equipped: EquippedItem = { ...frame, itemId: frame.id, inventoryId: id }

describe('shop boundaries and presentation', () => {
  it('aggregates the actual weights, keeping a tiny chance visible', () => {
    const gold = { ...frame, id: 'gold', rarity: 'gold' as const }
    const odds: CaseOdds = {
      denominator: 800000000,
      entries: [
        { item_id: frame.id, weight: 799999999 },
        { item_id: gold.id, weight: 1 },
      ],
    }
    expect(validOdds(odds)).toBe(true)
    const result = rarityOdds(odds, [frame, gold])
    expect(result?.find((o) => o.rarity === 'gold')?.percent).toBe(0.000000125)
    expect(formatChance(0.000000125)).not.toBe('0%')
    expect(formatChance((1 / 1_000_000_000_000) * 100)).not.toBe('0%')
    expect(result?.reduce((sum, o) => sum + o.weight, 0)).toBe(odds.denominator)
    expect(rarityOdds(odds, [frame])).toBeNull()
    expect(validOdds({ ...odds, denominator: 5 })).toBe(false)
    expect(validOdds({ ...odds, entries: [odds.entries[0], odds.entries[0]] })).toBe(false)
  })
  it('rejects an inconsistent case configuration and partial inventory', () => {
    const pool = [{ item_id: frame.id, weight: 1 }]
    const box = {
      id: 'basic',
      name: 'Кейс',
      price: 10,
      revision: 1,
      enabled: true,
      updated_at: frame.updated_at,
      pool,
      odds: { denominator: 1, entries: pool },
    }
    expect(validCatalog({ items: [frame], cases: [box] }).items).toHaveLength(1)
    expect(() => validCatalog({ items: [frame], cases: [{ ...box, pool: [] }] })).toThrow()
    const item = { ...equipped, acquiredAt: frame.updated_at, source: 'purchase' }
    expect(
      validInventory({ items: [item], equipped: [equipped], preferences: { petsEnabled: true } }).items,
    ).toHaveLength(1)
    expect(() =>
      validInventory({ items: [item, item], equipped: [], preferences: { petsEnabled: true } }),
    ).toThrow()
  })
  it('only recognizes local renderers and restores the base look after unequipping', () => {
    const base = { frame: 'ice' as const }
    expect(knownRenderer(frame)?.animated).toBe(true)
    expect(knownRenderer({ ...frame, definition: { renderer_key: 'new-renderer' } })).toBeNull()
    expect(equippedLook(base, [equipped])?.equippedFrame).toEqual({
      rarity: 'blue',
      animated: true,
      rendererKey: equipped.definition.renderer_key,
    })
    expect(equippedLook(base, [])).toBe(base)
    expect(equippedLook(base, [{ ...equipped, definition: { renderer_key: 'new-renderer' } }])).toBe(base)
    for (const species of ['kitten', 'puppy', 'hamster', 'fox', 'piglet', 'bunny', 'hippo', 'dragon']) {
      expect(
        knownRenderer({ category: 'pet', definition: { renderer_key: `pet-${species}-gold` } })?.species,
      ).toBe(species)
    }
  })
})
