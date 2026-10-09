import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface ChannelUnread {
  /** Новых сообщений с последнего просмотра */
  count: number
  /** Из них упоминаний и ответов на ваши сообщения */
  mentions: number
  /** Клан канала; null — личная переписка */
  guildId: string | null
}

interface UnreadState {
  channels: Record<string, ChannelUnread>
  bump: (channelId: string, guildId: string | null, mention: boolean) => void
  clear: (channelId: string) => void
}

/**
 * Непрочитанное, пока messaging не считает его сам (issue #11): новые сообщения из сокета, пока канал не открыт,
 * сбрасываются при просмотре. Хранится в браузере — на каждом устройстве свой счёт, сообщения, пришедшие
 * при закрытой вкладке, не учитываются. Когда появится GET /me/unread, заменить источник здесь.
 */
export const useUnread = create<UnreadState>()(
  persist(
    (set) => ({
      channels: {},
      bump: (channelId, guildId, mention) =>
        set((s) => {
          const cur = s.channels[channelId] ?? { count: 0, mentions: 0, guildId }
          return {
            channels: {
              ...s.channels,
              [channelId]: { guildId, count: cur.count + 1, mentions: cur.mentions + (mention ? 1 : 0) },
            },
          }
        }),
      clear: (channelId) =>
        set((s) => {
          if (!s.channels[channelId]) return s
          const { [channelId]: _, ...rest } = s.channels
          return { channels: rest }
        }),
    }),
    { name: 'aura-unread' },
  ),
)

const sum = (list: ChannelUnread[]) =>
  list.reduce((acc, u) => ({ count: acc.count + u.count, mentions: acc.mentions + u.mentions }), {
    count: 0,
    mentions: 0,
  })

/** Непрочитанное в одном канале или личке */
export const useChannelUnread = (channelId: string) => useUnread((s) => s.channels[channelId])

/** Сумма по клану — для значка в колонке серверов */
export function useGuildUnread(guildId: string) {
  const channels = useUnread((s) => s.channels)
  return sum(Object.values(channels).filter((u) => u.guildId === guildId))
}

/** Сумма по личкам — для значка «Главная» */
export function useDmUnread() {
  const channels = useUnread((s) => s.channels)
  return sum(Object.values(channels).filter((u) => u.guildId === null))
}
