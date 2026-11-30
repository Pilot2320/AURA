import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isAuraAndroid } from '@/shared/lib/auraAndroid'

export type MotionLevel = 'system' | 'reduced' | 'full'
export type ChatDensity = 'cozy' | 'compact'
export type ChatTextSize = 'sm' | 'md' | 'lg'

export interface AppearancePrefs {
  reduceTransparency: boolean
  motion: MotionLevel
  sceneMotion: boolean
  winterSounds: boolean
  density: ChatDensity
  chatText: ChatTextSize
}

interface AppearanceState extends AppearancePrefs {
  toggleTransparency: () => void
  set: (patch: Partial<AppearancePrefs>) => void
}

const androidClient = typeof navigator !== 'undefined' && isAuraAndroid(navigator.userAgent)

/** Старые цвета, темы и фоны исключаются при чтении и записи настроек браузера. */
export function appearancePrefs(raw: unknown): AppearancePrefs {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppearancePrefs>
  return {
    reduceTransparency:
      typeof saved.reduceTransparency === 'boolean' ? saved.reduceTransparency : androidClient,
    motion: saved.motion === 'reduced' || saved.motion === 'full' ? saved.motion : 'system',
    sceneMotion: typeof saved.sceneMotion === 'boolean' ? saved.sceneMotion : !androidClient,
    winterSounds: saved.winterSounds === true,
    density: saved.density === 'compact' ? 'compact' : 'cozy',
    chatText: saved.chatText === 'sm' || saved.chatText === 'lg' ? saved.chatText : 'md',
  }
}

export const useAppearance = create<AppearanceState>()(
  persist(
    (set) => ({
      ...appearancePrefs(undefined),
      set: (patch) => set(patch),
      toggleTransparency: () => set((state) => ({ reduceTransparency: !state.reduceTransparency })),
    }),
    {
      name: 'aura-appearance',
      version: 1,
      migrate: (saved) => appearancePrefs(saved),
      merge: (saved, current) => ({ ...current, ...appearancePrefs(saved) }),
      partialize: (state) => appearancePrefs(state),
    },
  ),
)
