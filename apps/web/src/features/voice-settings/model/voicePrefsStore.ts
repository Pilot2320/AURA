import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Как включается микрофон в лобби: по голосу или пока зажата клавиша */
export type VoiceMode = 'voice' | 'ptt'

export interface VoicePrefs {
  /** deviceId микрофона; '' — системный по умолчанию */
  inputId: string
  /** deviceId динамиков или наушников; '' — системные */
  outputId: string
  /** deviceId камеры для звонков, голоса клана и эфира; '' — системная */
  cameraId: string
  noiseSuppression: boolean
  echoCancellation: boolean
  autoGain: boolean
  mode: VoiceMode
  /** Клавиша рации — KeyboardEvent.code (физическая клавиша, раскладка не важна) */
  pttKey: string
}

interface VoicePrefsState extends VoicePrefs {
  set: (patch: Partial<VoicePrefs>) => void
}

/** Звук и голос: устройства и обработка. Браузер помнит их сам по себе, поэтому храним локально. */
export const useVoicePrefs = create<VoicePrefsState>()(
  persist(
    (set) => ({
      inputId: '',
      outputId: '',
      cameraId: '',
      noiseSuppression: true,
      echoCancellation: true,
      autoGain: true,
      mode: 'voice',
      pttKey: 'Backquote',
      set: (patch) => set(patch),
    }),
    { name: 'aura-voice' },
  ),
)

/** Ограничения getUserMedia из настроек: выбранный микрофон и обработка звука */
export function micConstraints(
  p: Pick<VoicePrefs, 'inputId' | 'noiseSuppression' | 'echoCancellation' | 'autoGain'>,
) {
  return {
    ...(p.inputId ? { deviceId: { exact: p.inputId } } : {}),
    noiseSuppression: p.noiseSuppression,
    echoCancellation: p.echoCancellation,
    autoGainControl: p.autoGain,
  } satisfies MediaTrackConstraints
}

/** Микрофон из настроек для useMicLevel — одна ссылка, пока настройки не менялись */
export function useMicConstraints() {
  const inputId = useVoicePrefs((s) => s.inputId)
  const noiseSuppression = useVoicePrefs((s) => s.noiseSuppression)
  const echoCancellation = useVoicePrefs((s) => s.echoCancellation)
  const autoGain = useVoicePrefs((s) => s.autoGain)
  return micConstraints({ inputId, noiseSuppression, echoCancellation, autoGain })
}

/** Название клавиши для людей: «KeyV» → «V», «Backquote» → «Ё», «Space» → «Пробел» */
export function keyLabel(code: string): string {
  const named: Record<string, string> = {
    Backquote: 'Ё',
    Space: 'Пробел',
    CapsLock: 'Caps Lock',
    ShiftLeft: 'Левый Shift',
    ShiftRight: 'Правый Shift',
    ControlLeft: 'Левый Ctrl',
    ControlRight: 'Правый Ctrl',
    AltLeft: 'Левый Alt',
    AltRight: 'Правый Alt',
    Tab: 'Tab',
  }
  if (named[code]) return named[code]
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  return code
}
