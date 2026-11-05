import type { IconName } from '@/shared/ui'

export interface PaletteItem {
  id: string
  /** Свой значок вместо значка группы (голосовой канал — динамик) */
  icon?: IconName
  group: PaletteGroup
  title: string
  subtitle?: string
  /** Дополнительные слова для поиска: «тема», «светлая», «dark» */
  keywords?: string
  run: () => void
}

export type PaletteGroup = 'Каналы' | 'Кланы' | 'Люди' | 'Сообщения' | 'Команды' | 'Разделы' | 'Настройки'

/** Порядок групп в списке */
export const groupOrder: PaletteGroup[] = [
  'Разделы',
  'Настройки',
  'Каналы',
  'Кланы',
  'Люди',
  'Команды',
  'Сообщения',
]

const norm = (s: string) => s.toLowerCase().replaceAll('ё', 'е').replace(/^[#@]/, '')

/**
 * Насколько пункт подходит запросу (0 — не подходит): название начинается с запроса — лучше всего, потом
 * слово в названии, потом просто вхождение, потом ключевые слова. «#» и «@» в начале запроса не мешают.
 */
export function score(item: PaletteItem, query: string): number {
  const q = norm(query.trim())
  if (!q) return 1
  const title = norm(item.title)
  if (title.startsWith(q)) return 4
  if (title.split(/[\s\-_.]+/).some((w) => w.startsWith(q))) return 3
  if (title.includes(q)) return 2
  const text = norm(`${item.title} ${item.subtitle ?? ''} ${item.keywords ?? ''}`)
  if (q.split(/\s+/).every((word) => text.includes(word))) return 1
  return 0
}

/** Strong title matches lead, with contiguous groups and a bounded number of results per group. */
export function rank(items: PaletteItem[], query: string, limit = 5): PaletteItem[] {
  const scored = items.map((item) => ({ item, s: score(item, query) })).filter((x) => x.s > 0)
  const groups = groupOrder.map((group) =>
    scored
      .filter((x) => x.item.group === group)
      .sort((a, b) => b.s - a.s)
      .slice(0, limit),
  )
  groups.sort((a, b) => (b[0]?.s ?? 0) - (a[0]?.s ?? 0))
  return groups.flatMap((group) => group.map((entry) => entry.item))
}
