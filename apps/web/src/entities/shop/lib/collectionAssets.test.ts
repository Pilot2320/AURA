import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validShopId } from './catalog'
import {
  collectionDefinition,
  collectionFromDefinition,
  collectionItemId,
  collectionPacks,
  collectionSkins,
} from './collectionAssets'
import { poseAt, validCollectionRig } from './collectionRig'

describe('authored collection boundary', () => {
  it('resolves all 640 immutable assets and 20 packs through safe server definitions', () => {
    expect(collectionPacks).toHaveLength(20)
    expect(collectionSkins).toHaveLength(640)
    expect(new Set(collectionSkins.map((s) => s.id)).size).toBe(640)
    for (const pack of collectionPacks)
      expect(collectionSkins.filter((s) => s.packId === pack.id)).toHaveLength(32)
    for (const skin of collectionSkins) {
      expect(validShopId(collectionItemId(skin))).toBe(true)
      expect(collectionFromDefinition(collectionDefinition(skin))).toEqual(skin)
      const data = JSON.parse(readFileSync(`public/assets/aura/v1/packs/${skin.id}/render.json`, 'utf8'))
      expect(() => validCollectionRig(data), skin.id).not.toThrow()
    }
  })
  it('maps existing purchases to the default artwork without granting another item', () => {
    expect(collectionFromDefinition({ renderer_key: 'pet-kitten-blue' })?.id).toBe('default/rare/kitten')
    expect(collectionFromDefinition({ renderer_key: 'pet-fox-gold' })?.rarity).toBe('gold')
    expect(
      collectionFromDefinition({
        renderer_key: 'pet-collection-v1',
        species: 'kitten',
        assets: { art: 'https://example.com/render.json' },
      }),
    ).toBeUndefined()
    expect(
      collectionFromDefinition({
        renderer_key: 'pet-collection-v1',
        species: 'kitten',
        assets: { art: '/assets/aura/v1/packs/../../secret/render.json' },
      }),
    ).toBeUndefined()
  })
  it('rejects executable SVG values and interpolates bounded poses', () => {
    const data = JSON.parse(
      readFileSync('public/assets/aura/v1/packs/default/rare/kitten/render.json', 'utf8'),
    )
    const valid = validCollectionRig(data)
    const frames = valid.motion.actions.pet.keyframes
    expect(poseAt(frames, 0)).toEqual(frames[0]?.slice(1))
    expect(poseAt(frames, 100)).toEqual(frames.at(-1)?.slice(1))
    data.rig.layers.body[0].fill = 'url(https://example.com/evil)'
    expect(() => validCollectionRig(data)).toThrow()
  })
})
