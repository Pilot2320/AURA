import { useEffect, useState } from 'react'
import { realtime } from '@/shared/api'

/** Если typing:stopped потерялся, индикатор гаснет сам через это время. */
const TYPING_TTL_MS = 6000

/** Кто печатает в канале прямо сейчас — только по real-time событиям, без заглушек. */
export function useTypingUserIds(channelId: string): string[] {
  const [ids, setIds] = useState<string[]>([])

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const drop = (userId: string) => {
      clearTimeout(timers.get(userId))
      timers.delete(userId)
      setIds((prev) => prev.filter((id) => id !== userId))
    }

    const unsubscribers = [
      realtime.subscribe('typing:started', ({ channelId: c, userId }) => {
        if (c !== channelId) return
        clearTimeout(timers.get(userId))
        timers.set(
          userId,
          setTimeout(() => drop(userId), TYPING_TTL_MS),
        )
        setIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]))
      }),
      realtime.subscribe('typing:stopped', ({ channelId: c, userId }) => {
        if (c === channelId) drop(userId)
      }),
      // Сообщение отправлено — значит, человек больше не печатает
      realtime.subscribe('message:created', ({ channelId: c, authorId }) => {
        if (c === channelId) drop(authorId)
      }),
    ]

    return () => {
      for (const off of unsubscribers) off()
      for (const t of timers.values()) clearTimeout(t)
      setIds([])
    }
  }, [channelId])

  return ids
}
