import { describe, expect, it } from 'vitest'
import { parseInvite } from './parseInvite'

describe('parseInvite', () => {
  it('принимает код и ссылку', () => {
    expect(parseInvite('nightraid')).toBe('nightraid')
    expect(parseInvite(' https://aura.gg/invite/night-raid_42 ')).toBe('night-raid_42')
  })
  it('отбрасывает мусор', () => {
    expect(parseInvite('')).toBeNull()
    expect(parseInvite('ab')).toBeNull()
    expect(parseInvite('код с пробелами')).toBeNull()
  })
})
