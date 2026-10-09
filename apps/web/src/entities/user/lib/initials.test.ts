import { describe, expect, it } from 'vitest'
import { initialsOf } from './initials'

describe('initialsOf', () => {
  it('первая буква и первая согласная после неё — как в сервисе', () => {
    expect(initialsOf('lizzy')).toBe('LZ')
    expect(initialsOf('maxwell')).toBe('MX')
    expect(initialsOf('qa-bot')).toBe('QB')
    expect(initialsOf('Хугин_01')).toBe('ХГ')
  })
  it('без согласных — первые две буквы, одна буква — она одна', () => {
    expect(initialsOf('aia')).toBe('AI')
    expect(initialsOf('x')).toBe('X')
    expect(initialsOf('__')).toBe('?')
  })
})
