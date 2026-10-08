import type { VoiceSession } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { applySpeaking } from './speaking'

const session: VoiceSession = {
  guildId: 'night-raid',
  channelId: 'lobby',
  channelName: 'Лобби',
  mutedIds: [],
  deafenedIds: [],
  participantIds: ['u-anya', 'u-den'],
  speakingIds: [],
  pingMs: 24,
}

describe('applySpeaking', () => {
  it('добавляет и убирает говорящего', () => {
    const on = applySpeaking(session, { channelId: 'lobby', userId: 'u-anya', speaking: true })
    expect(on.speakingIds).toEqual(['u-anya'])
    const off = applySpeaking(on, { channelId: 'lobby', userId: 'u-anya', speaking: false })
    expect(off.speakingIds).toEqual([])
  })
  it('игнорирует чужой канал и тех, кого нет в лобби', () => {
    expect(applySpeaking(session, { channelId: 'other', userId: 'u-anya', speaking: true })).toBe(session)
    expect(applySpeaking(session, { channelId: 'lobby', userId: 'u-x', speaking: true })).toBe(session)
  })
  it('не дублирует уже говорящего', () => {
    const on = applySpeaking(session, { channelId: 'lobby', userId: 'u-den', speaking: true })
    expect(applySpeaking(on, { channelId: 'lobby', userId: 'u-den', speaking: true })).toBe(on)
  })
})
