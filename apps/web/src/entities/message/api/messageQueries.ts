import type { Message } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { messages } from '@/shared/api/mocks/data'
import { mockResponse } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export const messageKeys = {
  byChannel: (channelId: string) => ['messages', channelId] as const,
}

export const messageQueries = {
  byChannel: (channelId: string) =>
    queryOptions({
      queryKey: messageKeys.byChannel(channelId),
      queryFn: async () =>
        env.mocks('messaging')
          ? mockResponse(messages.filter((m) => m.channelId === channelId))
          : http<Message[]>(`/channels/${channelId}/messages`),
    }),
}
