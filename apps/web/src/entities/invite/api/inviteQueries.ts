import type { InvitePreview } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const inviteKeys = {
  /** authed в ключе: после входа превью запрашивается заново, уже с токеном */
  preview: (code: string, authed = true) => ['invite', code, authed] as const,
}

export const inviteQueries = {
  /**
   * Превью клана по коду приглашения (core). Задумано и для гостей, но core 0.1.7 отдаёт его только после входа
   * (гостю — 401, задача бэку #23): тогда экран приглашения зовёт войти и вернуться сюда же
   */
  preview: (code: string, authed = true) =>
    queryOptions({
      queryKey: inviteKeys.preview(code, authed),
      queryFn: () => http<InvitePreview>(`/invites/${code}`),
      retry: false,
    }),
}
