import type { Message } from '@aura/contracts'
import { parseReply } from '@/entities/message'
import { sameDay } from '@/shared/lib'

/** Сообщения одного автора, идущие подряд в пределах этого окна, склеиваются в группу (как в Discord) */
export const GROUP_WINDOW_MS = 5 * 60_000

/**
 * Продолжает ли сообщение группу предыдущего: тот же автор, тот же день, не дольше 5 минут,
 * и это не ответ — у ответа своя цитата, без шапки она висела бы без автора.
 */
export function continuesGroup(prev: Message | undefined, m: Message): boolean {
  if (!prev || prev.authorId !== m.authorId) return false
  if (!sameDay(prev.createdAt, m.createdAt)) return false
  if (Date.parse(m.createdAt) - Date.parse(prev.createdAt) > GROUP_WINDOW_MS) return false
  return !m.replyTo && !parseReply(m.text).replyToId
}
