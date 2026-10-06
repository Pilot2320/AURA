import type { User } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { me, users } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'
import { withLivePresence } from '../model/livePresence'

export const userQueries = {
  all: () =>
    queryOptions({
      queryKey: ['users'],
      queryFn: async () => (env.mocks('core') ? mockResponse(users) : http<User[]>('/users')),
      select: withLivePresence,
      staleTime: 60_000,
    }),
  me: () =>
    queryOptions({
      queryKey: ['users', 'me'],
      queryFn: async () => (env.mocks('core') ? me : http<User>('/users/me')),
      staleTime: Number.POSITIVE_INFINITY,
    }),
}
