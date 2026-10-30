import type { Channel, DirectChannel, Guild, Message, User } from '@aura/contracts'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { dmKeys, dmQueries } from '@/entities/dm'
import { guildQueries, notifyLevelOf, useGuildPrefs } from '@/entities/guild'
import { type InboxKind, useInbox, useInboxUnreadCount } from '@/entities/inbox'
import { messageKeys, messageQueries, parseReply } from '@/entities/message'
import { useSession } from '@/entities/session'
import { useUnread } from '@/entities/unread'
import { mentions, shouldNotify, useNotifyPrefs } from '@/features/notification-settings'
import { useVoicePrefs } from '@/features/voice-settings'
import { realtime } from '@/shared/api'
import { playSound, type SoundKind } from '@/shared/lib/audio'
import { router } from '../router/router'

/** Не чаще одного звука в секунду: пачка сообщений не превращается в трель */
const SOUND_GAP_MS = 1000
/** Сколько текста класть в уведомление */
const PREVIEW = 140

/** Какой канал или личка сейчас открыты на экране (по адресу) */
function openChannelId(path: string, dms: DirectChannel[] | undefined) {
  const channel = /\/c\/([^/?]+)/.exec(path)?.[1]
  if (channel) return channel
  const dmUser = /^\/home\/dm\/([^/?]+)/.exec(path)?.[1]
  return dmUser ? dms?.find((d) => d.userId === dmUser)?.id : undefined
}

/**
 * Всё, что происходит с новым сообщением из сокета, кроме самой ленты (её ведёт RealtimeSync):
 * - непрочитанное — счётчики у кланов, каналов и личек (entities/unread);
 * - лента под колокольчиком — упоминания, ответы на ваши сообщения, лички (entities/inbox);
 * - звук и системное уведомление — по настройкам уведомлений и уровню клана;
 * - число важного в заголовке вкладки: «(3) AURA».
 * Открытый на экране канал не считается и не беспокоит; при его открытии счётчик и уведомления гаснут.
 */
export function NotificationSync() {
  const qc = useQueryClient()
  const signedIn = useSession((s) => s.status === 'authenticated')
  const delivered = useRef(new Set<string>())
  useEffect(() => {
    if (!signedIn) delivered.current.clear()
  }, [signedIn])
  // Провайдер стоит вне RouterProvider (useRouterState тут недоступен) — следим за адресом через сам роутер
  const [pathname, setPathname] = useState(router.state.location.pathname)
  useEffect(() => router.subscribe('onResolved', () => setPathname(router.state.location.pathname)), [])

  // Сокет присылает сообщения только из топиков, на которые подписаны. Чтобы считать непрочитанное и уведомлять
  // обо всех кланах и личках, а не только об открытых за сессию, подписываемся на все текстовые каналы.
  const { data: guilds = [] } = useQuery({ ...guildQueries.list(), enabled: signedIn })
  const { data: dms } = useQuery({ ...dmQueries.all(), enabled: signedIn })
  const channelLists = useQueries({
    queries: guilds.map((g) => ({ ...channelQueries.byGuild(g.id), enabled: signedIn })),
  })
  const topics = [
    ...channelLists.flatMap((q) =>
      (q.data ?? []).filter((c) => c.kind === 'text').map((c) => `channel:${c.id}`),
    ),
    ...(dms ?? []).map((d) => `channel:${d.id}`),
  ].join(' ')
  useEffect(() => {
    if (!signedIn || !topics) return
    for (const topic of topics.split(' ')) realtime.join(topic)
  }, [signedIn, topics])

  // Открыли канал или личку (или вернулись в окно) — непрочитанное и уведомления этого канала гаснут
  const viewingId = openChannelId(pathname, dms)
  useEffect(() => {
    if (!viewingId) return
    const read = () => {
      if (document.visibilityState !== 'visible') return
      useUnread.getState().clear(viewingId)
      useInbox.getState().markChannelRead(viewingId)
    }
    read()
    window.addEventListener('focus', read)
    document.addEventListener('visibilitychange', read)
    return () => {
      window.removeEventListener('focus', read)
      document.removeEventListener('visibilitychange', read)
    }
  }, [viewingId])

  // Число важного (упоминания, ответы, лички) — в заголовке вкладки, видно даже из другой вкладки
  const important = useInboxUnreadCount()
  useEffect(() => {
    document.title = important > 0 ? `(${important > 99 ? '99+' : important}) AURA` : 'AURA'
  }, [important])

  useEffect(() => {
    let lastSound = 0
    return realtime.subscribe('message:created', async (msg) => {
      const me = useSession.getState().user
      if (!me || msg.authorId === me.id) return

      // Где сообщение: канал клана (из кэша каналов) или личная переписка
      const channel = qc
        .getQueriesData<Channel[]>({ queryKey: ['channels'] })
        .flatMap(([, list]) => list ?? [])
        .find((c) => c.id === msg.channelId)
      const dm = channel
        ? undefined
        : qc.getQueryData<DirectChannel[]>(dmKeys.all)?.find((d) => d.id === msg.channelId)
      if (!channel && !dm) return
      // DM messages can arrive through both the chat and personal topics.
      if (delivered.current.has(msg.id)) return
      delivered.current.add(msg.id)
      if (delivered.current.size > 2000) {
        const oldest = delivered.current.values().next().value
        if (oldest) delivered.current.delete(oldest)
      }

      const { body, replyToId } = parseReply(msg.text)
      const replyTarget = msg.replyTo?.id ?? replyToId
      // Ответили ли на моё сообщение: по replyTo от сервиса, иначе ищем оригинал в истории канала —
      // если канал ещё не открывали, подгружаем её (заодно она будет готова, когда его откроют)
      let repliedToMe = msg.replyTo?.authorId === me.id
      if (!repliedToMe && replyTarget && !msg.replyTo) {
        const key = messageKeys.byChannel(msg.channelId)
        const history =
          qc.getQueryData<Message[]>(key)?.some((m) => m.id === replyTarget) === true
            ? qc.getQueryData<Message[]>(key)
            : await qc.fetchQuery(messageQueries.byChannel(msg.channelId)).catch(() => undefined)
        repliedToMe = history?.some((m) => m.id === replyTarget && m.authorId === me.id) === true
      }
      const mentionsMe = mentions(body, me.nickname) || repliedToMe

      const onScreen = document.visibilityState === 'visible' && document.hasFocus()
      const viewing = onScreen && openChannelId(router.state.location.pathname, dms) === msg.channelId
      const hidden = channel ? (useGuildPrefs.getState().hidden[channel.guildId] ?? []) : []
      const hiddenChannel = channel ? hidden.includes(channel.id) : false
      const level = channel ? notifyLevelOf(channel.guildId) : 'all'

      // Непрочитанное: всё, кроме скрытых каналов и кланов «без уведомлений» — там только упоминания
      if (!viewing && (mentionsMe || (!hiddenChannel && level !== 'none'))) {
        useUnread.getState().bump(msg.channelId, channel?.guildId ?? null, mentionsMe)
      }

      // Лента уведомлений: лички, упоминания и ответы вам
      const kind: InboxKind | null = dm ? 'dm' : repliedToMe ? 'reply' : mentionsMe ? 'mention' : null
      if (kind && !viewing) {
        const guild = channel
          ? qc.getQueryData<Guild[]>(guildQueries.list().queryKey)?.find((g) => g.id === channel.guildId)
          : undefined
        useInbox.getState().push({
          id: msg.id,
          kind,
          channelId: msg.channelId,
          guildId: channel?.guildId ?? null,
          dmUserId: dm?.userId,
          authorId: msg.authorId,
          text: (body || (msg.attachments?.length ? 'Вложение' : '')).slice(0, PREVIEW),
          place: channel ? `#${channel.name}${guild ? ` · ${guild.name}` : ''}` : undefined,
          at: msg.createdAt,
        })
      }

      const prefs = useNotifyPrefs.getState()
      const notify = shouldNotify({
        fromMe: false,
        viewing,
        level: channel ? level : prefs.dms ? 'all' : 'none',
        mentionsMe,
        hiddenChannel,
      })
      if (!notify) return

      if (prefs.sound && Date.now() - lastSound > SOUND_GAP_MS) {
        lastSound = Date.now()
        const sound: SoundKind = dm ? 'dm' : mentionsMe ? 'mention' : 'message'
        void playSound(sound, { sinkId: useVoicePrefs.getState().outputId })
      }
      if (prefs.desktop && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const author = qc.getQueryData<User[]>(['users'])?.find((u) => u.id === msg.authorId)
        const title = channel
          ? `${author?.nickname ?? 'Сообщение'} · #${channel.name}`
          : (author?.nickname ?? 'Личное сообщение')
        const n = new Notification(title, {
          body: body || 'Вложение',
          icon: '/favicon.svg',
          tag: msg.channelId,
        })
        n.onclick = () => {
          window.focus()
          n.close()
          if (channel) {
            void router.navigate({
              to: '/g/$guildId/c/$channelId',
              params: { guildId: channel.guildId, channelId: channel.id },
            })
          } else if (dm) {
            void router.navigate({ to: '/home/dm/$userId', params: { userId: dm.userId } })
          }
        }
      }
    })
  }, [qc, dms])

  return null
}
