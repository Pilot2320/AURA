import type { UnreadState } from '@aura/contracts'
import { http } from '@/shared/api'

/** Снимок непрочитанного по всем каналам и личкам — общий на аккаунт, не на браузер */
export const fetchUnread = () => http<UnreadState[]>('/me/unread')

/** Сдвинуть курсор прочитанного до сообщения (сервер не двигает его назад) */
export const markChannelRead = (channelId: string, messageId: string) =>
  http<void>(`/channels/${channelId}/read`, { method: 'PUT', body: JSON.stringify({ messageId }) })
