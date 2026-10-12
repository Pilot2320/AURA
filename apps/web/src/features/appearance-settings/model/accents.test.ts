import { describe, expect, it } from 'vitest'
import { accents, accentVars } from './accents'

describe('accentVars', () => {
  it('у каждого оттенка — все переменные, текст свой для темы', () => {
    for (const a of accents) {
      const dark = accentVars(a.id, 'dark')
      expect(Object.keys(dark)).toEqual([
        '--accent',
        '--accent-rgb',
        '--accent-hi',
        '--accent-lo',
        '--accent-contrast',
        '--accent-text',
      ])
      expect(dark['--accent-text']).toBe(a.textDark)
      expect(accentVars(a.id, 'light')['--accent-text']).toBe(a.textLight)
      expect(a.rgb).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/)
    }
  })
})
