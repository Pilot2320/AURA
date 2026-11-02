import { readFileSync } from 'node:fs'
import type { ShopItem } from '@aura/contracts'
import { expect, it } from 'vitest'
import { intentRequest } from '@/entities/economy/api/economyQueries'
import { createIntent, readIntents } from '@/entities/economy/model/intents'
import { activeShopCategories, collectionOptions, emptyShopFilters, matchesShopFilters } from './filters'

const stock = (
  JSON.parse(readFileSync('../../services/core/priv/release_catalog_v1.json', 'utf8')) as ShopItem[]
).filter((i) => activeShopCategories.includes(i.category))
const uid = '00000000-0000-4000-8000-000000000001'

it('combines collection, rarity and type across the actual server artwork catalog', () => {
  expect(stock).toHaveLength(809)
  const pets = stock.filter((i) =>
    matchesShopFilters(i, { category: 'pet', rarity: 'blue', collection: 'military' }),
  )
  expect(pets).toHaveLength(8)
  expect(pets.every((i) => i.definition.assets?.art?.includes('/military/rare/'))).toBe(true)
  const art = stock.filter((i) =>
    matchesShopFilters(i, { category: 'avatar_frame', rarity: 'blue', collection: 'default' }),
  )
  expect(art).toHaveLength(1)
  expect(stock.filter((i) => matchesShopFilters(i, { ...emptyShopFilters, category: 'theme' }))).toHaveLength(
    25,
  )
  expect(stock.filter((i) => matchesShopFilters(i, emptyShopFilters))).toHaveLength(809)
})

it('lists available collections without duplicate values or an unrelated synthetic collection', () => {
  const options = collectionOptions(stock)
  expect(options.some((c) => c.value === 'military' && c.label === 'Милитари')).toBe(true)
  expect(options.some((c) => c.value === 'aura-themes')).toBe(true)
  expect(options.some((c) => c.value === 'custom')).toBe(false)
  expect(new Set(options.map((c) => c.value)).size).toBe(options.length)
})

it('retains revision checked bulk changes and exact grant recipients when restoring a lost operation', () => {
  const batch = createIntent(
    uid,
    {
      kind: 'admin-batch',
      items: [{ id: 'theme-aura-graphite-still', expectedRevision: 2 }],
      action: 'update',
      changes: { price: 75, enabled: false },
    },
    'Изменение группы',
  )
  expect(readIntents(JSON.stringify([batch]))).toEqual([batch])
  expect(intentRequest(batch)).toEqual({
    path: '/shop/admin/batch',
    body: {
      items: batch.action.kind === 'admin-batch' ? batch.action.items : [],
      action: 'update',
      changes: { price: 75, enabled: false },
    },
  })
  const grant = createIntent(
    uid,
    { kind: 'admin-grant', id: 'theme-aura-graphite-still', nickname: 'ТочныйНик' },
    'Выдать предмет',
  )
  expect(readIntents(JSON.stringify([grant]))).toEqual([grant])
  expect(intentRequest(grant)).toEqual({
    path: '/shop/admin/items/theme-aura-graphite-still/grant',
    body: { nickname: 'ТочныйНик' },
  })
  expect(() =>
    createIntent(uid, { kind: 'admin-batch', items: [], action: 'delete' }, 'Пустая группа'),
  ).toThrow()
  expect(() =>
    createIntent(
      uid,
      {
        kind: 'admin-batch',
        items: [{ id: 'item', expectedRevision: 1 }],
        action: 'update',
        changes: { price: -1 },
      },
      'Неверная цена',
    ),
  ).toThrow()
})
