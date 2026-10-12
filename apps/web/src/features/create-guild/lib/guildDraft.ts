import type { Guild, GuildScene } from '@aura/contracts'

/** Черновик клана: форма и живой предпросмотр работают с одним и тем же объектом */
export interface GuildDraft {
  name: string
  short: string
  /** Тег правили руками — больше не подставляем его из названия */
  shortTouched: boolean
  kind: Guild['kind']
  scene: GuildScene
  channels: string[]
}

/** «общий» есть всегда, остальные — по выбору */
export const channelOptions = ['общий', 'поиск-тиммейтов', 'клипы', 'турниры', 'объявления'] as const

export const emptyDraft: GuildDraft = {
  name: '',
  short: '',
  shortTouched: false,
  kind: 'clan',
  scene: 'violet',
  channels: ['общий', 'поиск-тиммейтов'],
}

/** Тег из названия: первые буквы слов (до 3), а для одного слова — первые две буквы */
export function suggestTag(name: string): string {
  const words = name
    .trim()
    .split(/[\s\-_.]+/u)
    .filter(Boolean)
  if (words.length === 0) return ''
  const tag =
    words.length === 1
      ? (words[0] ?? '').slice(0, 2)
      : words
          .slice(0, 3)
          .map((w) => [...w][0] ?? '')
          .join('')
  return tag.toUpperCase()
}

// Правила названия и тега — в entities/guild: ими же пользуются настройки клана
export { validateGuildName, validateTag } from '@/entities/guild'
