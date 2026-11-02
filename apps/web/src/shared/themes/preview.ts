import { create } from 'zustand'
import type { ThemeId } from './aura/engine.js'
/** Temporary fitting; never changes server equipment or saved appearance. */
export const useThemePreview = create<{
  owner: string
  id: ThemeId | null
  set: (owner: string, id: ThemeId | null) => void
}>((set) => ({ owner: '', id: null, set: (owner, id) => set({ owner, id }) }))
