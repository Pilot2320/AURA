const NICKNAME = /^[\p{L}\p{N}_.-]+$/u

/** Ник игрока: регистрация и настройки профиля. Текст ошибки или undefined. */
export function validateNickname(value: string): string | undefined {
  const v = value.trim()
  if (!v) return 'Придумайте ник'
  if (v.length < 3 || v.length > 24) return 'От 3 до 24 символов'
  if (!NICKNAME.test(v)) return 'Только буквы, цифры и знаки _ - .'
}
