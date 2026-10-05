import type { DirectChannel } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { directChannels } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export const dmKeys = {
  all: ['dms'] as const,
}

export const dmQueries = {
  /** Личные переписки, свежие сверху (messaging) */
  all: () =>
    queryOptions({
      queryKey: dmKeys.all,
      queryFn: async () =>
        env.mocks('messaging') ? mockResponse([...directChannels]) : http<DirectChannel[]>('/dms'),
      select: (list) =>
        [...list].sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '')),
    }),
}

/** id переписки с игроком: на моках — dm-<ник без префикса u->, на бэке приходит из списка */
export const dmChannelIdFor = (userId: string, list: DirectChannel[]) =>
  list.find((d) => d.userId === userId)?.id ?? `dm-${userId.replace(/^u-/, '')}`
