import type { Message, Reaction } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { messageKeys, parseReply, toggleReaction, useComposer } from '@/entities/message'
import { toast } from '@/shared/ui'
import { useDeleteMessage } from './useMessageActions'

/** Что можно сделать с сообщением — общее для панели при наведении и нижнего меню на телефоне */
export function useMessageCommands(message: Message) {
  const qc = useQueryClient()
  const { reply, startEdit } = useComposer()
  const remove = useDeleteMessage(message.channelId)
  const body = parseReply(message.text).body

  return {
    /** Есть текст — можно скопировать */
    hasText: !!body,
    reactedByMe: (key: Reaction['key']) =>
      message.reactions?.find((r) => r.key === key)?.reactedByMe ?? false,
    react: (key: Reaction['key']) => {
      const mine = message.reactions?.find((r) => r.key === key)?.reactedByMe ?? false
      void toggleReaction(message.id, key, mine)
        .then((next) =>
          qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
            old.map((m) => (m.id === message.id ? { ...next, clientKey: m.clientKey, edited: m.edited } : m)),
          ),
        )
        .catch(() => undefined)
    },
    reply: () => reply(message.channelId, message.id),
    edit: () => startEdit(message.id),
    copy: () => {
      void navigator.clipboard
        .writeText(body)
        .then(() => toast({ tone: 'success', title: 'Текст скопирован' }))
        .catch(() => toast({ tone: 'error', title: 'Не удалось скопировать' }))
    },
    remove: () => remove.mutate(message.id),
  }
}
