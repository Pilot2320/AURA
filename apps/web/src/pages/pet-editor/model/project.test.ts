import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSpeciesGrid } from '@/entities/shop'
import { createDefaultAnimations } from './helpers'
import { type PetDraft, readDraft, strokeLine, validateProject, writeDraft } from './project'

function project(): PetDraft {
  return {
    format: 'aura-pet-pixel-v1',
    fps: 4,
    activeState: 'idle',
    activeFrameIndex: 0,
    animations: createDefaultAnimations(getSpeciesGrid('kitten')),
    metadata: { name: 'Кот', description: '', price: 200, rarity: 'blue' },
  }
}
afterEach(() => vi.unstubAllGlobals())
describe('portable pixel projects', () => {
  it('round-trips dense pixels, independent states and frame IDs', () => {
    const p = project()
    const row = p.animations.walk[0]?.grid[0]
    if (!row) throw new Error('Missing fixture')
    row[0] = '#123456'
    const restored = validateProject(JSON.parse(JSON.stringify(p)))
    expect(restored).toEqual(p)
    expect(restored.animations.idle[0]?.grid[0]?.[0]).toBeNull()
  })
  it('rejects malformed grids, excessive frames, bad colors and timing', () => {
    const p = project()
    p.fps = 100
    expect(() => validateProject(p)).toThrow()
    p.fps = 4
    const row = p.animations.idle[0]?.grid[0]
    if (!row) throw new Error('Missing fixture')
    row[0] = 'url(x)'
    expect(() => validateProject(p)).toThrow()
    const big = project()
    big.animations.voice = Array.from({ length: 25 }, (_, i) => ({
      ...big.animations.voice[0],
      grid: createDefaultAnimations().idle[0]?.grid ?? [],
      id: String(i),
    }))
    expect(() => validateProject(big)).toThrow()
  })
  it('separates account drafts and preserves unreadable storage for recovery', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    })
    expect(writeDraft('a', project())).toBe('')
    expect(readDraft('a').data?.metadata.name).toBe('Кот')
    expect(readDraft('b').data).toBeNull()
    data.set('aura-pet-editor-v2:b', '{bad')
    expect(readDraft('b').error).not.toBe('')
    expect(data.get('aura-pet-editor-v2:b')).toBe('{bad')
  })
  it('joins fast pointer movements without gaps', () => {
    expect(strokeLine({ x: 0, y: 0 }, { x: 3, y: 3 })).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ])
  })
})
