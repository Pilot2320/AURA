import { describe, expect, it } from 'vitest'
import { mentions, shouldNotify } from './shouldNotify'

const base = { fromMe: false, viewing: false, level: 'all' as const, mentionsMe: false }

describe('mentions', () => {
  it('находит @ник целым словом без учёта регистра', () => {
    expect(mentions('го в лобби, @QA-bot', 'qa-bot')).toBe(true)
    expect(mentions('@qa-bot2 привет', 'qa-bot')).toBe(false)
    expect(mentions('qa-bot без собаки', 'qa-bot')).toBe(false)
  })
})

describe('shouldNotify', () => {
  it('не уведомляет о своих сообщениях и об открытом канале', () => {
    expect(shouldNotify({ ...base, fromMe: true })).toBe(false)
    expect(shouldNotify({ ...base, viewing: true })).toBe(false)
  })
  it('уровень клана: все, только упоминания, ничего', () => {
    expect(shouldNotify(base)).toBe(true)
    expect(shouldNotify({ ...base, level: 'mentions' })).toBe(false)
    expect(shouldNotify({ ...base, level: 'mentions', mentionsMe: true })).toBe(true)
    expect(shouldNotify({ ...base, level: 'none', mentionsMe: true })).toBe(false)
  })
  it('скрытый канал беспокоит только упоминаниями', () => {
    expect(shouldNotify({ ...base, hiddenChannel: true })).toBe(false)
    expect(shouldNotify({ ...base, hiddenChannel: true, mentionsMe: true })).toBe(true)
  })
})
