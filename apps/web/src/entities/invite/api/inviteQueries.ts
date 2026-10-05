import type { InvitePreview } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { delay } from '@/shared/api/mocks/delay'
import { mockInvitePreview } from '@/shared/api/mocks/invites'
import { env } from '@/shared/config'

export const inviteKeys = {
  preview: (code: string) => ['invite', code] as const,
}

export const inviteQueries = {
  /** Превью клана по коду приглашения (core). Доступно и гостям */
  preview: (code: string) =>
    queryOptions({
      queryKey: inviteKeys.preview(code),
      queryFn: async () => {
        if (!env.mocks('core')) return http<InvitePreview>(`/invites/${code}`)
        await delay(500)
        return mockInvitePreview(code)
      },
      retry: false,
    }),
}
