import type { LiveStream, StreamChannel } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { ApiError, http } from '@/shared/api'

export const streamKeys = {
  all: ['streams'] as const,
  featured: (guildId: string) => ['streams', 'featured', guildId] as const,
  one: (id: string) => ['streams', 'one', id] as const,
  following: ['streams', 'following'] as const,
  followedChannels: ['streams', 'followed-channels'] as const,
  followers: (id: string) => ['streams', 'followers', id] as const,
  live: ['streams', 'live'] as const,
  channel: (userId: string) => ['streams', 'channel', userId] as const,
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
  followedChannels: () =>
    queryOptions({
      queryKey: streamKeys.followedChannels,
      queryFn: () => http<StreamChannel[]>('/me/following'),
    }),
  followers: (id: string) =>
    queryOptions({
      queryKey: streamKeys.followers(id),
      queryFn: () => http<Array<{ userId: string; since: string }>>(`/users/${id}/followers`),
    }),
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
  /** Все идущие эфиры площадки — раздел «Эфиры»; самые смотримые первыми */
  live: () =>
    queryOptions({
      queryKey: streamKeys.live,
      queryFn: async () => {
        const all = await orEmpty(http<LiveStream[]>('/streams/live'), [])
        return [...all].sort((a, b) => b.viewers - a.viewers)
      },
      refetchInterval: 30_000,
    }),
  /** Канал ведущего и подписка доступны и вне эфира. */
  channel: (userId: string) =>
    queryOptions({
      queryKey: streamKeys.channel(userId),
      queryFn: () => http<StreamChannel>(`/users/${userId}/stream-channel`),
    }),
}
