import type { GuildNotifyLevel } from '@/entities/guild'

/** Упомянут ли ник в тексте: @ник целым словом, без учёта регистра */
export function mentions(text: string, nickname: string): boolean {
  const target = `@${nickname}`.toLowerCase()
  return (text.match(/@[\w-]+/g) ?? []).some((m) => m.toLowerCase() === target)
}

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
