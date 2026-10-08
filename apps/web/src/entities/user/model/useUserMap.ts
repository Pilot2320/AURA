import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { userQueries } from '../api/userQueries'

/** Быстрый доступ к пользователю по id в любом месте интерфейса. */
export function useUserMap() {
  const { data = [] } = useQuery(userQueries.all())
  const me = useSession((s) => s.user)
  const map = new Map<string, User>(data.map((u) => [u.id, u]))
  if (me) map.set(me.id, { ...me, ...map.get(me.id) })
  return map
}
