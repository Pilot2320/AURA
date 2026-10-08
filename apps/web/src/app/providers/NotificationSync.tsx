import type { Channel, DirectChannel, User } from '@aura/contracts'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { channelQueries } from '@/entities/channel'
import { dmKeys, dmQueries } from '@/entities/dm'
import { guildQueries, notifyLevelOf, useGuildPrefs } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { mentions, shouldNotify, useNotifyPrefs } from '@/features/notification-settings'
import { useVoicePrefs } from '@/features/voice-settings'
import { realtime } from '@/shared/api'
import { playChime } from '@/shared/lib/audio'
import { router } from '../router/router'

/** Не чаще одного звука в секунду: пачка сообщений не превращается в трель */
const SOUND_GAP_MS = 1000

/**
 * Уведомления о новых сообщениях: системные (если разрешены) и звук. Что считать важным — настройки
 * уведомлений и уровень клана из «Моих настроек»; открытый на экране канал не беспокоит.
 */
export function NotificationSync() {
  const qc = useQueryClient()
  const signedIn = useSession((s) => s.status === 'authenticated')
  const enabled = useNotifyPrefs((s) => signedIn && (s.desktop || s.sound))

  // Сокет присылает сообщения только из топиков, на которые подписаны. Чтобы уведомлять обо всех
  // кланах и личках, а не только об открытых за сессию, подписываемся на все текстовые каналы.
  const { data: guilds = [] } = useQuery({ ...guildQueries.list(), enabled })
  const { data: dms = [] } = useQuery({ ...dmQueries.all(), enabled })
  const channelLists = useQueries({
    queries: guilds.map((g) => ({ ...channelQueries.byGuild(g.id), enabled })),
  })
  const topics = [
    ...channelLists.flatMap((q) =>
      (q.data ?? []).filter((c) => c.kind === 'text').map((c) => `channel:${c.id}`),
    ),
    ...dms.map((d) => `channel:${d.id}`),
  ].join(' ')
  useEffect(() => {
    if (!enabled || !topics) return
    for (const topic of topics.split(' ')) realtime.join(topic)
  }, [enabled, topics])

  useEffect(() => {
    let lastSound = 0
    return realtime.subscribe('message:created', (msg) => {
      const me = useSession.getState().user
      if (!me) return
      const prefs = useNotifyPrefs.getState()
      if (!prefs.desktop && !prefs.sound) return

      // Где сообщение: канал клана (из кэша каналов) или личная переписка
      const channel = qc
        .getQueriesData<Channel[]>({ queryKey: ['channels'] })
        .flatMap(([, list]) => list ?? [])
        .find((c) => c.id === msg.channelId)
      const dm = channel
        ? undefined
        : qc.getQueryData<DirectChannel[]>(dmKeys.all)?.find((d) => d.id === msg.channelId)
      if (!channel && !dm) return

      const path = router.state.location.pathname
      const onScreen = document.visibilityState === 'visible' && document.hasFocus()
      const viewing =
        onScreen && (channel ? path.endsWith(`/c/${channel.id}`) : path === `/home/dm/${dm?.userId}`)
      const hidden = channel ? (useGuildPrefs.getState().hidden[channel.guildId] ?? []) : []

      const notify = shouldNotify({
        fromMe: msg.authorId === me.id,
        viewing,
        level: channel ? notifyLevelOf(channel.guildId) : prefs.dms ? 'all' : 'none',
        mentionsMe: mentions(msg.text, me.nickname),
        hiddenChannel: channel ? hidden.includes(channel.id) : false,
      })
      if (!notify) return

      if (prefs.sound && Date.now() - lastSound > SOUND_GAP_MS) {
        lastSound = Date.now()
        void playChime({ sinkId: useVoicePrefs.getState().outputId })
      }
      if (prefs.desktop && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const author = qc.getQueryData<User[]>(['users'])?.find((u) => u.id === msg.authorId)
        const title = channel
          ? `${author?.nickname ?? 'Сообщение'} · #${channel.name}`
          : (author?.nickname ?? 'Личное сообщение')
        const n = new Notification(title, {
          body: msg.text || 'Вложение',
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
  }, [qc])

  return null
}
