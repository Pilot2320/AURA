import type { LiveStream, StreamTokenResponse } from '@aura/contracts'
import { http } from '@/shared/api'

const post = <T>(path: string, body?: object) =>
  http<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined })

export interface StartStreamRequest {
  title: string
  category?: string
}

/** Начать эфир: сервер завершит прошлый эфир ведущего и выдаст токен с правом публикации */
export const startStream = ({ title, category }: StartStreamRequest) =>
  post<StreamTokenResponse>('/streams', { title, category })

/** Токен зрителя: только смотреть и слушать */
export const streamToken = (id: string) => post<StreamTokenResponse>(`/streams/${id}/token`)

/** Завершить свой эфир (после disconnect комнаты) */
export const endStream = (id: string) => post<LiveStream>(`/streams/${id}/end`)

export interface FollowState {
  hostId: string
  following: boolean
  followerCount: number
}

/** Совместимый маршрут подписки через эфир; подписка сохраняется на ведущего. */
export const setFollow = (id: string, follow: boolean) =>
  http<FollowState>(`/streams/${id}/follow`, { method: follow ? 'POST' : 'DELETE' })

export const setHostFollow = (id: string, follow: boolean) =>
  http<FollowState>(`/users/${id}/follow`, { method: follow ? 'POST' : 'DELETE' })
