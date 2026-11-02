import type { Guild, GuildMember, LiveStream, Message, Tournament, User } from '@aura/contracts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { dmQueries } from '@/entities/dm'
import { friendQueries } from '@/entities/friend'
import { guildQueries } from '@/entities/guild'
import { useInbox } from '@/entities/inbox'
import { messageKeys } from '@/entities/message'
import { useSession } from '@/entities/session'
import { applyFeaturedChange, applyStreamChange, streamKeys } from '@/entities/stream'
import { applyTournamentChange, tournamentKeys } from '@/entities/tournament'
import { rememberPresence, withLivePresence } from '@/entities/user/model/livePresence'
import { connection, realtime } from '@/shared/api'
import { toast } from '@/shared/ui'
import { router } from '../router/router'
import { type StructureContext, structureEvents, touchDm } from './structureEvents'

/**
 * Редкий опрос страхует потерю событий при обрывах связи; основной путь обновления — сокет.
 */
const STOPGAP_POLL_MS = { dms: 30_000, friends: 60_000 } as const

/** Навигация и тосты для structureEvents: провайдер стоит вне RouterProvider — ходим через сам роутер */
const structureCtx = (meId: string | undefined): StructureContext => ({
  meId,
  viewing: (part) => router.state.location.pathname.includes(part),
  goHome: () => void router.navigate({ to: '/home', replace: true }),
  goGuild: (guildId) => void router.navigate({ to: '/g/$guildId', params: { guildId }, replace: true }),
  notify: (title, description) => toast({ tone: 'info', title, description }),
})

/**
 * Кладёт события сокета в кэш запросов: новые сообщения, реакции, кто онлайн.
 * Сообщения дописываются только в уже загруженные каналы: иначе неоткрытый канал получил бы «историю»
 * из одного сообщения, и при открытии запрос посчитал бы её свежей.
 *
 * Онлайн: messaging отмечает игрока «в сети», пока он подключён к топику guild:<id> своего клана, и рассылает
 * presence:changed остальным участникам. Поэтому после входа подключаемся к топикам всех своих кланов
 * (и новых — после создания или вступления). Закрыл вкладку — сокет отключился, остальные видят «не в сети».
 */
export function RealtimeSync() {
  const qc = useQueryClient()
  const meId = useSession((s) => s.user?.id)
  const signedIn = useSession((s) => s.status === 'authenticated')
  const { data: guilds = [] } = useQuery({ ...guildQueries.list(), enabled: signedIn })
  const guildTopics = signedIn ? guilds.map((g) => `guild:${g.id}`).join(' ') : ''
  useQuery({ ...dmQueries.all(), enabled: signedIn, refetchInterval: STOPGAP_POLL_MS.dms })
  useQuery({ ...friendQueries.all(), enabled: signedIn, refetchInterval: STOPGAP_POLL_MS.friends })

  useEffect(() => {
    const ctx = structureCtx(meId)
    const offs = [
      realtime.subscribe('place:reminder', ({ place, minutes, guildId, dmUserId }) => {
        const title = `План через ${minutes === 120 ? '2 часа' : '15 минут'}`
        const inbox = useInbox.getState()
        inbox.push({
          id: `place:${place.id}:${place.plannedAt}:${minutes}`,
          kind: 'place',
          channelId: place.chatId,
          guildId: guildId ?? null,
          dmUserId,
          authorId: place.createdBy,
          text: place.title,
          place: title,
          at: new Date().toISOString(),
        })
        toast({ tone: 'info', title, description: place.title }, 10000)
        void qc.invalidateQueries({ queryKey: ['places', place.chatId] })
      }),
      realtime.subscribe('place:changed', (event) => {
        const chatId = 'place' in event ? event.place.chatId : event.chatId
        void qc.invalidateQueries({ queryKey: ['places', chatId] })
      }),
      realtime.subscribe('message:created', (msg) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(msg.channelId), (old) => {
          if (!old || old.some((m) => m.id === msg.id)) return old
          const rest = old.filter(
            (m) =>
              !(
                m.pending &&
                m.authorId === msg.authorId &&
                m.text === msg.text &&
                m.channelId === msg.channelId
              ),
          )
          return [...rest, msg]
        })
        touchDm(qc, msg)
      }),
      // Правка: текст меняется у всех сразу, с пометкой «изм.» (editedAt приходит в самом сообщении)
      realtime.subscribe('message:updated', (msg) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(msg.channelId), (old) =>
          old?.map((m) => (m.id === msg.id ? { ...m, ...msg, clientKey: m.clientKey, edited: true } : m)),
        )
      }),
      realtime.subscribe('message:deleted', ({ id, channelId }) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(channelId), (old) => old?.filter((m) => m.id !== id))
      }),
      realtime.subscribe('reaction:changed', (payload) => {
        qc.setQueryData<Message[]>(messageKeys.byChannel(payload.channelId), (old) =>
          old?.map((m) => {
            if (m.id !== payload.messageId) return m
            const reactions = m.reactions ?? []
            const exists = reactions.some((r) => r.key === payload.key)
            const next = exists
              ? reactions
                  .map((r) =>
                    r.key === payload.key
                      ? {
                          ...r,
                          count: payload.count,
                          reactedByMe: payload.userId === meId ? payload.reacted : r.reactedByMe,
                        }
                      : r,
                  )
                  .filter((r) => r.count > 0)
              : payload.count > 0
                ? [
                    ...reactions,
                    {
                      key: payload.key,
                      count: payload.count,
                      reactedByMe: payload.userId === meId && payload.reacted,
                    },
                  ]
                : reactions
            return { ...m, reactions: next }
          }),
        )
      }),
      // Эфиры клана: плитка «Стрим», открытая страница эфира (зрители, «закончился»), подписки
      realtime.subscribe('stream:changed', (stream) => {
        void qc.invalidateQueries({ queryKey: streamKeys.followedChannels })
        if (stream.guildId) {
          qc.setQueryData<LiveStream | null>(streamKeys.featured(stream.guildId), (cur) =>
            applyFeaturedChange(cur, stream),
          )
        }
        qc.setQueryData<LiveStream>(streamKeys.one(stream.id), (cur) => applyStreamChange(cur, stream))
        void qc.invalidateQueries({ queryKey: streamKeys.following })
        void qc.invalidateQueries({ queryKey: streamKeys.live })
        if (stream.status === 'ended')
          qc.setQueryData<{ live: LiveStream | null }>(streamKeys.channel(stream.hostId), (cur) =>
            cur ? { ...cur, live: null } : cur,
          )
        void qc.invalidateQueries({ queryKey: streamKeys.channel(stream.hostId) })
      }),
      // Тот, кого вы отслеживаете, начал эфир (user:<id>) — как уведомление Twitch; список слева обновляется
      realtime.subscribe('stream:live', (stream) => {
        void qc.invalidateQueries({ queryKey: streamKeys.followedChannels })
        const host = qc.getQueryData<User[]>(['users'])?.find((u) => u.id === stream.hostId)
        toast(
          { tone: 'info', title: `${host?.nickname ?? 'Канал'} в эфире`, description: stream.title },
          7000,
        )
        void qc.invalidateQueries({ queryKey: streamKeys.following })
        void qc.invalidateQueries({ queryKey: streamKeys.live })
      }),
      // Клан изменили (название, значок, баннер, сцена) — у всех участников сразу
      realtime.subscribe('guild:updated', (guild) => {
        qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) =>
          old?.map((g) => (g.id === guild.id ? { ...g, ...guild } : g)),
        )
      }),
      // Турнир создан, кто-то записался или отменил запись — плитка и «N/M команд» у всех
      realtime.subscribe('tournament:changed', (t) => {
        qc.setQueryData<Tournament | null>(tournamentKeys.upcoming(t.guildId), (cur) =>
          applyTournamentChange(cur, t),
        )
        if (t.status === 'finished' || t.status === 'cancelled') {
          void qc.invalidateQueries({ queryKey: tournamentKeys.upcoming(t.guildId) })
        }
      }),
      // События задачи #43 (каналы, участники, удаление клана, профиль, лички, друзья) — structureEvents.ts
      ...Object.entries(structureEvents).map(([type, apply]) =>
        realtime.subscribe(type as keyof typeof structureEvents, (payload) =>
          (apply as (q: typeof qc, p: typeof payload, c: StructureContext) => void)(qc, payload, ctx),
        ),
      ),
      realtime.subscribe('presence:changed', ({ userId, presence, activity }) => {
        rememberPresence(userId, presence, activity ?? undefined)
        qc.setQueryData<User[]>(['users'], (old) => (old ? withLivePresence([...old]) : old))
        // Списки участников кланов («Клан онлайн», «в сети» в шапке) — тоже сразу, без перезапроса
        qc.setQueriesData<GuildMember[]>(
          { queryKey: ['guilds'], predicate: (q) => q.queryKey[2] === 'members' },
          (old) => (old ? withLivePresence(old) : old),
        )
      }),
    ]
    return () => {
      for (const off of offs) off()
    }
  }, [qc, meId])

  // Связь вернулась (обрыв, сон ноутбука, свёрнутая вкладка): пока сокета не было, события не приходили —
  // перезапрашиваем открытые ленты (подгруженная история сохраняется, см. mergeLatest), участников и лички
  useEffect(
    () =>
      connection.onReconnect(() => {
        void qc.invalidateQueries({ queryKey: ['messages'] })
        void qc.invalidateQueries({ queryKey: ['guilds'] })
        void qc.invalidateQueries({ queryKey: ['dms'] })
      }),
    [qc],
  )

  // После подписок: при входе в топик сервис сразу присылает, кто из клана уже в сети
  useEffect(() => {
    if (signedIn) realtime.join('streams')
    if (!guildTopics) return
    for (const topic of guildTopics.split(' ')) realtime.join(topic)
  }, [guildTopics, signedIn])

  return null
}
