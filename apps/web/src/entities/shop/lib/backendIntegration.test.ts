import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { intentRequest } from '@/entities/economy/api/economyQueries'
import { createIntent, readIntents } from '@/entities/economy/model/intents'
import { canonicalProject, type PetProject } from '@/shared/lib/petProject'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { knownRenderer } from './catalog'
import { designItems } from './designs'
import { equippedLook } from './equippedLook'
import { pixelResources } from './pixelResources'

const uid = '00000000-0000-4000-8000-000000000001'
function project(): PetProject {
  const grid = Array.from({ length: 36 }, () => Array.from({ length: 32 }, () => null as string | null))
  const row = grid[0]
  if (!row) throw new Error('Missing fixture row')
  row[0] = '#112233'
  return {
    format: 'aura-pet-pixel-v1',
    fps: 6,
    metadata: { name: 'Питомец', description: '', price: 50, rarity: 'blue' },
    animations: {
      idle: [{ id: 'idle-1', grid }],
      walk: [{ id: 'walk-1', grid }],
      voice: [{ id: 'voice-1', grid }],
      sleep: [{ id: 'sleep-1', grid }],
    },
  }
}
describe('backend 0.3.0 frontend integration', () => {
  it('uses every actual server avatar key/rarity and preserves independent frame and photo look', () => {
    const server = JSON.parse(readFileSync('../../services/core/priv/avatar_renderers.json', 'utf8')) as {
      renderer_key: string
      rarity: string
    }[]
    expect(server).toHaveLength(72)
    for (const a of server) {
      const item = designItems.find((i) => i.rendererKey === a.renderer_key)
      expect(item?.category).toBe('avatar')
      expect(item?.rarity).toBe(a.rarity)
      expect(resolveProfileArt('avatar', { rendererKey: a.renderer_key, rarity: a.rarity })).toBeDefined()
      expect(item?.definition.assets).toBeUndefined()
    }
    const item = designItems.find((i) => i.kind === 'avatar')
    if (!item) throw new Error('Missing avatar')
    const base = { frame: 'ice' as const }
    const appearance = equippedLook(base, [
      {
        inventoryId: uid,
        itemId: item.id,
        category: 'avatar',
        rarity: item.rarity,
        name: item.name,
        definition: item.definition,
      },
    ])
    expect(appearance?.equippedAvatar?.rendererKey).toBe(item.rendererKey)
    expect(appearance?.frame).toBe('ice')
    expect(equippedLook(base, [])).toBe(base)
  })
  it('restricts pixel resources to a matching pair of immutable publication routes', () => {
    const definition = {
      renderer_key: 'pet-pixel-v1',
      assets: {
        project: `/api/shop/pet-resources/${uid}/project`,
        poster: `/api/shop/pet-resources/${uid}/portrait`,
      },
    }
    expect(pixelResources(definition)).not.toBeNull()
    expect(knownRenderer({ category: 'pet', rarity: 'blue', definition })?.species).toBe('custom')
    expect(
      pixelResources({
        ...definition,
        assets: { ...definition.assets, project: 'https://evil.test/project' },
      }),
    ).toBeNull()
    expect(
      pixelResources({ ...definition, assets: { ...definition.assets, poster: '/assets/other.png' } }),
    ).toBeNull()
    expect(
      knownRenderer({ category: 'pet', rarity: 'blue', definition: { renderer_key: 'pet-pixel-v1' } }),
    ).toBeNull()
  })
  it('preserves all frames and the same key/revisions across saved draft and publication recovery', () => {
    const p = canonicalProject({ ...project(), activeState: 'idle', extra: 'discarded' })
    expect(Object.keys(p).sort()).toEqual(['animations', 'format', 'fps', 'metadata'])
    const save = createIntent(
      uid,
      { kind: 'pet-project', id: 'my-pet', project: p, expectedRevision: 4 },
      'Сохранить',
    )
    const restored = readIntents(JSON.stringify([save]))[0]
    if (!restored) throw new Error('Missing saved intent')
    expect(restored).toEqual(save)
    expect(intentRequest(restored)).toEqual({
      method: 'PUT',
      path: '/shop/admin/pet-projects/my-pet',
      body: { expectedRevision: 4, project: p },
    })
    const publish = createIntent(
      uid,
      {
        kind: 'pet-publish',
        id: 'my-pet',
        itemId: 'my-pet',
        expectedProjectRevision: 5,
        expectedRevision: 3,
        enabled: true,
      },
      'Опубликовать',
    )
    expect(readIntents(JSON.stringify([publish]))[0]?.key).toBe(publish.key)
    expect(intentRequest(publish).body).toEqual({
      expectedProjectRevision: 5,
      expectedRevision: 3,
      itemId: 'my-pet',
      enabled: true,
    })
    const invalid = project()
    const invalidRow = invalid.animations.sleep[0]?.grid[0]
    if (!invalidRow) throw new Error('Missing fixture row')
    invalidRow[0] = 'url(javascript:bad)'
    expect(() => canonicalProject(invalid)).toThrow()
  })
})
