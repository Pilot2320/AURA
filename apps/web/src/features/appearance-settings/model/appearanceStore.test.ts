import { describe, expect, it } from 'vitest'
import { appearancePrefs } from './appearanceStore'

describe('appearance preferences', () => {
  it('исключает старое оформление и сохраняет настройки читаемости', () => {
    expect(
      appearancePrefs({
        theme: 'light',
        accent: 'teal',
        homeScene: 'pink',
        collectibleGlass: 'on',
        reduceTransparency: true,
        motion: 'reduced',
        sceneMotion: false,
        density: 'compact',
        chatText: 'lg',
      }),
    ).toEqual({
      reduceTransparency: true,
      motion: 'reduced',
      sceneMotion: false,
      winterSounds: false,
      density: 'compact',
      chatText: 'lg',
    })
  })

  it('использует безопасные значения для отсутствующих и неверных настроек', () => {
    expect(appearancePrefs(null)).toEqual(
      appearancePrefs({
        theme: 'light',
        reduceTransparency: 'yes',
        motion: 'unknown',
        density: 'tight',
        chatText: 'huge',
      }),
    )
  })
})
