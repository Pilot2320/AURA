import { create } from 'zustand'

interface PaletteState {
  open: boolean
  show: () => void
  hide: () => void
  toggle: () => void
}

/** Палитра Ctrl K: открыть можно и горячей клавишей, и кнопкой «Поиск» в любой верхней панели */
export const usePalette = create<PaletteState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  toggle: () => set((s) => ({ open: !s.open })),
}))
