import type { GuildScene } from '@aura/contracts'

/** Сцены фона для выбора: название и пара цветов образца. Сами сцены — widgets/background-scene */
export const sceneSwatches: Array<{ key: GuildScene; label: string; colors: [string, string] }> = [
  { key: 'violet', label: 'Фиолетовая', colors: ['#8B5CFF', '#3A1FA8'] },
  { key: 'pink', label: 'Пурпурная', colors: ['#F472D0', '#6B1E8F'] },
  { key: 'teal', label: 'Бирюзовая', colors: ['#22D3EE', '#0B4F6C'] },
  { key: 'gold', label: 'Золотая', colors: ['#FBBF24', '#9A3412'] },
  { key: 'indigo', label: 'Индиго', colors: ['#6D7BFF', '#2A2F9E'] },
]

export const swatchFor = (scene?: GuildScene) =>
  sceneSwatches.find((s) => s.key === (scene ?? 'violet')) ?? sceneSwatches[0]
