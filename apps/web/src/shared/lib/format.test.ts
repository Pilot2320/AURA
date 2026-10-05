import { describe, expect, it } from 'vitest'
import { formatDuration, formatWhen } from './format'

describe('formatDuration', () => {
  it('форматирует часы, минуты и секунды', () => {
    expect(formatDuration(2 * 3600 + 14 * 60 + 33)).toBe('02:14:33')
  })
  it('не уходит в минус', () => {
    expect(formatDuration(-5)).toBe('00:00:00')
  })
})

describe('formatWhen', () => {
  const now = new Date(2026, 9, 5, 18, 0)
  it('сегодня — время, вчера — слово, раньше — дата', () => {
    expect(formatWhen(new Date(2026, 9, 5, 9, 7).toISOString(), now)).toBe('09:07')
    expect(formatWhen(new Date(2026, 9, 4, 23, 50).toISOString(), now)).toBe('вчера')
    expect(formatWhen(new Date(2026, 9, 1, 12, 0).toISOString(), now)).toBe('01.10')
  })
})
