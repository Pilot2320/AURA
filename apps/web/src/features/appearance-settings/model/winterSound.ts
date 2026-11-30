import { playSound } from '@/shared/lib/audio'
import { useAppearance } from './appearanceStore'

let cue: AbortController | null = null

export function stopWinterCue() {
  cue?.abort()
  cue = null
}

export function playWinterCue() {
  if (document.hidden || !useAppearance.getState().winterSounds) return
  stopWinterCue()
  cue = new AbortController()
  const { signal } = cue
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stopWinterCue()
    },
    { signal },
  )
  const stopCurrent = () => {
    if (cue?.signal === signal) stopWinterCue()
  }
  void playSound('winter', { volume: 0.11, signal }).then((played) => {
    if (!played) stopCurrent()
  }, stopCurrent)
}

export function setWinterSounds(enabled: boolean) {
  useAppearance.getState().set({ winterSounds: enabled })
  if (enabled) playWinterCue()
  else stopWinterCue()
}
