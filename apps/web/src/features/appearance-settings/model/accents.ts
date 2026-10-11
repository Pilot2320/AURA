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

export type AccentId = 'violet' | 'crimson' | 'emerald' | 'azure' | 'amber' | 'magenta'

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
    id: 'crimson',
    label: 'Алый',
    rgb: '255 64 102',
    hex: '#ff4066',
    hi: '#ff7a94',
    lo: '#d61f47',
    contrast: '#fff',
    textDark: '#ffb3c2',
    textLight: '#b8173a',
  },
  {
    id: 'emerald',
    label: 'Изумруд',
    rgb: '22 199 132',
    hex: '#16c784',
    hi: '#4fe0a6',
    lo: '#0e9a64',
    contrast: '#06140e',
    textDark: '#8ff0c6',
    textLight: '#0b6e47',
  },
  {
    id: 'azure',
    label: 'Лазурь',
    rgb: '56 140 255',
    hex: '#388cff',
    hi: '#6fadff',
    lo: '#1f63d6',
    contrast: '#fff',
    textDark: '#a9cdff',
    textLight: '#1452ad',
  },
  {
    id: 'amber',
    label: 'Янтарь',
    rgb: '245 166 35',
    hex: '#f5a623',
    hi: '#ffc35a',
    lo: '#d0820a',
    contrast: '#1a1206',
    textDark: '#ffd38a',
    textLight: '#7a4a00',
  },
  {
    id: 'magenta',
    label: 'Неон',
    rgb: '225 70 200',
    hex: '#e146c8',
    hi: '#f17ade',
    lo: '#b4229e',
    contrast: '#fff',
    textDark: '#f5b3ea',
    textLight: '#8f1679',
  },
]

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
