import { create } from 'zustand'

/** left — серверы и каналы (или лички), right — плитки клана (или «Сейчас играют») */
export type DrawerSide = 'left' | 'right'

interface DrawerState {
  /** Какая шторка открыта на телефоне; одновременно — только одна */
  open: DrawerSide | null
  show: (side: DrawerSide) => void
  close: () => void
}

/** Шторки мобильной раскладки: кнопки в верхней панели открывают, переход по ссылке закрывает */
export const useDrawers = create<DrawerState>()((set) => ({
  open: null,
  show: (side) => set({ open: side }),
  close: () => set({ open: null }),
}))
