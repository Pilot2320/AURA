import type { Message } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const messageKeys = {
  byChannel: (channelId: string) => ['messages', channelId] as const,
}

export const messageQueries = {
  byChannel: (channelId: string) =>
    queryOptions({
      queryKey: messageKeys.byChannel(channelId),
      queryFn: () => http<Message[]>(`/channels/${channelId}/messages`),
    }),
}
