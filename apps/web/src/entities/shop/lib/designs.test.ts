import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { resolveTheme, themes } from '@/shared/themes/aura/engine.js'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { knownRenderer, rarityNames, validShopId } from './catalog'
import { designItems } from './designs'

describe('authored appearance collection', () => {
  it('resolves 25 themes and 72 frames only for the declared category and rarity', () => {
    expect(themes).toHaveLength(25)
    expect(themes.filter((t) => t.animated)).toHaveLength(10)
    expect(designItems).toHaveLength(169)
    expect(new Set(designItems.map((i) => i.id)).size).toBe(169)
    for (const item of designItems) {
      expect(validShopId(item.id)).toBe(true)
      if (item.category)
        expect(
          knownRenderer({ category: item.category, rarity: item.rarity, definition: item.definition }),
        ).not.toBeNull()
      for (const url of Object.values(item.definition.assets ?? {}))
        expect(existsSync(`public${url}`), url).toBe(true)
    }
    for (const t of themes) {
      expect(
        resolveTheme({ category: 'theme', rarity: t.shopRarity, definition: { renderer_key: t.rendererKey } })
          ?.id,
      ).toBe(t.id)
      expect(
        resolveTheme({ category: 'pet', rarity: t.shopRarity, definition: { renderer_key: t.rendererKey } }),
      ).toBeNull()
      expect(
        resolveTheme({ category: 'theme', rarity: 'invalid', definition: { renderer_key: t.rendererKey } }),
      ).toBeNull()
    }
    expect(rarityNames.gold).toBe('Мифический')
    expect(rarityNames.red).toBe('Легендарный')
  })
  it('keeps all 144 profile originals and static posters; unknown artwork never becomes a remote URL', () => {
    const originals = JSON.parse(readFileSync('../../AURA Profile/catalog.json', 'utf8')) as {
      id: string
      file: string
      sha256: string
    }[]
    expect(originals).toHaveLength(144)
    for (const p of originals) {
      const data = readFileSync(`public/assets/aura-profile/v1/${p.file}`)
      expect(createHash('sha256').update(data).digest('hex'), p.id).toBe(p.sha256)
      expect(data.toString()).not.toMatch(
        /<script|<foreignObject|(?:href|src)\s*=\s*["'](?:https?:|\/\/|javascript:)/i,
      )
      expect(existsSync(`public/assets/aura-profile/v1/posters/${p.id}.png`)).toBe(true)
    }
    expect(
      resolveProfileArt('frame', { rendererKey: 'https://example.com/frame.svg', rarity: 'gold' }),
    ).toBeUndefined()
  })
})
