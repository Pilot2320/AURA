import type { DirectChannel } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const dmKeys = {
  all: ['dms'] as const,
}

export const dmQueries = {
  /** Личные переписки, свежие сверху (messaging) */
  all: () =>
    queryOptions({
      queryKey: dmKeys.all,
      queryFn: () => http<DirectChannel[]>('/dms'),
      select: (list) =>
        [...list].sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '')),
    }),
}

/** id переписки с игроком из списка; undefined — переписки ещё нет (её создаёт POST /dms) */
export const dmChannelIdFor = (userId: string, list: DirectChannel[]) =>
  list.find((d) => d.userId === userId)?.id
