import { expect, it } from 'vitest'
import { itemPack } from './packs'

it('uses only a supported renderer in the matching category and respects disabled motion', () => {
  expect(itemPack({ category: 'sound_pack', definition: { renderer_key: 'sound_pack-classic-gold' } })).toBe(
    'gold',
  )
  expect(
    itemPack({
      category: 'animation_pack',
      definition: { renderer_key: 'animation_pack-classic-blue', animated: true },
    }),
  ).toBe('blue')
  expect(
    itemPack({
      category: 'animation_pack',
      definition: { renderer_key: 'animation_pack-classic-blue', animated: false },
    }),
  ).toBeNull()
  expect(itemPack({ category: 'sound_pack', definition: { renderer_key: 'new-sound-renderer' } })).toBeNull()
  expect(itemPack({ category: 'pet', definition: { renderer_key: 'sound_pack-classic-gold' } })).toBeNull()
  expect(itemPack(undefined)).toBeNull()
})
