import { describe, expect, it } from 'vitest'
import { safeRedirect } from './useAuth'

describe('safeRedirect', () => {
  it('пропускает внутренние пути', () => {
    expect(safeRedirect('/g/1/c/2?x=1#m')).toBe('/g/1/c/2?x=1#m')
    expect(safeRedirect('/home')).toBe('/home')
  })

  it('не уводит на чужой сайт', () => {
    const backslash = String.fromCharCode(92)
    const bad: unknown[] = [
      '//evil.com',
      `/${backslash}evil.com`,
      `/${backslash}/evil.com`,
      `${backslash}${backslash}evil.com`,
      'https://evil.com',
      'javascript:alert(1)',
      '/ /evil',
      ' /home',
      '/\t/evil.com',
      null,
      42,
    ]
    for (const target of bad) expect(safeRedirect(target)).toBe('/')
  })
})
