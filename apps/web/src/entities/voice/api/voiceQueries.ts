import type { VoiceSession } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { voiceSession } from '@/shared/api/mocks/data'
import { env } from '@/shared/config'

export const voiceKeys = {
  current: ['voice', 'current'] as const,
}

export const voiceQueries = {
  current: () =>
    queryOptions({
      queryKey: voiceKeys.current,
      queryFn: async () => (env.mocks('media') ? voiceSession : http<VoiceSession | null>('/voice/current')),
    }),
}
