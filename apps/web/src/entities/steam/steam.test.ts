import { describe, expect, it } from 'vitest'
import { type SteamProfile, steamHours, validSteam } from './index'

const profile: SteamProfile = {
  steamId: '76561198000000000',
  ownershipVerified: false,
  shared: false,
  personaName: 'Игрок',
  visibility: 'private',
  gameDetailsAvailable: false,
  currentGame: null,
  gameCount: null,
  totalPlaytimeMinutes: null,
  games: [],
  fetchedAt: '2026-10-31T00:00:00Z',
  stale: false,
  nextOffset: null,
}
describe('Steam boundaries', () => {
  it('keeps hidden statistics distinct from zero and accepts stale snapshots', () => {
    expect(validSteam(profile).totalPlaytimeMinutes).toBeNull()
    expect(
      validSteam({ ...profile, stale: true, gameCount: 0, totalPlaytimeMinutes: 0 }).totalPlaytimeMinutes,
    ).toBe(0)
    expect(steamHours(90)).toBe('1,5 ч')
  })
  it('rejects nonadvancing pagination and malformed playtime', () => {
    expect(() => validSteam({ ...profile, nextOffset: 100 }, 100)).toThrow()
    expect(() => validSteam({ ...profile, totalPlaytimeMinutes: -1 })).toThrow()
    expect(() =>
      validSteam({ ...profile, games: [{ appId: 1, name: 'Игра', playtimeMinutes: NaN, recentMinutes: 0 }] }),
    ).toThrow()
  })
})
