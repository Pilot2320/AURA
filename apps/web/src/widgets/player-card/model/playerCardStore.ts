import { create } from 'zustand'

interface Anchor {
  top: number
  left: number
  right: number
  bottom: number
}

export interface PlayerCardData {
  userId: string
  anchor: Anchor
  guildId?: string
}

interface PlayerCardState {
  card: PlayerCardData | null
  /** Открыть карточку рядом с элементом (ник или аватар в чате). guildId — показать роль в этом клане */
  open: (userId: string, anchorEl: HTMLElement, guildId?: string) => void
  close: () => void
}

/** Одна карточка игрока на всё приложение: открывает чат, показывает PlayerCardHost в каркасе */
export const usePlayerCard = create<PlayerCardState>()((set) => ({
  card: null,
  open: (userId, anchorEl, guildId) => {
    const { top, left, right, bottom } = anchorEl.getBoundingClientRect()
    set({ card: { userId, guildId, anchor: { top, left, right, bottom } } })
  },
  close: () => set({ card: null }),
}))
