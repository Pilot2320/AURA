import type { Message } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { messageKeys } from '@/entities/message'
import { http, realtime } from '@/shared/api'
import { me } from '@/shared/api/mocks/data'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

/** Отправка с оптимистичным обновлением: сообщение появляется сразу, подтверждается после ответа. */
export function useSendMessage(channelId: string) {
  const qc = useQueryClient()
  const key = messageKeys.byChannel(channelId)
  return useMutation({
    mutationFn: async (text: string): Promise<Message> => {
      if (!env.mocks('messaging'))
        return http<Message>(`/channels/${channelId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ text }),
        })
      await delay(250)
      return {
        id: crypto.randomUUID(),
        channelId,
        authorId: me.id,
        text,
        createdAt: new Date().toISOString(),
      }
    },
    onMutate: async (text) => {
      await qc.cancelQueries({ queryKey: key })
      const tempId = `temp-${Date.now()}`
      qc.setQueryData<Message[]>(key, (old = []) => [
        ...old,
        {
          id: tempId,
          clientKey: tempId,
          channelId,
          authorId: me.id,
          text,
          createdAt: new Date().toISOString(),
          pending: true,
        },
      ])
      return { tempId }
    },
    onSuccess: (msg, _text, ctx) => {
      qc.setQueryData<Message[]>(key, (old = []) =>
        old.map((m) => (m.id === ctx?.tempId ? { ...msg, clientKey: ctx.tempId } : m)),
      )
      realtime.emit('message:created', msg)
    },
    onError: (_e, _text, ctx) => {
      qc.setQueryData<Message[]>(key, (old = []) => old.filter((m) => m.id !== ctx?.tempId))
    },
  })
}
