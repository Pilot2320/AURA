import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** mention — упомянули @ником, reply — ответили на ваше сообщение, dm — личное сообщение */
export type InboxKind = 'mention' | 'reply' | 'dm' | 'place'

export interface InboxItem {
  /** id сообщения — одно уведомление на сообщение */
  id: string
  kind: InboxKind
  channelId: string
  /** null — личка */
  guildId: string | null
  /** Для личек — с кем переписка (адрес /home/dm/:userId) */
  dmUserId?: string
  authorId: string
  /** Начало текста без служебных маркеров */
  text: string
  /** Где: «#канал · Клан» или пусто для лички */
  place?: string
  at: string
  read: boolean
}

/** Сколько уведомлений хранить */
const LIMIT = 60

interface InboxState {
  items: InboxItem[]
  push: (item: Omit<InboxItem, 'read'>) => void
  markRead: (id: string) => void
  markChannelRead: (channelId: string) => void
  markAllRead: () => void
  clearAll: () => void
}

/** Лента уведомлений под колокольчиком: упоминания, ответы вам и лички. Хранится в браузере. */
export const useInbox = create<InboxState>()(
  persist(
    (set) => ({
      items: [],
      push: (item) =>
        set((s) =>
          s.items.some((i) => i.id === item.id)
            ? s
            : { items: [{ ...item, read: false }, ...s.items].slice(0, LIMIT) },
        ),
      markRead: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, read: true } : i)) })),
      markChannelRead: (channelId) =>
        set((s) =>
          s.items.some((i) => i.channelId === channelId && !i.read)
            ? { items: s.items.map((i) => (i.channelId === channelId ? { ...i, read: true } : i)) }
            : s,
        ),
      markAllRead: () => set((s) => ({ items: s.items.map((i) => ({ ...i, read: true })) })),
      clearAll: () => set({ items: [] }),
    }),
    { name: 'aura-inbox' },
  ),
)

export const useInboxUnreadCount = () => useInbox((s) => s.items.filter((i) => !i.read).length)
