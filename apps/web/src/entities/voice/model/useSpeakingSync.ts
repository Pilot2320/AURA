import type { VoiceSession } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { realtime } from '@/shared/api'
import { voiceKeys } from '../api/voiceQueries'
import { applySpeaking } from './speaking'

/** Держит speakingIds текущей сессии в кэше в актуальном состоянии по событиям voice:speaking. */
export function useSpeakingSync() {
  const qc = useQueryClient()
  useEffect(
    () =>
      realtime.subscribe('voice:speaking', (payload) => {
        qc.setQueryData<VoiceSession | null>(voiceKeys.current, (s) => (s ? applySpeaking(s, payload) : s))
      }),
    [qc],
  )
}
