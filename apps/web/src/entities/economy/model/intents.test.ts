import { afterEach, describe, expect, it, vi } from 'vitest'
import { intentRequest } from '../api/economyQueries'
import { beginIntent, completeIntent, createIntent, isIntent, parseAurons, readIntents } from './intents'

const uid = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'
afterEach(() => vi.unstubAllGlobals())
describe('economic intentions', () => {
  it('keeps one pending action per account and only clears the matching key', () => {
    let data: string | null = null
    vi.stubGlobal('localStorage', {
      getItem: () => data,
      setItem: (_: string, value: string) => {
        data = value
      },
    })
    const first = beginIntent(uid, { kind: 'nickname', nickname: 'Raven' }, 'Ник')
    expect(() => beginIntent(uid, { kind: 'gift', recipientId: other, amount: 10 }, 'Подарок')).toThrow()
    beginIntent(other, { kind: 'gift', recipientId: uid, amount: 2 }, 'Другой аккаунт')
    completeIntent({ ...first, key: crypto.randomUUID() })
    expect(readIntents(data)).toHaveLength(2)
    completeIntent(first)
    expect(readIntents(data).map((i) => i.accountId)).toEqual([other])
  })
  it('blocks an operation when the original intent cannot be durably saved', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('storage denied')
      },
    })
    expect(() => beginIntent(uid, { kind: 'nickname', nickname: 'Raven' }, 'Ник')).toThrow('storage denied')
  })
  it('round-trips a gift with the original recipient, amount and key after reload', () => {
    const intent = createIntent(uid, { kind: 'gift', recipientId: other, amount: 15 }, 'Подарок')
    const restored = readIntents(JSON.stringify([intent]))[0]
    expect(restored).toEqual(intent)
    expect(intentRequest(restored ?? intent)).toEqual({
      path: '/economy/gifts',
      body: { recipientId: other, amount: 15 },
    })
    expect(createIntent(uid, intent.action, intent.label).key).not.toBe(intent.key)
  })
  it('retains yesterday when replaying a task across midnight', () => {
    const intent = createIntent(uid, { kind: 'claim', taskId: 'conversation', day: '2026-10-30' }, 'Награда')
    expect(intentRequest(intent).body).toEqual({ day: '2026-10-30' })
  })
  it('does not accept altered storage or multiple pending operations for one account', () => {
    const intent = createIntent(uid, { kind: 'nickname', nickname: 'Raven' }, 'Ник')
    expect(() => readIntents(JSON.stringify([intent, intent]))).toThrow()
    expect(isIntent({ ...intent, action: { kind: 'mint', amount: 99999 } })).toBe(false)
    expect(isIntent({ ...intent, action: { kind: 'gift', recipientId: other, amount: 1.5 } })).toBe(false)
    expect(() => readIntents('{broken')).toThrow()
  })
  it('parses whole amounts without parseInt truncation or scientific notation', () => {
    for (const value of ['0', '-2', '10.9', '150abc', '1e2', '1000001', ''])
      expect(parseAurons(value)).toBeNull()
    expect(parseAurons(' 150 ')).toBe(150)
    expect(parseAurons('1000000')).toBe(1_000_000)
  })
})
