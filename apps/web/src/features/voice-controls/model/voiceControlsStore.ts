import { create } from 'zustand'

interface VoiceControlsState {
  micMuted: boolean
  deafened: boolean
  sharingScreen: boolean
  toggle: (key: 'micMuted' | 'deafened' | 'sharingScreen') => void
}

/** Локальное состояние кнопок голоса. Подключение к LiveKit появится в shared/api/voice. */
export const useVoiceControls = create<VoiceControlsState>((set) => ({
  micMuted: false,
  deafened: false,
  sharingScreen: false,
  toggle: (key) => set((s) => ({ [key]: !s[key] }) as Partial<VoiceControlsState>),
}))
