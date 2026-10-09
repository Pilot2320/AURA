/**
 * Ответ на сообщение, пока messaging не хранит replyTo (issue #10): ссылка на оригинал лежит первой строкой
 * текста — «↪<id>» и перевод строки. Фронт её прячет и показывает цитату. Когда сервис отдаст Message.replyTo,
 * поле главнее маркера, а старые сообщения с маркером продолжат читаться.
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
