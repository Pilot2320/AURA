import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'
/** system — как в настройках ОС (prefers-reduced-motion), reduced — без перемещений, full — всегда полностью */
export type MotionLevel = 'system' | 'reduced' | 'full'
export type ChatDensity = 'cozy' | 'compact'
export type ChatTextSize = 'sm' | 'md' | 'lg'

export interface AppearancePrefs {
  theme: Theme
  reduceTransparency: boolean
  motion: MotionLevel
  /** Фигуры фона плывут; выключено — замирают на месте */
  sceneMotion: boolean
  density: ChatDensity
  chatText: ChatTextSize
}

interface AppearanceState extends AppearancePrefs {
  toggleTheme: () => void
  toggleTransparency: () => void
  set: (patch: Partial<AppearancePrefs>) => void
}

/** Настройки внешнего вида: сохраняются в localStorage, применяются в app/providers. */
export const useAppearance = create<AppearanceState>()(
  persist(
    (set) => ({
      theme: 'dark',
      reduceTransparency: false,
      motion: 'system',
      sceneMotion: true,
      density: 'cozy',
      chatText: 'md',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      toggleTransparency: () => set((s) => ({ reduceTransparency: !s.reduceTransparency })),
      set: (patch) => set(patch),
    }),
    { name: 'aura-appearance' },
  ),
)
