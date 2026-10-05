import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'

interface AppearanceState {
  theme: Theme
  reduceTransparency: boolean
  toggleTheme: () => void
  toggleTransparency: () => void
}

/** Настройки внешнего вида: сохраняются в localStorage, применяются в app/providers. */
export const useAppearance = create<AppearanceState>()(
  persist(
    (set) => ({
      theme: 'dark',
      reduceTransparency: false,
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      toggleTransparency: () => set((s) => ({ reduceTransparency: !s.reduceTransparency })),
    }),
    { name: 'aura-appearance' },
  ),
)
