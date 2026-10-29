import type { User } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { withLivePresence } from '../model/livePresence'

export const userQueries = {
  all: () =>
    queryOptions({
      queryKey: ['users'],
      queryFn: () => http<User[]>('/users'),
      select: withLivePresence,
      staleTime: 60_000,
    }),
  /** Один игрок по id — для тех, кого нет среди знакомых (GET /users); не найден — не повторяем */
  one: (id: string) =>
    queryOptions({
      queryKey: ['users', 'one', id],
      queryFn: () => http<User>(`/users/${encodeURIComponent(id)}`),
      staleTime: 5 * 60_000,
      retry: false,
    }),
  me: () =>
    queryOptions({
      queryKey: ['users', 'me'],
      queryFn: () => http<User>('/users/me'),
      staleTime: Number.POSITIVE_INFINITY,
    }),
}
