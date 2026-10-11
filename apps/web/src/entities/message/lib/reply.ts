/**
 * Старый формат ответа (до бэкенда 0.1.7): ссылка на оригинал лежала первой строкой текста — «↪<id>» и перевод
 * строки. Теперь ответ уходит полем replyToId и приходит как Message.replyTo; маркер больше не пишем, но старые
 * сообщения с ним продолжают читаться — фронт прячет маркер и показывает цитату.
 */
const MARK = /^↪([0-9a-zA-Z-]{8,64})\n/

export interface ParsedText {
  /** id сообщения, на которое ответили (из маркера) */
  replyToId?: string
  /** Текст без маркера — его показываем, ищем в нём упоминания и пишем в уведомлениях */
  body: string
}

export function parseReply(text: string): ParsedText {
  const m = MARK.exec(text)
  return m ? { replyToId: m[1], body: text.slice(m[0].length) } : { body: text }
}

export const withReply = (replyToId: string, text: string) => `↪${replyToId}\n${text}`

/** Текст сообщения без служебного маркера */
export const plainText = (text: string) => parseReply(text).body
