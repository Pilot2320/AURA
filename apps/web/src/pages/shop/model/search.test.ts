import { describe, expect, it } from 'vitest'
import { parseShopSearch } from './search'

describe('shop navigation filters', () => {
  it('opens each main section without carrying filters from another section', () => {
    const filtered = parseShopSearch({
      tab: 'catalog',
      q: 'Кот',
      category: 'pet',
      rarity: 'gold',
      collection: 'cyberpunk',
      sort: 'price-up',
    })
    expect(parseShopSearch({ ...filtered })).toEqual(filtered)
    expect(parseShopSearch({ tab: 'inventory' })).toEqual({ ...parseShopSearch({}), tab: 'inventory' })
    expect(parseShopSearch({ tab: 'cases' })).toEqual({ ...parseShopSearch({}), tab: 'cases' })
  })
  it('preserves a direct search link and inventory filter', () => {
    expect(parseShopSearch({ tab: 'inventory', q: 'Кот', category: 'pet', filter: 'worn' })).toMatchObject({
      tab: 'inventory',
      q: 'Кот',
      category: 'pet',
      filter: 'worn',
    })
  })
  it('ignores invalid values and bounds free text from URLs', () => {
    expect(
      parseShopSearch({
        tab: 'unknown',
        q: [],
        category: 'sound_pack',
        rarity: 'mythic',
        collection: 'x'.repeat(101),
        sort: 'wrong',
        filter: 'wrong',
      }),
    ).toEqual(parseShopSearch({}))
    expect(parseShopSearch({ q: 'x'.repeat(120) }).q).toHaveLength(100)
  })
})
