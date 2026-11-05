import type { Message } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteMessage, editMessage, messageKeys, parseReply, withReply } from '@/entities/message'
import { ApiError } from '@/shared/api'
import { toast } from '@/shared/ui'

const reason = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Сервер не отвечает. Можно повторить попытку.'

/** Правка своего сообщения: текст меняется сразу, при ошибке возвращается прежний */
export function useEditMessage(channelId: string) {
  const qc = useQueryClient()
  const key = messageKeys.byChannel(channelId)
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => editMessage(id, text),
    onMutate: async ({ id, text }) => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<Message[]>(key)
      qc.setQueryData<Message[]>(key, (old = []) =>
        old.map((m) => (m.id === id ? { ...m, text, edited: true } : m)),
      )
      return { before }
    },
    onError: (err, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before)
      toast({ tone: 'error', title: 'Не удалось изменить', description: reason(err) })
    },
  })
}

/** Удаление: сообщение пропадает сразу, при ошибке возвращается */
export function useDeleteMessage(channelId: string) {
  const qc = useQueryClient()
  const key = messageKeys.byChannel(channelId)
  return useMutation({
    mutationFn: (id: string) => deleteMessage(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<Message[]>(key)
      qc.setQueryData<Message[]>(key, (old = []) => old.filter((m) => m.id !== id))
      return { before }
    },
    onError: (err, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before)
      toast({ tone: 'error', title: 'Не удалось удалить', description: reason(err) })
    },
  })
}

/** Новый текст с тем же ответом: правка не должна терять ссылку на оригинал */
export function keepReply(original: string, nextBody: string) {
  const { replyToId } = parseReply(original)
  return replyToId ? withReply(replyToId, nextBody) : nextBody
}
