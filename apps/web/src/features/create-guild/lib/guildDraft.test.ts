import { describe, expect, it } from 'vitest'
import { suggestTag, validateGuildName, validateTag } from './guildDraft'

describe('suggestTag', () => {
  it('берёт первые буквы слов, до трёх', () => {
    expect(suggestTag('Night Raid')).toBe('NR')
    expect(suggestTag('клан северных воронов и друзей')).toBe('КСВ')
  })
  it('для одного слова — первые две буквы', () => {
    expect(suggestTag('Speedrun')).toBe('SP')
  })
  it('пустое название — пустой тег', () => {
    expect(suggestTag('   ')).toBe('')
  })
})

describe('validateGuildName', () => {
  it('проверяет длину', () => {
    expect(validateGuildName('')).toBe('Придумайте название')
    expect(validateGuildName('NR')).toBe('От 3 до 32 символов')
    expect(validateGuildName('Night Raid')).toBeUndefined()
  })
})

describe('validateTag', () => {
  it('2–4 буквы или цифры', () => {
    expect(validateTag('N')).toBe('От 2 до 4 символов')
    expect(validateTag('N-R')).toBe('Только буквы и цифры')
    expect(validateTag('ВР1')).toBeUndefined()
  })
})
