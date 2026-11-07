import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { equippedLook, type ResolvedLook, shopQueries } from '@/entities/shop'
import { cleanLook } from '../lib/look'

export function useLook(user: Partial<Pick<User, 'id' | 'look'>> | undefined): ResolvedLook | undefined {
  const viewer = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(viewer, user?.id ?? ''))
  return equippedLook(cleanLook(user?.look), data?.equipped ?? [])
}
