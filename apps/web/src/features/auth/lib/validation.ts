/** Проверки форм входа и регистрации. Возвращают текст ошибки или undefined. */

export { validateNickname } from '@/entities/user'

export type FieldErrors<K extends string> = Partial<Record<K, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | undefined {
  const v = value.trim()
  if (!v) return 'Введите почту'
  if (!EMAIL.test(v)) return 'Похоже, в почте опечатка'
}

export function validatePassword(value: string, { signup = false } = {}): string | undefined {
  if (!value) return 'Введите пароль'
  if (signup && value.length < 8) return 'Минимум 8 символов'
}

export const hasErrors = (errors: FieldErrors<string>) => Object.values(errors).some(Boolean)

/** Надёжность пароля от 0 до 4: длина, разный регистр, цифры, спецсимволы или длинная фраза */
export function passwordStrength(value: string): 0 | 1 | 2 | 3 | 4 {
  if (!value) return 0
  let score = 0
  if (value.length >= 8) score++
  if (/\p{Ll}/u.test(value) && /\p{Lu}/u.test(value)) score++
  if (/\p{N}/u.test(value)) score++
  if (/[^\p{L}\p{N}]/u.test(value) || value.length >= 14) score++
  return score as 0 | 1 | 2 | 3 | 4
}

export const strengthLabels = ['', 'Слабый', 'Так себе', 'Хороший', 'Надёжный'] as const
