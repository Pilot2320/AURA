import type { Relationship } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { relationships } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export const friendKeys = {
  all: ['relationships'] as const,
}

export const friendQueries = {
  /** Друзья и заявки текущего пользователя (core) */
  all: () =>
    queryOptions({
      queryKey: friendKeys.all,
      queryFn: async () =>
        env.mocks('core')
          ? mockResponse([...relationships])
          : http<Relationship[]>('/users/me/relationships'),
    }),
}
