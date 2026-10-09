import type { Reaction } from '@aura/contracts'
import type { IconName } from '@/shared/ui'

/** Реакции, которые принимает messaging, в порядке показа */
export const reactionKeys = ['fire', 'thumbs-up', 'heart', 'gg'] as const satisfies readonly Reaction['key'][]

/** Как показать реакцию: иконкой или коротким словом (GG) */
export const reactionMeta: Record<Reaction['key'], { name: string; icon?: IconName; text?: string }> = {
  fire: { name: 'Огонь', icon: 'flame' },
  'thumbs-up': { name: 'Лайк', icon: 'thumb' },
  heart: { name: 'Сердце', icon: 'heart' },
  gg: { name: 'GG', text: 'GG' },
}
