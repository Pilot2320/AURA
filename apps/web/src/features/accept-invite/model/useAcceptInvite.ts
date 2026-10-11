import type { Guild } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { guildQueries } from '@/entities/guild'
import { inviteKeys } from '@/entities/invite'
import { http } from '@/shared/api'

/** Вступить в клан по приглашению (core: POST /invites/:code/accept) */
export function useAcceptInvite(code: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => http<Guild>(`/invites/${code}/accept`, { method: 'POST' }),
    onSuccess: (guild) => {
      const key = guildQueries.list().queryKey
      // Список ещё не загружали (пришли по прямой ссылке) — не дописываем в пустой кэш, а перезапрашиваем
      if (qc.getQueryData(key)) {
        qc.setQueryData(key, (old = []) => (old.some((g) => g.id === guild.id) ? old : [...old, guild]))
      } else {
        qc.invalidateQueries({ queryKey: key })
      }
      qc.invalidateQueries({ queryKey: inviteKeys.preview(code).slice(0, 2) })
    },
  })
}
