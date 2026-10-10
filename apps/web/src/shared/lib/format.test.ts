import { describe, expect, it } from 'vitest'
import { formatDay, formatDuration, formatWhen } from './format'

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

describe('formatDay', () => {
  const now = new Date(2026, 9, 10, 12, 0)
  it('сегодня, вчера, дата словами; год — только для прошлых лет', () => {
    expect(formatDay(new Date(2026, 9, 10, 0, 5).toISOString(), now)).toBe('Сегодня')
    expect(formatDay(new Date(2026, 9, 9, 23, 59).toISOString(), now)).toBe('Вчера')
    expect(formatDay(new Date(2026, 9, 8, 12, 0).toISOString(), now)).toBe('8 октября')
    expect(formatDay(new Date(2025, 9, 8, 12, 0).toISOString(), now)).toBe('8 октября 2025 г.')
  })
})
