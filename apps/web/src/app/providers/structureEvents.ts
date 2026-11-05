import type { Channel, DirectChannel, EventPayload, Guild, Message } from '@aura/contracts'
import type { QueryClient } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { dmKeys } from '@/entities/dm'
import { friendKeys } from '@/entities/friend'
import { guildQueries } from '@/entities/guild'

/** Что обработчикам нужно снаружи: кто я, что открыто, куда увести и что сказать */
export interface StructureContext {
  meId: string | undefined
  /** Открыт ли адрес, содержащий part */
  viewing: (part: string) => boolean
  goHome: () => void
  goGuild: (guildId: string) => void
  notify: (title: string, description?: string) => void
}

const guildList = () => guildQueries.list().queryKey
const guildName = (qc: QueryClient, guildId: string) =>
  qc.getQueryData<Guild[]>(guildList())?.find((g) => g.id === guildId)?.name
const dropGuild = (qc: QueryClient, guildId: string) =>
  qc.setQueryData<Guild[]>(guildList(), (old) => old?.filter((g) => g.id !== guildId))

/**
 * События «структуры» (задача #43): каналы, участники, удаление клана, профиль, новые лички, друзья.
 * Сервер шлёт только что и где изменилось — недостающее перезапрашиваем, очевидное правим в кэше сразу.
 */
export const structureEvents = {
  'channel:created': (qc: QueryClient, { guildId }: EventPayload<'channel:created'>) => {
    void qc.invalidateQueries({ queryKey: channelQueries.byGuild(guildId).queryKey })
  },

  'channel:deleted': (
    qc: QueryClient,
    { id, guildId }: EventPayload<'channel:deleted'>,
    ctx: StructureContext,
  ) => {
    qc.setQueryData<Channel[]>(channelQueries.byGuild(guildId).queryKey, (old) =>
      old?.filter((c) => c.id !== id),
    )
    if (ctx.viewing(`/${id}`)) {
      ctx.notify('Канал удалён', 'Открыли первый канал клана.')
      ctx.goGuild(guildId)
    }
  },

  'member:changed': (
    qc: QueryClient,
    { guildId, userId, role }: EventPayload<'member:changed'>,
    ctx: StructureContext,
  ) => {
    void qc.invalidateQueries({ queryKey: guildQueries.members(guildId).queryKey })
    if (userId !== ctx.meId || role !== null) return
    // Вас исключили (или вы вышли с другого устройства) — клан пропадает, открытый закрывается
    const name = guildName(qc, guildId)
    dropGuild(qc, guildId)
    if (ctx.viewing(`/g/${guildId}`)) {
      ctx.notify(`Доступ к клану${name ? ` ${name}` : ''} закрыт`)
      ctx.goHome()
    }
  },

  'guild:deleted': (qc: QueryClient, { guildId }: EventPayload<'guild:deleted'>, ctx: StructureContext) => {
    const name = guildName(qc, guildId)
    dropGuild(qc, guildId)
    qc.removeQueries({ queryKey: channelQueries.byGuild(guildId).queryKey })
    if (ctx.viewing(`/g/${guildId}`)) {
      ctx.notify(`Клан${name ? ` ${name}` : ''} удалён`)
      ctx.goHome()
    }
  },

  // Ник, аватар, цвет: справочник игроков (и «я») и списки участников кланов
  'user:updated': (qc: QueryClient, { userId }: EventPayload<'user:updated'>) => {
    void qc.invalidateQueries({
      queryKey: ['shop', 'appearance'],
      predicate: (q) => q.queryKey[3] === userId,
    })
    void qc.invalidateQueries({ queryKey: ['shop', userId, 'inventory'] })
    void qc.invalidateQueries({ queryKey: ['users'] })
    void qc.invalidateQueries({ queryKey: ['guilds'], predicate: (q) => q.queryKey[2] === 'members' })
  },

  // С вами начали личку — в список; NotificationSync подпишется на её топик, и придут сообщения
  'dm:created': (qc: QueryClient, dm: EventPayload<'dm:created'>) => {
    qc.setQueryData<DirectChannel[]>(dmKeys.all, (old) =>
      (old ?? []).some((d) => d.id === dm.id) ? old : [dm, ...(old ?? [])],
    )
    void qc.invalidateQueries({ queryKey: dmKeys.all })
  },

  'relationship:changed': (
    qc: QueryClient,
    { status }: EventPayload<'relationship:changed'>,
    ctx: StructureContext,
  ) => {
    void qc.invalidateQueries({ queryKey: friendKeys.all })
    if (status === 'incoming') ctx.notify('Новая заявка в друзья')
  },
}

/** Новое сообщение в личке: превью и время в списке (порядок «свежие сверху» делает select в dmQueries) */
export function touchDm(qc: QueryClient, msg: Message) {
  qc.setQueryData<DirectChannel[]>(dmKeys.all, (old) =>
    old?.map((d) =>
      d.id === msg.channelId ? { ...d, lastMessage: msg.text, lastMessageAt: msg.createdAt } : d,
    ),
  )
}
