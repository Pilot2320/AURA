import { describe, expect, it } from 'vitest'
import { matchesSettings, settingsSections } from './sections'
import { parseSettingsSearch, userSettingsSections } from './settingsNav'

describe('settings discovery', () => {
  it('covers each existing settings URL once', () => {
    expect(settingsSections.map((section) => section.id).toSorted()).toEqual(
      [...userSettingsSections].toSorted(),
    )
    expect(new Set(settingsSections.map((section) => section.label)).size).toBe(settingsSections.length)
  })
  it('finds actions and aliases independently of the displayed section name', () => {
    const find = (query: string) =>
      settingsSections.filter((section) => matchesSettings(section, query)).map((section) => section.id)
    expect(find('сменить пароль')).toEqual(['account'])
    expect(find('РАЗМЕР ТЕКСТА')).toEqual(['appearance'])
    expect(find('кошелек')).toEqual(['wallet'])
    expect(find('микрофон')).toEqual(['voice'])
    expect(find('персональные данные')).toEqual(['privacy'])
    expect(find('куки')).toEqual(['privacy'])
    expect(parseSettingsSearch({ settings: 'privacy' }).settings).toBe('privacy')
    expect(find('шрифт ника')).toEqual([])
    expect(find('любимые игры')).toEqual(['profile'])
    expect(parseSettingsSearch({ settings: 'look' }).settings).toBe('profile')
  })
})
