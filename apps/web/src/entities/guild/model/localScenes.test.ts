import type { GuildScene } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { useLocalScenes, withLocalScene } from './localScenes'

type GuildLike = { id: string; scene?: GuildScene }
const guild = (id: string, scene?: GuildScene): GuildLike => ({ id, scene })

describe('withLocalScene', () => {
  it('подставляет запомненную сцену, если core её не прислал', () => {
    useLocalScenes.getState().remember('g1', 'teal')
    expect(withLocalScene(guild('g1')).scene).toBe('teal')
  })
  it('сцена с сервера главнее локальной', () => {
    useLocalScenes.getState().remember('g2', 'teal')
    expect(withLocalScene(guild('g2', 'gold')).scene).toBe('gold')
  })
  it('без сцены остаётся без сцены', () => {
    expect(withLocalScene(guild('unknown')).scene).toBeUndefined()
  })
})
