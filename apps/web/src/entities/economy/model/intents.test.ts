import { afterEach, describe, expect, it, vi } from 'vitest'
import { intentRequest } from '../api/economyQueries'
import { beginIntent, completeIntent, createIntent, isIntent, parseAurons, readIntents } from './intents'

const uid = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'
afterEach(() => vi.unstubAllGlobals())
describe('economic intentions', () => {
  it('restores tournament reserves without changing the guild, amount, sponsor flag or start', () => {
    const action = {
      kind: 'tournament' as const,
      guildId: other,
      title: 'Кубок',
      startsAt: '2026-11-10T18:00:00Z',
      teamsMax: 8,
      prize: 'Победителю',
      auronPrize: 100,
      prizeSponsored: false,
    }
    const intent = createIntent(uid, action, 'Резерв')
    const restored = readIntents(JSON.stringify([intent]))[0]
    expect(restored).toEqual(intent)
    expect(intentRequest(intent)).toEqual({
      path: `/guilds/${other}/tournaments`,
      body: {
        title: 'Кубок',
        startsAt: action.startsAt,
        teamsMax: 8,
        prize: 'Победителю',
        auronPrize: 100,
        prizeSponsored: false,
      },
    })
    expect(isIntent({ ...intent, action: { ...action, auronPrize: 1.5 } })).toBe(false)
  })
  it('preserves the complete admin pool and expected revision and rejects duplicate or zero weights', () => {
    const input = {
      name: 'Кейс',
      expectedRevision: 3,
      price: 50,
      enabled: false,
      pool: [{ item_id: 'pet-puppy-blue', weight: 100 }],
    }
    const intent = createIntent(uid, { kind: 'admin-case', id: 'puppies', input }, 'Кейс')
    expect(readIntents(JSON.stringify([intent]))[0]).toEqual(intent)
    expect(intentRequest(intent)).toEqual({ path: '/shop/admin/cases/puppies', method: 'PUT', body: input })
    expect(
      isIntent({
        ...intent,
        action: {
          kind: 'admin-case',
          id: 'puppies',
          input: { ...input, pool: [...input.pool, ...input.pool] },
        },
      }),
    ).toBe(false)
    expect(
      isIntent({
        ...intent,
        action: {
          kind: 'admin-case',
          id: 'puppies',
          input: { ...input, pool: [{ item_id: 'pet-puppy-blue', weight: 0 }] },
        },
      }),
    ).toBe(false)
  })
  it('restores shop actions with the original revision, instance ID, method and key', () => {
    const purchase = createIntent(
      uid,
      { kind: 'purchase', itemId: 'avatar_frame-classic-blue', revision: 7 },
      'Покупка',
    )
    expect(readIntents(JSON.stringify([purchase]))[0]).toEqual(purchase)
    expect(intentRequest(purchase)).toEqual({
      path: '/shop/items/avatar_frame-classic-blue/buy',
      body: { revision: 7 },
    })
    const equip = createIntent(uid, { kind: 'equip', category: 'avatar_frame', inventoryId: other }, 'Надеть')
    expect(intentRequest(equip)).toEqual({
      path: '/shop/equipment/avatar_frame',
      method: 'PUT',
      body: { inventoryId: other },
    })
    const box = createIntent(uid, { kind: 'case', caseId: 'basic', revision: 2 }, 'Кейс')
    const restoredBox = readIntents(JSON.stringify([box]))[0]
    expect(restoredBox).toBeDefined()
    if (!restoredBox) throw new Error('Missing saved case')
    expect(intentRequest(restoredBox)).toEqual({
      path: '/shop/cases/basic/open',
      body: { revision: 2 },
    })
    expect(() =>
      createIntent(uid, { kind: 'purchase', itemId: '../unsafe', revision: 1 }, 'Покупка'),
    ).toThrow()
    expect(() => createIntent(uid, { kind: 'purchase', itemId: 'frame', revision: 0 }, 'Покупка')).toThrow()
  })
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
