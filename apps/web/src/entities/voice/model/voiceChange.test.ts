import type { VoiceSession } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { applyRoomChange, applySessionChange } from './voiceChange'

const change = (channelId: string, participantIds: string[]) => ({
  guildId: 'g',
  channelId,
  participantIds,
  mutedIds: [],
  deafenedIds: [],
})

describe('applyRoomChange', () => {
  it('добавляет, заменяет и убирает опустевшую комнату', () => {
    const one = applyRoomChange([], change('lobby', ['a']))
    expect(one).toEqual([{ channelId: 'lobby', participantIds: ['a'], mutedIds: [], deafenedIds: [] }])
    const two = applyRoomChange(one, change('lobby', ['a', 'b']))
    expect(two).toHaveLength(1)
    expect(two[0]?.participantIds).toEqual(['a', 'b'])
    expect(applyRoomChange(two, change('lobby', []))).toEqual([])
  })
})

describe('applySessionChange', () => {
  const session: VoiceSession = {
    guildId: 'g',
    channelId: 'lobby',
    channelName: 'Лобби',
    participantIds: ['me'],
    mutedIds: [],
    deafenedIds: [],
    speakingIds: [],
    pingMs: 0,
  }
  it('обновляет свой канал и не трогает чужие', () => {
    expect(applySessionChange(session, { ...change('lobby', ['me', 'b']), streamerId: 'b' })).toMatchObject({
      participantIds: ['me', 'b'],
      streamerId: 'b',
      channelName: 'Лобби',
    })
    expect(applySessionChange(session, change('other', ['x']))).toBe(session)
  })
})
