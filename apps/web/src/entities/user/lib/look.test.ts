import { describe, expect, it } from 'vitest'
import { cleanLook } from './look'

describe('cleanLook', () => {
  it('оставляет известное и обрезает длинное', () => {
    const look = cleanLook({
      nick: { style: 'glow', colors: ['#ffffff', '#8b5cff'], emblem: 'crown' },
      frame: 'gold',
      status: { emoji: '🎯🎯🎯🎯🎯', text: `  ${'а'.repeat(80)}  ` },
      page: { scene: 'teal', games: ['CS2', ' ', 'Dota 2', '1', '2', '3', '4', '5'] },
    })
    expect(look?.nick).toEqual({ style: 'glow', colors: ['#ffffff', '#8b5cff'], emblem: 'crown' })
    expect(look?.frame).toBe('gold')
    expect(look?.status?.text).toHaveLength(60)
    expect(look?.page?.games).toEqual(['CS2', 'Dota 2', '1', '2', '3', '4'])
  })

  it('чужие значения и CSS-инъекции в цветах выбрасывает', () => {
    const look = cleanLook({
      nick: { style: 'rainbow', colors: ['#fff', 'red'] },
      frame: 'skull',
      status: { text: '' },
    } as never)
    expect(look).toBeUndefined()
    expect(cleanLook({ nick: { style: 'plain', colors: ['url(x)', '#000000'] } } as never)).toBeUndefined()
  })

  it('мусор вместо объекта — без оформления', () => {
    expect(cleanLook(null)).toBeUndefined()
    expect(cleanLook('look')).toBeUndefined()
  })
})
