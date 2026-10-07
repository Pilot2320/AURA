import type { Relationship } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const friendKeys = {
  all: ['relationships'] as const,
}

export const friendQueries = {
  /** Друзья и заявки текущего пользователя (core) */
  all: () =>
    queryOptions({
      queryKey: friendKeys.all,
      queryFn: () => http<Relationship[]>('/users/me/relationships'),
    }),
}
