import type { VoiceSession } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { voiceKeys } from '@/entities/voice'
import { ApiError, http } from '@/shared/api'
import { toast } from '@/shared/ui'

/**
 * Вход и выход из голосового канала (media). Вход вернёт ещё токен LiveKit — подключение
 * к комнате добавится здесь же, интерфейс не изменится. Пока голос в media не подключён,
 * вход отвечает 404/501 — показываем, что лобби скоро заработают.
 */
export function useVoiceSession() {
  const qc = useQueryClient()

  const refresh = (session: VoiceSession | null, guildId?: string) => {
    qc.setQueryData(voiceKeys.current, session)
    if (guildId) qc.invalidateQueries({ queryKey: voiceKeys.rooms(guildId) })
  }

  const join = useMutation({
    mutationFn: async ({ channelId }: { guildId: string; channelId: string }) => {
      const { session } = await http<{ session: VoiceSession }>('/voice/join', {
        method: 'POST',
        body: JSON.stringify({ channelId }),
      })
      return session
    },
    onSuccess: (session) => refresh(session, session.guildId),
    onError: (err) => {
      const notReady = err instanceof ApiError && (err.status === 404 || err.status === 501)
      toast({
        tone: 'error',
        title: notReady ? 'Голосовые лобби скоро' : 'Не удалось войти в канал',
        description: notReady
          ? 'Голос на сервере ещё не подключён — пока общаемся в чате.'
          : 'Сервер не отвечает. Попробуйте ещё раз.',
      })
    },
  })

  const leave = useMutation({
    mutationFn: async (guildId?: string) => {
      await http('/voice/leave', { method: 'POST' })
      return guildId
    },
    onSuccess: (guildId) => refresh(null, guildId),
  })

  return { join, leave }
}
