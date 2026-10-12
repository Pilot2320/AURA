import type { LiveStream, StreamTokenResponse } from '@aura/contracts'
import { http } from '@/shared/api'

const post = <T>(path: string, body?: object) =>
  http<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined })

export interface StartStreamRequest {
  title: string
  category?: string
  /** Текстовый канал клана — чат эфира */
  chatChannelId?: string
}

/** Начать эфир: сервер завершит прошлый эфир ведущего и выдаст токен с правом публикации */
export const startStream = (guildId: string, { title, category, chatChannelId }: StartStreamRequest) =>
  post<StreamTokenResponse>(`/guilds/${guildId}/streams`, { title, category, chatChannelId })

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
