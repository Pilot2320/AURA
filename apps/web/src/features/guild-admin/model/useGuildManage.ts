import type {
  Channel,
  Guild,
  GuildInvite,
  GuildMember,
  GuildRole,
  UpdateChannelRequest,
} from '@aura/contracts'
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { ApiError, http } from '@/shared/api'
import { toast } from '@/shared/ui'

const reason = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Сервер не отвечает. Можно повторить попытку.'
const failed = (title: string) => (err: unknown) => toast({ tone: 'error', title, description: reason(err) })

/** Приглашения клана (капитан и офицеры): GET /guilds/:id/invites */
export const inviteListQuery = (guildId: string) =>
  queryOptions({
    queryKey: ['guilds', guildId, 'invites'] as const,
    queryFn: () => http<GuildInvite[]>(`/guilds/${guildId}/invites`),
  })

/**
 * Управление кланом (core, бэкенд 0.1.8): роли и исключение, каналы, приглашения, капитанство, удаление.
 * После ответа сразу правим кэш — список участников и вкладки меняются без перезагрузки.
 */
export function useGuildManage(guildId: string) {
  const qc = useQueryClient()
  const membersKey = guildQueries.members(guildId).queryKey
  const channelsKey = channelQueries.byGuild(guildId).queryKey
  const invitesKey = inviteListQuery(guildId).queryKey

  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: GuildRole }) =>
      http<GuildMember>(`/guilds/${guildId}/members/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    onSuccess: (member, { role }) => {
      // Передали капитанство — прежний капитан стал офицером: проще перечитать список
      if (role === 'captain') void qc.invalidateQueries({ queryKey: membersKey })
      else
        qc.setQueryData<GuildMember[]>(membersKey, (old) =>
          old?.map((m) => (m.id === member.id ? { ...m, ...member } : m)),
        )
    },
    onError: failed('Роль не изменилась'),
  })

  const kick = useMutation({
    mutationFn: (userId: string) => http<void>(`/guilds/${guildId}/members/${userId}`, { method: 'DELETE' }),
    onSuccess: (_, userId) => {
      qc.setQueryData<GuildMember[]>(membersKey, (old) => old?.filter((m) => m.id !== userId))
      toast({ tone: 'success', title: 'Участник исключён' })
    },
    onError: failed('Не удалось исключить'),
  })

  const updateChannel = useMutation({
    mutationFn: ({ id, ...body }: UpdateChannelRequest & { id: string }) =>
      http<Channel>(`/guilds/${guildId}/channels/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: (channel) =>
      qc.setQueryData<Channel[]>(channelsKey, (old) => old?.map((c) => (c.id === channel.id ? channel : c))),
    onError: failed('Канал не изменился'),
  })

  const deleteChannel = useMutation({
    mutationFn: (id: string) => http<void>(`/guilds/${guildId}/channels/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => qc.setQueryData<Channel[]>(channelsKey, (old) => old?.filter((c) => c.id !== id)),
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Канал не удалён',
        description:
          err instanceof ApiError && err.status === 409
            ? 'Последний текстовый канал удалить нельзя.'
            : reason(err),
      }),
  })

  const revokeInvite = useMutation({
    mutationFn: (code: string) => http<void>(`/invites/${code}`, { method: 'DELETE' }),
    onSuccess: (_, code) =>
      qc.setQueryData<GuildInvite[]>(invitesKey, (old) => old?.filter((i) => i.code !== code)),
    onError: failed('Приглашение не отозвано'),
  })

  const deleteGuild = useMutation({
    mutationFn: () => http<void>(`/guilds/${guildId}`, { method: 'DELETE' }),
    onSuccess: () =>
      qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) => old?.filter((g) => g.id !== guildId)),
    onError: failed('Клан не удалён'),
  })

  const refreshInvites = () => qc.invalidateQueries({ queryKey: invitesKey })

  return { setRole, kick, updateChannel, deleteChannel, revokeInvite, deleteGuild, refreshInvites }
}
