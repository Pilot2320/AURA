import { describe, expect, it } from 'vitest'
import { cleanLook } from './look'

describe('cleanLook', () => {
  it('оставляет известное и обрезает длинное', () => {
    const look = cleanLook({
      nick: { style: 'glow', colors: ['#ffffff', '#8b5cff'], emblem: 'crown' },
      frame: 'gold',
      status: { emoji: '🎯🎯🎯🎯🎯', text: `  ${'а'.repeat(80)}  ` },
      page: { scene: 'teal', accent: '#ff0000', games: ['CS2', ' ', 'Dota 2', '1', '2', '3', '4', '5'] },
    })
    expect(look?.nick).toBeUndefined()
    expect(look?.frame).toBeUndefined()
    expect(look?.page?.scene).toBeUndefined()
    expect(look?.page?.accent).toBeUndefined()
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

  it('ссылки — только https без кавычек, галерея — только адреса media', () => {
    const look = cleanLook({
      page: {
        links: ['https://steamcommunity.com/id/x', 'javascript:alert(1)', 'http://t.me/x', 'https://a.b/")x'],
        gallery: [
          { fileId: 'f1', url: '/media/files/f1' },
          { fileId: 'f2', url: 'javascript:alert(1)' },
          { fileId: 'f3', url: '//evil.example/x.png' },
        ],
        accent: 'red',
      },
      card: { pattern: 'stripes', colors: ['#112233', '#445566'] },
    } as never)
    expect(look?.page?.links).toEqual(['https://steamcommunity.com/id/x'])
    expect(look?.page?.gallery).toEqual([{ fileId: 'f1', url: '/media/files/f1' }])
    expect(look?.page?.accent).toBeUndefined()
    expect(look?.card).toBeUndefined()
  })

  it('мусор вместо объекта — без оформления', () => {
    expect(cleanLook(null)).toBeUndefined()
    expect(cleanLook('look')).toBeUndefined()
  })
})
