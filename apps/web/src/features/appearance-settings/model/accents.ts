/**
 * Акцентный цвет интерфейса — выбор игрока. Для каждого оттенка подобраны:
 * hi/lo — края градиента кнопок, contrast — текст на акцентной заливке,
 * textDark/textLight — акцентный текст на тёмной и светлой теме (контраст не ниже 4.5:1, проверено расчётом).
 */
export interface Accent {
  id: AccentId
  label: string
  /** Сам цвет, «r g b» — для rgb(var(--accent-rgb) / альфа) */
  rgb: string
  hex: string
  hi: string
  lo: string
  contrast: string
  textDark: string
  textLight: string
}

export type AccentId = 'violet' | 'indigo' | 'azure' | 'teal' | 'crimson' | 'purple'

/**
 * Только глубокие оттенки: сочетаются с фиолетовой сценой и логотипом, белый текст на заливке читается не хуже,
 * чем на фирменном фиолетовом. Яркие жёлтый и зелёный (1.13) убраны — спорили с фоном и требовали тёмного текста.
 */
export const accents: readonly Accent[] = [
  {
    id: 'violet',
    label: 'Фиолетовый',
    rgb: '139 92 255',
    hex: '#8b5cff',
    hi: '#a382ff',
    lo: '#6a3be8',
    contrast: '#fff',
    textDark: '#c9bcff',
    textLight: '#6a3ff0',
  },
  {
    id: 'indigo',
    label: 'Индиго',
    rgb: '99 102 241',
    hex: '#6366f1',
    hi: '#8b8ef8',
    lo: '#4646d6',
    contrast: '#fff',
    textDark: '#c3c5ff',
    textLight: '#4338ca',
  },
  {
    id: 'azure',
    label: 'Лазурь',
    rgb: '47 126 240',
    hex: '#2f7ef0',
    hi: '#5c9df5',
    lo: '#1d63cf',
    contrast: '#fff',
    textDark: '#a9cdff',
    textLight: '#1452ad',
  },
  {
    id: 'teal',
    label: 'Бирюза',
    rgb: '12 138 128',
    hex: '#0c8a80',
    hi: '#23a99c',
    lo: '#08706a',
    contrast: '#fff',
    textDark: '#8fe6dc',
    textLight: '#0b6b62',
  },
  {
    id: 'crimson',
    label: 'Алый',
    rgb: '232 54 90',
    hex: '#e8365a',
    hi: '#f2647f',
    lo: '#c41d43',
    contrast: '#fff',
    textDark: '#ffb3c2',
    textLight: '#b8173a',
  },
  {
    id: 'purple',
    label: 'Пурпур',
    rgb: '176 63 208',
    hex: '#b03fd0',
    hi: '#c66be0',
    lo: '#8e27b0',
    contrast: '#fff',
    textDark: '#ebb3ff',
    textLight: '#8a1fa8',
  },
]

/** Неизвестный id (цвет убрали из палитры) — фирменный фиолетовый */
export const accentById = (id: AccentId): Accent => accents.find((a) => a.id === id) ?? (accents[0] as Accent)

/** CSS-переменные акцента для темы — их AppearanceSync ставит на <html> */
export function accentVars(id: AccentId, theme: 'dark' | 'light'): Record<string, string> {
  const a = accentById(id)
  return {
    '--accent': a.hex,
    '--accent-rgb': a.rgb,
    '--accent-hi': a.hi,
    '--accent-lo': a.lo,
    '--accent-contrast': a.contrast,
    '--accent-text': theme === 'dark' ? a.textDark : a.textLight,
  }
}
