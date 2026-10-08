import type { InvitePreview } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const inviteKeys = {
  preview: (code: string) => ['invite', code] as const,
}

export const inviteQueries = {
  /** Превью клана по коду приглашения (core). Доступно и гостям */
  preview: (code: string) =>
    queryOptions({
      queryKey: inviteKeys.preview(code),
      queryFn: () => http<InvitePreview>(`/invites/${code}`),
      retry: false,
    }),
}
