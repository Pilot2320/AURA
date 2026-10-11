import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSession } from '@/entities/session'
import { applyRoomChange, applySessionChange, voiceKeys, voiceQueries } from '@/entities/voice'
import { rejoinVoice } from '@/features/voice-session'
import { micConstraints, useVoicePrefs } from '@/features/voice-settings'
import { realtime, voiceEngine } from '@/shared/api'

/**
 * Голос на уровне приложения:
 * - после перезагрузки страницы возвращает в канал, где вы были (GET /voice/current → новый токен);
 * - voice:changed из топика guild:<id> — кто в каких каналах клана, значки, кто показывает экран;
 * - сменили микрофон или динамики в настройках — LiveKit переключается на лету.
 */
export function VoiceSync() {
  const qc = useQueryClient()
  const meId = useSession((s) => (s.status === 'authenticated' ? s.user?.id : undefined))

  useEffect(() => {
    if (!meId) return
    void qc.fetchQuery(voiceQueries.current()).then((session) => {
      if (session && !voiceEngine.connected) {
        void rejoinVoice(qc, session.channelId, micConstraints(useVoicePrefs.getState()))
      }
    })
  }, [qc, meId])

  useEffect(
    () =>
      realtime.subscribe('voice:changed', (change) => {
        qc.setQueryData<VoiceRoom[]>(voiceKeys.rooms(change.guildId), (old) =>
          old ? applyRoomChange(old, change) : old,
        )
        qc.setQueryData<VoiceSession | null>(voiceKeys.current, (s) =>
          s ? applySessionChange(s, change) : s,
        )
      }),
    [qc],
  )

  useEffect(
    () =>
      useVoicePrefs.subscribe((now, before) => {
        if (now.inputId !== before.inputId) void voiceEngine.switchDevice('audioinput', now.inputId)
        if (now.outputId !== before.outputId) void voiceEngine.switchDevice('audiooutput', now.outputId)
      }),
    [],
  )

  return null
}
