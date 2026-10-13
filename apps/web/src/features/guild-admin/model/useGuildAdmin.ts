import type { Channel } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { ApiError, http } from '@/shared/api'
import { toast } from '@/shared/ui'

const reason = (err: unknown) => (err instanceof ApiError ? err.message : 'Попробуйте ещё раз')

export type NewChannelKind = 'text' | 'voice'

/** Новый канал — текстовый или голосовой (core: POST /guilds/:id/channels, капитан и офицеры) */
export function useCreateChannel(guildId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ name, kind }: { name: string; kind: NewChannelKind }) =>
      http<Channel>(`/guilds/${guildId}/channels`, {
        method: 'POST',
        body: JSON.stringify({ name, kind }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: channelQueries.byGuild(guildId).queryKey }),
    onError: (err) => toast({ tone: 'error', title: 'Канал не создан', description: reason(err) }),
  })
}

/** Код приглашения в клан (core: POST /guilds/:id/invites, создаёт капитан) — сразу в буфер обмена */
export function useCreateInvite(guildId: string) {
  return useMutation({
    mutationFn: async () => {
      const invite = await http<{ code: string; url: string }>(`/guilds/${guildId}/invites`, {
        method: 'POST',
      })
      await navigator.clipboard.writeText(invite.code).catch(() => undefined)
      return invite
    },
    onSuccess: ({ code }) => toast({ tone: 'success', title: 'Код скопирован', description: code }),
    onError: (err) =>
      toast({ tone: 'error', title: 'Не удалось создать приглашение', description: reason(err) }),
  })
}
