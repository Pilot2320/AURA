import type { UpdateProfileRequest, User } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { userQueries } from '@/entities/user'
import { ApiError, http } from '@/shared/api'

/** Save the profile through core, keeping the response bound to its original account. */
export function useUpdateProfile() {
  const qc = useQueryClient()
  const accountId = useSession((state) => state.user?.id)
  return useMutation({
    scope: { id: `profile-${accountId}` },
    mutationFn: async (body: UpdateProfileRequest) => {
      if (!accountId || useSession.getState().user?.id !== accountId)
        throw new ApiError(401, 'Аккаунт изменился. Нужно заново открыть настройки.', 'account_changed')
      const saved = await http<User>('/users/me', { method: 'PATCH', body: JSON.stringify(body) })
      if (saved.id !== accountId)
        throw new ApiError(502, 'Не удалось проверить сохранённый профиль.', 'invalid_profile')
      return saved
    },
    onSuccess: (me) => {
      if (useSession.getState().user?.id !== accountId || me.id !== accountId) return
      qc.setQueryData(userQueries.me().queryKey, me)
      // Ник виден везде: в чате, в списке друзей, в плитке «Клан онлайн»
      qc.setQueryData<User[]>(userQueries.all().queryKey, (old) =>
        old?.map((u) => (u.id === me.id ? { ...u, ...me, presence: u.presence } : u)),
      )
      useSession.setState((s) => (s.user ? { user: { ...s.user, ...me } } : s))
    },
  })
}
