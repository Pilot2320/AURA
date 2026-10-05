import type { VoiceSession } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { voiceKeys } from '@/entities/voice'
import { http } from '@/shared/api'
import { delay } from '@/shared/api/mocks/delay'
import { mockJoinVoice, mockLeaveVoice } from '@/shared/api/mocks/voice'
import { env } from '@/shared/config'

/**
 * Вход и выход из голосового канала (media). С бэкендом вход вернёт ещё токен LiveKit — подключение
 * к комнате добавится здесь же, интерфейс не изменится.
 */
export function useVoiceSession() {
  const qc = useQueryClient()

  const refresh = (session: VoiceSession | null, guildId?: string) => {
    qc.setQueryData(voiceKeys.current, session)
    if (guildId) qc.invalidateQueries({ queryKey: voiceKeys.rooms(guildId) })
  }

  const join = useMutation({
    mutationFn: async ({ guildId, channelId }: { guildId: string; channelId: string }) => {
      if (!env.mocks('media')) {
        const { session } = await http<{ session: VoiceSession }>('/voice/join', {
          method: 'POST',
          body: JSON.stringify({ channelId }),
        })
        return session
      }
      await delay(400)
      return mockJoinVoice(guildId, channelId)
    },
    onSuccess: (session) => refresh(session, session.guildId),
  })

  const leave = useMutation({
    mutationFn: async (guildId?: string) => {
      if (env.mocks('media')) {
        await delay(150)
        mockLeaveVoice()
      } else {
        await http('/voice/leave', { method: 'POST' })
      }
      return guildId
    },
    onSuccess: (guildId) => refresh(null, guildId),
  })

  return { join, leave }
}
