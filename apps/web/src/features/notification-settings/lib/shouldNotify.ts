import type { GuildNotifyLevel } from '@/entities/guild'
import { mentionsNick } from '@/entities/user'

/** Упомянут ли ник в тексте: @ник целым словом, без учёта регистра */
/** Упомянут ли игрок: ники бывают кириллицей и с точкой — правило общее с подсветкой в чате */
export const mentions = (text: string, nickname: string): boolean => mentionsNick(text, nickname)

export interface NotifyInput {
  /** Сообщение написал я сам */
  fromMe: boolean
  /** Вкладка AURA на экране, и открыт именно этот канал */
  viewing: boolean
  /** Уровень клана; для личных сообщений — 'all' или 'none' из настроек */
  level: GuildNotifyLevel
  mentionsMe: boolean
  /** Канал скрыт в моих настройках клана — тогда только упоминания */
  hiddenChannel?: boolean
}

/** Стоит ли беспокоить человека этим сообщением. Куда (рабочий стол, звук) решают настройки уведомлений. */
export function shouldNotify({ fromMe, viewing, level, mentionsMe, hiddenChannel }: NotifyInput): boolean {
  if (fromMe || viewing || level === 'none') return false
  if (level === 'mentions' || hiddenChannel) return mentionsMe
  return true
}
