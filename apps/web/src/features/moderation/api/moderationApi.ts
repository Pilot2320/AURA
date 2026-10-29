import type { User } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

/** Игрок глазами модератора: профиль и бан (core /admin/*, #41) */
export type ModeratedUser = User & {
  banned: boolean
  /** null при banned — навсегда */
  bannedUntil: string | null
  banReason: string | null
}

export interface ModerationAction {
  id: string
  action: 'ban' | 'unban' | 'delete'
  actor: { id: string; nickname: string | null }
  target: { id: string; nickname: string | null }
  reason: string | null
  until: string | null
  at: string
}

/** Права проверяет сервер (AURA_TEAM): не разработчику любой запрос сюда ответит 403 */
export const moderationApi = {
  find: (nickname: string) =>
    http<ModeratedUser>(`/admin/users?nickname=${encodeURIComponent(nickname.trim())}`),
  ban: (id: string, reason: string, until: string | null) =>
    http<ModeratedUser>(`/admin/users/${id}/ban`, {
      method: 'POST',
      body: JSON.stringify({ reason, until }),
    }),
  unban: (id: string) => http<ModeratedUser>(`/admin/users/${id}/ban`, { method: 'DELETE' }),
  remove: (id: string, reason: string) =>
    http<void>(`/admin/users/${id}`, { method: 'DELETE', body: JSON.stringify({ reason }) }),
}

export const moderationQueries = {
  actions: () =>
    queryOptions({
      queryKey: ['admin', 'actions'],
      queryFn: () => http<ModerationAction[]>('/admin/actions'),
      staleTime: 30_000,
    }),
}
