import { describe, expect, it } from 'vitest'
import { desktopPlatform } from './platform'

describe('desktopPlatform', () => {
  it('выбирает Windows и macOS, включая сенсорный Windows', () => {
    expect(desktopPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe('windows')
    expect(desktopPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 5)).toBe('windows')
    expect(desktopPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('mac')
  })

  it('исключает телефоны, iPad с настольным UA и неподдерживаемые системы', () => {
    expect(desktopPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBeNull()
    expect(desktopPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBeNull()
    expect(desktopPlatform('Mozilla/5.0 (Linux; Android 14)', 5)).toBeNull()
    expect(desktopPlatform('Mozilla/5.0 (Windows NT 10.0; Mobile)', 5)).toBeNull()
    expect(desktopPlatform('Mozilla/5.0 (X11; Linux x86_64)', 0)).toBeNull()
  })
})
