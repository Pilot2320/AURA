import { describe, expect, it } from 'vitest'
import { leavingSettings, settingsScope, updateSettingsDraft } from './draftState'

const profile = { pathname: '/home', search: { settings: 'profile' } }
describe('settings draft lifecycle', () => {
  it('blocks closing, section changes and navigating away', () => {
    const scope = settingsScope(profile)
    expect(leavingSettings(scope, profile, { pathname: '/home', search: {} })).toBe(true)
    expect(leavingSettings(scope, profile, { pathname: '/home', search: { settings: 'voice' } })).toBe(true)
    expect(leavingSettings(scope, profile, { pathname: '/shop', search: {} })).toBe(true)
  })
  it('allows navigation that keeps the same mounted user settings form', () => {
    expect(
      leavingSettings(settingsScope(profile), profile, {
        pathname: '/shop',
        search: { settings: 'profile', tab: 'inventory' },
      }),
    ).toBe(false)
  })
  it('distinguishes guilds and ignores a section already animating out', () => {
    const current = { pathname: '/g/one/c/chat', search: { clan: 'overview' } }
    const scope = settingsScope(current)
    expect(leavingSettings(scope, current, { pathname: '/g/two', search: { clan: 'overview' } })).toBe(true)
    expect(
      leavingSettings(scope, { ...current, search: { clan: 'channels' } }, { pathname: '/home', search: {} }),
    ).toBe(false)
    expect(settingsScope({ pathname: '/home', search: { clan: 'overview' } })).toBe('')
    expect(settingsScope({ pathname: '/login', search: { redirect: '/home' } })).toBe('')
  })
  it('tracks multiple forms independently and removes only the finished form', () => {
    const initial = new Map()
    const first = updateSettingsDraft(initial, 'profile', { label: 'Внешность', dirty: true, busy: false })
    const second = updateSettingsDraft(first, 'nickname', { label: 'Ник', dirty: true, busy: false })
    const saved = updateSettingsDraft(second, 'profile', { label: 'Внешность', dirty: false, busy: false })
    expect([...saved.keys()]).toEqual(['nickname'])
    expect(updateSettingsDraft(saved, 'nickname').size).toBe(0)
    expect(initial.size).toBe(0)
  })
  it('retains pending requests and avoids redundant registry updates', () => {
    const pending = { label: 'Steam', dirty: false, busy: true }
    const drafts = updateSettingsDraft(new Map(), 'steam', pending)
    expect(updateSettingsDraft(drafts, 'steam', { ...pending })).toBe(drafts)
    expect(updateSettingsDraft(drafts, 'absent')).toBe(drafts)
    expect(updateSettingsDraft(drafts, 'steam', { ...pending, busy: false }).size).toBe(0)
  })
})
