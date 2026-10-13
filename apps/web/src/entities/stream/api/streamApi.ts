import type { LiveStream, StreamTokenResponse } from '@aura/contracts'
import { http } from '@/shared/api'

const post = <T>(path: string, body?: object) =>
  http<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined })

export interface StartStreamRequest {
  title: string
  category?: string
  /**
   * Сервер (media) пока запускает эфир только через клан ведущего — POST /guilds/:id/streams. Эфир всё равно
   * идёт на канале ведущего: клан в интерфейсе эфиров нигде не показывается. POST /streams без клана — #37
   */
  viaGuildId: string
}

/** Начать эфир: сервер завершит прошлый эфир ведущего и выдаст токен с правом публикации */
export const startStream = ({ viaGuildId, title, category }: StartStreamRequest) =>
  post<StreamTokenResponse>(`/guilds/${viaGuildId}/streams`, { title, category })

/** Токен зрителя: только смотреть и слушать */
export const streamToken = (id: string) => post<StreamTokenResponse>(`/streams/${id}/token`)

/** Завершить свой эфир (после disconnect комнаты) */
export const endStream = (id: string) => post<LiveStream>(`/streams/${id}/end`)

export interface FollowState {
  hostId: string
  following: boolean
  followerCount: number
}

/**
 * «Отслеживать» ведущего. Сервер умеет это только через идущий эфир (POST/DELETE /streams/:id/follow) —
 * подписка всё равно на ведущего, не на эфир. Вне эфира (/users/:id/follow) — #37, в интерфейсе «скоро»
 */
export const setFollow = (id: string, follow: boolean) =>
  http<FollowState>(`/streams/${id}/follow`, { method: follow ? 'POST' : 'DELETE' })
