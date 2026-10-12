import type { Message } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { continuesGroup } from './feed'

const msg = (over: Partial<Message>): Message => ({
  id: 'm',
  channelId: 'c',
  authorId: 'a',
  text: 'привет',
  createdAt: new Date(2026, 9, 10, 12, 0).toISOString(),
  ...over,
})

describe('continuesGroup', () => {
  const first = msg({ id: '1' })
  it('тот же автор в пределах 5 минут — одна группа', () => {
    expect(
      continuesGroup(first, msg({ id: '2', createdAt: new Date(2026, 9, 10, 12, 4).toISOString() })),
    ).toBe(true)
  })
  it('другой автор, долгая пауза, первое сообщение — новая группа', () => {
    expect(continuesGroup(first, msg({ id: '2', authorId: 'b' }))).toBe(false)
    expect(
      continuesGroup(first, msg({ id: '2', createdAt: new Date(2026, 9, 10, 12, 6).toISOString() })),
    ).toBe(false)
    expect(continuesGroup(undefined, first)).toBe(false)
  })
  it('ответ всегда начинает группу — у цитаты должен быть автор', () => {
    expect(continuesGroup(first, msg({ id: '2', text: '↪00000001\nсогласен' }))).toBe(false)
  })
  it('новый день — новая группа, даже через минуту', () => {
    const late = msg({ id: '1', createdAt: new Date(2026, 9, 9, 23, 59, 30).toISOString() })
    expect(
      continuesGroup(late, msg({ id: '2', createdAt: new Date(2026, 9, 10, 0, 0, 10).toISOString() })),
    ).toBe(false)
  })
})
