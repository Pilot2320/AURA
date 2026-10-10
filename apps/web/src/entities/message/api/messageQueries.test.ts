import type { Message } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { MESSAGE_PAGE, mergeLatest } from './messageQueries'

const at = (n: number) => new Date(2026, 9, 10, 12, 0, n).toISOString()
const msg = (n: number, over: Partial<Message> = {}): Message => ({
  id: `m${n}`,
  channelId: 'c',
  authorId: 'a',
  text: String(n),
  createdAt: at(n),
  ...over,
})
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => msg(from + i))

describe('mergeLatest', () => {
  it('сохраняет подгруженную раньше историю и обновляет свежую часть', () => {
    const old = range(1, 10)
    const fresh = [...range(6, 10).map((m) => ({ ...m, text: 'новый' })), msg(11)]
    const merged = mergeLatest(old, fresh)
    expect(merged.map((m) => m.id)).toEqual(range(1, 11).map((m) => m.id))
    expect(merged.at(-2)?.text).toBe('новый')
  })
  it('выбрасывает старое, если между ним и свежей страницей разрыв', () => {
    const old = range(1, 5)
    const fresh = range(100, 99 + MESSAGE_PAGE)
    expect(mergeLatest(old, fresh)).toEqual(fresh)
  })
  it('не тащит неотправленные (pending) — их заменит ответ сервера', () => {
    const old = [...range(1, 3), msg(0, { id: 'tmp', pending: true })]
    expect(mergeLatest(old, range(2, 4)).some((m) => m.pending)).toBe(false)
  })
  it('пустая свежая страница — всё удалено', () => {
    expect(mergeLatest(range(1, 3), [])).toEqual([])
  })
})
