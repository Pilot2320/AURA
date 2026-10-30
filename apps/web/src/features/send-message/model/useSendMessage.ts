import type { Attachment, Message } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { messageKeys, noteKindOf, plainText } from '@/entities/message'
import { useSession } from '@/entities/session'
import { http } from '@/shared/api'

export interface OutgoingMessage {
  text: string
  attachments?: Attachment[]
  /** Ответ на сообщение этого же канала — сервис сам приложит цитату (Message.replyTo) */
  replyToId?: string
}

/** Отправка с оптимистичным обновлением: сообщение появляется сразу, подтверждается после ответа. */
export function useSendMessage(channelId: string) {
  const qc = useQueryClient()
  const key = messageKeys.byChannel(channelId)
  const authorId = useSession((s) => s.user?.id ?? '')

  return useMutation({
    mutationFn: ({ text, attachments, replyToId }: OutgoingMessage) =>
      http<Message>(`/channels/${channelId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          text,
          replyToId,
          attachments: (attachments ?? []).flatMap((a) =>
            a.kind === 'image' || a.kind === 'video' || a.kind === 'audio'
              ? [{ fileId: a.fileId, note: noteKindOf(a) }]
              : [],
          ),
        }),
      }),
    onMutate: async ({ text, attachments, replyToId }) => {
      await qc.cancelQueries({ queryKey: key })
      const tempId = `temp-${crypto.randomUUID()}`
      // Цитата видна сразу, ещё до ответа сервера — из оригинала в ленте
      const original = replyToId
        ? qc.getQueryData<Message[]>(key)?.find((m) => m.id === replyToId)
        : undefined
      qc.setQueryData<Message[]>(key, (old = []) => [
        ...old,
        {
          id: tempId,
          clientKey: tempId,
          channelId,
          authorId,
          text,
          attachments,
          replyTo: original && {
            id: original.id,
            authorId: original.authorId,
            text: plainText(original.text).slice(0, 140),
          },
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
    },
    onError: (_e, _payload, ctx) => {
      qc.setQueryData<Message[]>(key, (old = []) => old.filter((m) => m.id !== ctx?.tempId))
    },
  })
}
