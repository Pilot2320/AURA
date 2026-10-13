import type { LiveStream, StreamTokenResponse } from '@aura/contracts'
import { http } from '@/shared/api'

const post = <T>(path: string, body?: object) =>
  http<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined })

export interface StartStreamRequest {
  title: string
  category?: string
  /** Клан, где эфир показывается в плитке «Клан в эфире»; без клана — только на вашем канале */
  guildId?: string
  /** Текстовый канал клана — чат эфира (пока у эфира нет своего чата) */
  chatChannelId?: string
}

/**
 * Начать эфир: сервер завершит прошлый эфир ведущего и выдаст токен с правом публикации.
 * Свой канал (как на Twitch) — POST /streams; с кланом — POST /guilds/:id/streams (так умеет и старый бэкенд)
 */
export const startStream = ({ guildId, title, category, chatChannelId }: StartStreamRequest) =>
  guildId
    ? post<StreamTokenResponse>(`/guilds/${guildId}/streams`, { title, category, chatChannelId })
    : post<StreamTokenResponse>('/streams', { title, category })

/** Токен зрителя: только смотреть и слушать */
export const streamToken = (id: string) => post<StreamTokenResponse>(`/streams/${id}/token`)

/** Завершить свой эфир (после disconnect комнаты) */
export const endStream = (id: string) => post<LiveStream>(`/streams/${id}/end`)

export interface FollowState {
  hostId: string
  following: boolean
  followerCount: number
}

/** Подписка на ведущего (по любому его эфиру) */
export const setFollow = (id: string, follow: boolean) =>
  http<FollowState>(`/streams/${id}/follow`, { method: follow ? 'POST' : 'DELETE' })

/** Подписка на канал ведущего — и когда он не в эфире (бэкенд: POST/DELETE /users/:id/follow) */
export const setChannelFollow = (userId: string, follow: boolean) =>
  http<FollowState>(`/users/${userId}/follow`, { method: follow ? 'POST' : 'DELETE' })
