import { describe, expect, it } from 'vitest'
import { formatDuration } from './format'

describe('formatDuration', () => {
  it('форматирует часы, минуты и секунды', () => {
    expect(formatDuration(2 * 3600 + 14 * 60 + 33)).toBe('02:14:33')
  })
  it('не уходит в минус', () => {
    expect(formatDuration(-5)).toBe('00:00:00')
  })
})
