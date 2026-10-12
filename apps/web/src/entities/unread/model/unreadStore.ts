import { create } from 'zustand'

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
  /** Заменить всё снимком с сервера (GET /me/unread) */
  replace: (channels: Record<string, ChannelUnread>) => void
}

/**
 * Непрочитанное. Источник правды — messaging (GET /me/unread, общий на аккаунт): снимок берёт UnreadSync
 * после входа, при возврате на вкладку и после переподключения. Между снимками счётчик ведётся на месте:
 * входящее из сокета прибавляет, просмотр канала обнуляет (и отправляет PUT /read, см. useMarkRead).
 */
export const useUnread = create<UnreadState>()((set) => ({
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
  replace: (channels) => set({ channels }),
}))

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
