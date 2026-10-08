import { describe, expect, it } from 'vitest'
import { passwordStrength, validateEmail, validateNickname, validatePassword } from './validation'

describe('validateEmail', () => {
  it('требует почту и ловит опечатки', () => {
    expect(validateEmail('  ')).toBe('Введите почту')
    expect(validateEmail('max@aura')).toBe('Похоже, в почте опечатка')
    expect(validateEmail(' max@aura.gg ')).toBeUndefined()
  })
})

describe('validatePassword', () => {
  it('при входе нужен любой непустой пароль', () => {
    expect(validatePassword('')).toBe('Введите пароль')
    expect(validatePassword('123')).toBeUndefined()
  })
  it('при регистрации — минимум 8 символов', () => {
    expect(validatePassword('1234567', { signup: true })).toBe('Минимум 8 символов')
    expect(validatePassword('12345678', { signup: true })).toBeUndefined()
  })
})

describe('validateNickname', () => {
  it('проверяет длину и символы, кириллица разрешена', () => {
    expect(validateNickname('mx')).toBe('От 3 до 24 символов')
    expect(validateNickname('max power')).toBe('Только буквы, цифры и знаки _ - .')
    expect(validateNickname('Хугин_01')).toBeUndefined()
  })
})

describe('passwordStrength', () => {
  it('растёт с длиной, регистром, цифрами и спецсимволами', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abcdefgh')).toBe(1)
    expect(passwordStrength('Abcdefgh')).toBe(2)
    expect(passwordStrength('Abcdefg1')).toBe(3)
    expect(passwordStrength('Abcdef1!')).toBe(4)
  })
})
