import type { ProfileLook, User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useSession } from '@/entities/session'
import { equippedLook, type ResolvedLook, shopQueries } from '@/entities/shop'
import { cleanLook, LOOK_SERVER_READY } from '../lib/look'

interface LookDraftState {
  /** Чей черновик — показываем его только на своём профиле */
  ownerId?: string
  look?: ProfileLook
  save: (ownerId: string, look: ProfileLook | undefined) => void
}

/**
 * Черновик своего оформления, пока сервер не хранит поле look (#46): видно только вам, на этом устройстве.
 * Когда LOOK_SERVER_READY — источник правды сервер, черновик не нужен
 */
export const useLookDraft = create<LookDraftState>()(
  persist(
    (set) => ({
      save: (ownerId, look) => set({ ownerId, look: cleanLook(look) }),
    }),
    { name: 'aura-look-draft' },
  ),
)

/** Оформление игрока: с сервера, а для себя — из черновика, пока сервер его не хранит */
export function useBaseLook(user: Partial<Pick<User, 'id' | 'look'>> | undefined): ProfileLook | undefined {
  const draft = useLookDraft((s) => (s.ownerId && s.ownerId === user?.id ? s.look : undefined))
  const server = cleanLook(user?.look)
  return LOOK_SERVER_READY ? server : (server ?? draft)
}
export function useLook(user: Partial<Pick<User, 'id' | 'look'>> | undefined): ResolvedLook | undefined {
  const viewer = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(viewer, user?.id ?? ''))
  return equippedLook(useBaseLook(user), data?.equipped ?? [])
}
