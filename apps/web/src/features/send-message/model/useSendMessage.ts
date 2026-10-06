import type { Attachment, Message } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { messageKeys } from '@/entities/message'
import { useSession } from '@/entities/session'
import { http, realtime } from '@/shared/api'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

export interface OutgoingMessage {
  text: string
  attachments?: Attachment[]
}

/** Отправка с оптимистичным обновлением: сообщение появляется сразу, подтверждается после ответа. */
export function useSendMessage(channelId: string) {
  const qc = useQueryClient()
  const key = messageKeys.byChannel(channelId)
  const authorId = useSession((s) => s.user?.id ?? '')

  return useMutation({
    mutationFn: async ({ text, attachments }: OutgoingMessage): Promise<Message> => {
      if (!env.mocks('messaging')) {
        return http<Message>(`/channels/${channelId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            text,
            attachments: (attachments ?? []).flatMap((a) =>
              a.kind === 'image' || a.kind === 'video' ? [{ fileId: a.fileId }] : [],
            ),
          }),
        })
      }
      await delay(250)
      return {
        id: crypto.randomUUID(),
        channelId,
        authorId,
        text,
        createdAt: new Date().toISOString(),
        attachments,
      }
    },
    onMutate: async ({ text, attachments }) => {
      await qc.cancelQueries({ queryKey: key })
      const tempId = `temp-${Date.now()}`
      qc.setQueryData<Message[]>(key, (old = []) => [
        ...old,
        {
          id: tempId,
          clientKey: tempId,
          channelId,
          authorId,
          text,
          attachments,
          createdAt: new Date().toISOString(),
          pending: true,
        },
      ])
      return { tempId }
    },
    onSuccess: (msg, _payload, ctx) => {
      qc.setQueryData<Message[]>(key, (old = []) => {
        if (old.some((m) => m.id === msg.id)) return old.filter((m) => m.id !== ctx?.tempId)
        return old.map((m) => (m.id === ctx?.tempId ? { ...msg, clientKey: ctx.tempId } : m))
      })
      if (env.mocks('messaging')) realtime.emit('message:created', msg)
    },
    onError: (_e, _payload, ctx) => {
      qc.setQueryData<Message[]>(key, (old = []) => old.filter((m) => m.id !== ctx?.tempId))
    },
  })
}
