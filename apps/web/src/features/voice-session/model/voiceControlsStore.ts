import { create } from 'zustand'

interface VoiceControlsState {
  micMuted: boolean
  deafened: boolean
  sharingScreen: boolean
  set: (patch: Partial<Pick<VoiceControlsState, 'micMuted' | 'deafened' | 'sharingScreen'>>) => void
}

/**
 * Кнопки голоса: микрофон, звук, экран. Микрофон и звук помнятся между входами (как в Discord: зашли
 * с выключенным микрофоном — так и остаётся), экран выключается при выходе. Меняет их useVoiceSession —
 * вместе с LiveKit и сервисом media.
 */
export const useVoiceControls = create<VoiceControlsState>((set) => ({
  micMuted: false,
  deafened: false,
  sharingScreen: false,
  set: (patch) => set(patch),
}))
