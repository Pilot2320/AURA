import type { Message, User } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { candidateNick, EVERYONE, mentionCandidates } from './mentionCandidates'

const user = (id: string, nickname: string): User => ({
  id,
  nickname,
  initials: '',
  color: '#000',
  presence: 'online',
})
const users = new Map([
  ['me', user('me', 'hugin')],
  ['a', user('a', 'Саня')],
  ['b', user('b', 'munin')],
  ['c', user('c', 'санитар')],
])
const msg = (authorId: string): Message => ({
  id: authorId,
  channelId: 'ch',
  authorId,
  text: '',
  createdAt: '',
})

describe('mentionCandidates', () => {
  it('недавние авторы канала — первыми, себя не предлагаем, everyone — последним', () => {
    const list = mentionCandidates('', [msg('a'), msg('b')], users, 'me').map(candidateNick)
    expect(list).toEqual(['munin', 'Саня', 'санитар', EVERYONE])
  })
  it('без учёта регистра; начинается с запроса — выше, чем содержит', () => {
    expect(mentionCandidates('сан', [], users, 'me').map(candidateNick)).toEqual(['Саня', 'санитар'])
    expect(mentionCandidates('ни', [], users, 'me').map(candidateNick)).toEqual(['санитар'])
    expect(mentionCandidates('UN', [], users, 'me').map(candidateNick)).toEqual(['munin'])
  })
})
