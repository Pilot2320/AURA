import type { LiveStream } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { ApiError, http } from '@/shared/api'

export const streamKeys = {
  all: ['streams'] as const,
  featured: (guildId: string) => ['streams', 'featured', guildId] as const,
  one: (id: string) => ['streams', 'one', id] as const,
  following: ['streams', 'following'] as const,
}

/** Старый бэкенд без эфиров отвечает 404/501 — считаем, что эфиров нет */
async function orEmpty<T>(request: Promise<T>, empty: T): Promise<T> {
  try {
    return await request
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 501)) return empty
    throw err
  }
}

export const streamQueries = {
  /** Текущий эфир клана для плитки; обновляется событием stream:changed */
  featured: (guildId: string) =>
    queryOptions({
      queryKey: streamKeys.featured(guildId),
      queryFn: () => orEmpty(http<LiveStream | null>(`/guilds/${guildId}/streams/featured`), null),
    }),
  /** Карточка эфира (в том числе завершённого) — с подпиской «following» для вас */
  one: (id: string) =>
    queryOptions({
      queryKey: streamKeys.one(id),
      queryFn: () => http<LiveStream>(`/streams/${id}`),
    }),
  /** Живые эфиры тех, на кого вы подписаны */
  following: () =>
    queryOptions({
      queryKey: streamKeys.following,
      queryFn: () => orEmpty(http<LiveStream[]>('/me/following/streams'), []),
    }),
}
