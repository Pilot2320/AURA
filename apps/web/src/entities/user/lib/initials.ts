const VOWELS = new Set('aeiouyаеёиоуыэюя')

/**
 * Инициалы как у сервиса (docs/team/backend.md, «Общее правило для User.initials»): первая буква ника
 * и первая согласная после неё, заглавными; согласной нет — первые две буквы; одна буква — она одна.
 * Нужны фронту для предпросмотра, пока новый ник не сохранён.
 */
export function initialsOf(nickname: string): string {
  const letters = [...nickname].filter((ch) => /\p{L}/u.test(ch))
  const [first, ...rest] = letters
  if (!first) return '?'
  const consonant = rest.find((ch) => !VOWELS.has(ch.toLowerCase()))
  return (first + (consonant ?? rest[0] ?? '')).toUpperCase()
}
