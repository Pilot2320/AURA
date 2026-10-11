import type { LiveStream } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { applyFeaturedChange, applyStreamChange } from './streamChange'

const s = (over: Partial<LiveStream>): LiveStream => ({
  id: 's1',
  hostId: 'h',
  title: 'Ранкед',
  viewers: 0,
  status: 'live',
  ...over,
})

describe('applyFeaturedChange', () => {
  it('новый эфир появляется, число зрителей обновляется', () => {
    expect(applyFeaturedChange(null, s({}))?.id).toBe('s1')
    expect(applyFeaturedChange(s({ following: true }), s({ viewers: 5 }))).toMatchObject({
      viewers: 5,
      following: true,
    })
  })
  it('закончился показанный — пусто; закончился другой — текущий остаётся', () => {
    expect(applyFeaturedChange(s({}), s({ status: 'ended' }))).toBeNull()
    const cur = s({ id: 's2' })
    expect(applyFeaturedChange(cur, s({ status: 'ended' }))).toBe(cur)
  })
})

describe('applyStreamChange', () => {
  it('обновляет свою карточку и сохраняет подписку', () => {
    expect(applyStreamChange(s({ following: true }), s({ status: 'ended', following: false }))).toMatchObject(
      {
        status: 'ended',
        following: true,
      },
    )
    expect(applyStreamChange(s({ id: 'x' }), s({}))?.id).toBe('x')
  })
})
