import type { User } from '@aura/contracts'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { userQueries } from '../api/userQueries'

/**
 * Быстрый доступ к пользователю по id в любом месте интерфейса.
 * GET /users отдаёт только знакомых (#41): друзей, участников моих кланов, собеседников. Кого там нет
 * (ведущий чужого эфира, бывший участник клана в старых сообщениях), передайте в ids — дозапросим по id
 */
export function useUserMap(ids: readonly (string | undefined)[] = []) {
  const { data = [] } = useQuery(userQueries.all())
  const me = useSession((s) => s.user)
  const map = new Map<string, User>(data.map((u) => [u.id, u]))
  if (me) map.set(me.id, { ...me, ...map.get(me.id) })
  const missing = [...new Set(ids)].filter((id): id is string => !!id && !map.has(id))
  const extra = useQueries({ queries: missing.map((id) => userQueries.one(id)) })
  for (const q of extra) if (q.data) map.set(q.data.id, q.data)
  return map
}
