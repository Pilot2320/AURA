import type { VoiceRoom, VoiceSession } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSession } from '@/entities/session'
import { applyRoomChange, applySessionChange, voiceKeys, voiceQueries } from '@/entities/voice'
import { leaveVoice, rejoinVoice, useIncomingCall } from '@/features/voice-session'
import { micConstraints, useVoicePrefs } from '@/features/voice-settings'
import { realtime, useVoiceRuntime, voiceEngine } from '@/shared/api'
import { toast } from '@/shared/ui'

/**
 * Голос на уровне приложения:
 * - после перезагрузки страницы возвращает в канал, где вы были (GET /voice/current → новый токен);
 * - voice:changed из топика guild:<id> — кто в каких каналах клана, значки, кто показывает экран;
 * - сменили микрофон, динамики или камеру в настройках — LiveKit переключается на лету;
 * - звонок в личке: собеседник положил трубку — звонок завершается и у нас, как в телефоне.
 */
export function VoiceSync() {
  const qc = useQueryClient()
  const meId = useSession((s) => (s.status === 'authenticated' ? s.user?.id : undefined))

  useEffect(() => {
    if (!meId) return
    void qc.fetchQuery(voiceQueries.current()).then((session) => {
      if (session && !voiceEngine.connected) {
        void rejoinVoice(qc, session.channelId, micConstraints(useVoicePrefs.getState()))
        return
      }
      // Страницу перезагрузили, пока нам звонили: в личке ждёт один человек, и это не мы — снова «звонит»
      void qc.fetchQuery(voiceQueries.dmRooms()).then((rooms) => {
        const waiting = rooms.find((r) => r.participantIds.length === 1 && r.participantIds[0] !== meId)
        const callerId = waiting?.participantIds[0]
        if (waiting && callerId) useIncomingCall.getState().ring({ channelId: waiting.channelId, callerId })
      })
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

  // Звонок в личке: собеседник зашёл в голос переписки — у нас «звонит»; все вышли — отбой.
  // Если мы уже в этом звонке (ответили с другой вкладки) — не звоним
  useEffect(() => {
    const offs = [
      realtime.subscribe('call:ringing', ({ channelId, callerId }) => {
        void qc.invalidateQueries({ queryKey: voiceKeys.dmRooms })
        const current = qc.getQueryData<VoiceSession | null>(voiceKeys.current)
        if (current?.channelId !== channelId) useIncomingCall.getState().ring({ channelId, callerId })
      }),
      realtime.subscribe('call:ended', ({ channelId }) => {
        void qc.invalidateQueries({ queryKey: voiceKeys.dmRooms })
        useIncomingCall.getState().clear(channelId)
      }),
    ]
    return () => {
      for (const off of offs) off()
    }
  }, [qc])

  useEffect(
    () =>
      useVoicePrefs.subscribe((now, before) => {
        if (now.inputId !== before.inputId) void voiceEngine.switchDevice('audioinput', now.inputId)
        if (now.outputId !== before.outputId) void voiceEngine.switchDevice('audiooutput', now.outputId)
        if (now.cameraId !== before.cameraId) void voiceEngine.switchCamera(now.cameraId)
      }),
    [],
  )

  // Звонок в личке: собеседник был в звонке и вышел — завершаем и у себя, а не висим в «ждём собеседника…».
  // Пока он ещё не ответил (никого не было), ждём
  useEffect(() => {
    let channelId: string | undefined
    let hadPeer = false
    return useVoiceRuntime.subscribe((s) => {
      const session = qc.getQueryData<VoiceSession | null>(voiceKeys.current)
      if (!session || session.guildId) {
        channelId = undefined
        return
      }
      if (channelId !== session.channelId) {
        channelId = session.channelId
        hadPeer = false
      }
      if (s.status !== 'connected') return
      if (s.participantIds.length > 1) hadPeer = true
      else if (hadPeer) {
        hadPeer = false
        void leaveVoice(qc)
        toast({ tone: 'info', title: 'Звонок завершён', description: 'Собеседник положил трубку.' })
      }
    })
  }, [qc])

  return null
}
