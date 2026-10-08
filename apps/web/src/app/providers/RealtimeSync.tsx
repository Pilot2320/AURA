import type { Message, User } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { messageKeys } from '@/entities/message'
import { useSession } from '@/entities/session'
import { rememberPresence, withLivePresence } from '@/entities/user/model/livePresence'
import { realtime } from '@/shared/api'

/**
 * Кладёт события сокета в кэш запросов: новые сообщения, реакции, кто онлайн.
 * Сообщения дописываются только в уже загруженные каналы: иначе неоткрытый канал получил бы «историю»
 * из одного сообщения, и при открытии запрос посчитал бы её свежей.
 */
export function RealtimeSync() {
  const qc = useQueryClient()
  const meId = useSession((s) => s.user?.id)

  useEffect(() => {
    const offs = [
      realtime.subscribe('message:created', (msg) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(msg.channelId), (old) => {
          if (!old || old.some((m) => m.id === msg.id)) return old
          const rest = old.filter(
            (m) =>
              !(
                m.pending &&
                m.authorId === msg.authorId &&
                m.text === msg.text &&
                m.channelId === msg.channelId
              ),
          )
          return [...rest, msg]
        })
      }),
      realtime.subscribe('message:deleted', ({ id, channelId }) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(channelId), (old) => old?.filter((m) => m.id !== id))
      }),
      realtime.subscribe('reaction:changed', (payload) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(payload.channelId), (old) =>
          old?.map((m) => {
            if (m.id !== payload.messageId) return m
            const reactions = m.reactions ?? []
            const exists = reactions.some((r) => r.key === payload.key)
            const next = exists
              ? reactions
                  .map((r) =>
                    r.key === payload.key
                      ? {
                          ...r,
                          count: payload.count,
                          reactedByMe: payload.userId === meId ? payload.reacted : r.reactedByMe,
                        }
                      : r,
                  )
                  .filter((r) => r.count > 0)
              : payload.count > 0
                ? [
                    ...reactions,
                    {
                      key: payload.key,
                      count: payload.count,
                      reactedByMe: payload.userId === meId && payload.reacted,
                    },
                  ]
                : reactions
            return { ...m, reactions: next }
          }),
        )
      }),
      realtime.subscribe('presence:changed', ({ userId, presence, activity }) => {
        rememberPresence(userId, presence, activity ?? undefined)
        qc.setQueryData<User[]>(['users'], (old) => (old ? withLivePresence([...old]) : old))
      }),
    ]
    return () => {
      for (const off of offs) off()
    }
  }, [qc, meId])

  return null
}
