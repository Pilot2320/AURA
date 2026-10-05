/** Подпись индикатора печати по никам тех, кто сейчас печатает. */
export function typingLabel(names: string[]): string | null {
  if (names.length === 0) return null
  if (names.length === 1) return `${names[0]} печатает…`
  if (names.length === 2) return `${names[0]} и ${names[1]} печатают…`
  return 'Несколько человек печатают…'
}
