import { describe, expect, it } from 'vitest'
import { normalizeCode } from './OtpInput'

describe('normalizeCode', () => {
  it('оставляет только цифры и обрезает до длины', () => {
    expect(normalizeCode('12 34-56')).toBe('123456')
    expect(normalizeCode('Ваш код: 987654321')).toBe('987654')
    expect(normalizeCode('12a', 4)).toBe('12')
  })
})
