import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ScreenShareOptions } from '@/shared/api'

type Toggles = 'micMuted' | 'deafened' | 'sharingScreen' | 'cameraOn'

interface VoiceControlsState {
  micMuted: boolean
  deafened: boolean
  sharingScreen: boolean
  cameraOn: boolean
  set: (patch: Partial<Pick<VoiceControlsState, Toggles>>) => void
}

/**
 * Кнопки голоса: микрофон, звук, камера, экран. Микрофон и звук помнятся между входами (как в Discord: зашли
 * с выключенным микрофоном — так и остаётся), камера и экран выключаются при выходе. Меняет их voiceCall —
 * вместе с LiveKit и сервисом media.
 */
export const useVoiceControls = create<VoiceControlsState>((set) => ({
  micMuted: false,
  deafened: false,
  sharingScreen: false,
  cameraOn: false,
  set: (patch) => set(patch),
}))

interface ScreenPrefsState extends ScreenShareOptions {
  set: (patch: Partial<ScreenShareOptions>) => void
}

/** Как показывать экран — запоминаем последний выбор: в следующий раз меню откроется с ним */
export const useScreenPrefs = create<ScreenPrefsState>()(
  persist(
    (set) => ({
      surface: 'monitor',
      quality: 'motion',
      audio: true,
      set: (patch) => set(patch),
    }),
    { name: 'aura-screen-share', partialize: ({ surface, quality, audio }) => ({ surface, quality, audio }) },
  ),
)
