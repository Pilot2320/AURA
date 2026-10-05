import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { userQueries } from '../api/userQueries'

/** Быстрый доступ к пользователю по id в любом месте интерфейса. */
export function useUserMap() {
  const { data = [] } = useQuery(userQueries.all())
  return new Map<string, User>(data.map((u) => [u.id, u]))
}
