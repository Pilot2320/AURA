import { describe, expect, it } from 'vitest'
import { lookInputError, sameLook } from './lookForm'

describe('look form save state', () => {
  it('treats empty and canonical equivalent look values as saved', () => {
    expect(sameLook({}, null)).toBe(true)
    expect(
      sameLook(
        { frame: 'accent', page: { games: ['CS2'], links: [] } },
        { page: { games: ['CS2'] }, frame: 'accent' },
      ),
    ).toBe(true)
    expect(sameLook({ frame: 'accent' }, { frame: 'double' })).toBe(true)
    expect(sameLook({ status: { text: 'Один' } }, { status: { text: 'Другой' } })).toBe(false)
  })
  it('keeps incomplete or oversized links from being silently discarded by save', () => {
    expect(lookInputError('', 'https://example.com')).toBe('')
    expect(lookInputError('', 'https:/')).not.toBe('')
    expect(lookInputError('', 'http://example.com')).not.toBe('')
    expect(lookInputError('', Array(6).fill('https://example.com').join('\n'))).not.toBe('')
  })
  it('accepts typing separators and explains the game count limit', () => {
    expect(lookInputError('CS2, Dota 2, ', '')).toBe('')
    expect(lookInputError('1,2,3,4,5,6,7', '')).not.toBe('')
  })
})
