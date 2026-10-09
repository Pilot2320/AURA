import type { Message, Reaction } from '@aura/contracts'
import { http } from '@/shared/api'

/** Поставить или снять реакцию (messaging). Остальные узнают через событие reaction:changed */
export function toggleReaction(messageId: string, key: Reaction['key'], reactedByMe: boolean) {
  return reactedByMe
    ? http<Message>(`/messages/${messageId}/reactions/${key}`, { method: 'DELETE' })
    : http<Message>(`/messages/${messageId}/reactions`, { method: 'POST', body: JSON.stringify({ key }) })
}

/** Изменить текст своего сообщения (messaging: только автор) */
export const editMessage = (messageId: string, text: string) =>
  http<Message>(`/messages/${messageId}`, { method: 'PATCH', body: JSON.stringify({ text }) })

/** Удалить сообщение (messaging: автор или капитан клана) */
export const deleteMessage = (messageId: string) => http<void>(`/messages/${messageId}`, { method: 'DELETE' })
