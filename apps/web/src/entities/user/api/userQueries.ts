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
  me: () =>
    queryOptions({
      queryKey: ['users', 'me'],
      queryFn: () => http<User>('/users/me'),
      staleTime: Number.POSITIVE_INFINITY,
    }),
}
