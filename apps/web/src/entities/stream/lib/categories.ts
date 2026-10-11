/** Категории эфира: значение уходит в API как есть, подпись — для интерфейса */
export const streamCategories = [
  { value: 'fps', label: 'Шутер' },
  { value: 'moba', label: 'MOBA' },
  { value: 'battle-royale', label: 'Королевская битва' },
  { value: 'strategy', label: 'Стратегия' },
  { value: 'irl', label: 'Общение' },
  { value: 'other', label: 'Другое' },
] as const

export const categoryLabel = (value?: string) =>
  streamCategories.find((c) => c.value === value)?.label ?? value
