import type { UpdateProfileRequest, User } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { userQueries } from '@/entities/user'
import { http } from '@/shared/api'

/** Сохранить профиль (core: PATCH /users/me). Сейчас сервис меняет только ник. */
export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) =>
      http<User>('/users/me', { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: (me) => {
      qc.setQueryData(userQueries.me().queryKey, me)
      // Ник виден везде: в чате, в списке друзей, в плитке «Клан онлайн»
      qc.setQueryData<User[]>(userQueries.all().queryKey, (old) =>
        old?.map((u) => (u.id === me.id ? { ...u, ...me, presence: u.presence } : u)),
      )
      useSession.setState((s) => (s.user ? { user: { ...s.user, ...me } } : s))
    },
  })
}
