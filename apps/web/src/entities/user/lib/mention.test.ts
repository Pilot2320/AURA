import { describe, expect, it } from 'vitest'
import { MENTION_SPLIT, mentionAt, mentionedNicks, mentionsNick } from './mention'

describe('упоминания', () => {
  it('кириллица, точка внутри ника, точка в конце предложения', () => {
    expect(mentionedNicks('Привет, @Саня и @qa.bot. Где @munin_2?')).toEqual(['Саня', 'qa.bot', 'munin_2'])
  })
  it('регистр не важен; почта — не упоминание', () => {
    expect(mentionsNick('@САНЯ го', 'Саня')).toBe(true)
    expect(mentionsNick('mail@Саня.ru', 'Саня')).toBe(false)
    expect(mentionsNick('@Саняша', 'Саня')).toBe(false)
  })
  it('split оставляет упоминание отдельным куском', () => {
    expect('го @Саня!'.split(MENTION_SPLIT)).toEqual(['го ', '@Саня', '!'])
  })
  it('набираемое упоминание перед курсором', () => {
    expect(mentionAt('привет @са', 10)).toEqual({ query: 'са', start: 7 })
    expect(mentionAt('@', 1)).toEqual({ query: '', start: 0 })
    expect(mentionAt('почта a@b', 9)).toBeUndefined()
    expect(mentionAt('@саня привет', 12)).toBeUndefined()
  })
})
