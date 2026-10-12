import { useEffect, useRef, useState } from 'react'
import { type MicOptions, useVoiceRuntime, voiceEngine } from '@/shared/api'
import { useVoiceControls } from './voiceControlsStore'

/** Набирают текст — клавиша рации не срабатывает (иначе буква в чате включала бы микрофон) */
const typingIn = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest('input, textarea, select, [contenteditable="true"]')

/**
 * Рация (push-to-talk): в голосе микрофон включён, только пока зажата клавиша. Клавиша — по физической
 * позиции (KeyboardEvent.code), так что раскладка не важна. Ушли из окна с зажатой клавишей — микрофон гаснет.
 * Выключили микрофон кнопкой — рация молчит. Возвращает «говорю сейчас» для подсказки в HUD.
 */
export function usePushToTalk({ enabled, code, mic }: { enabled: boolean; code: string; mic: MicOptions }) {
  const connected = useVoiceRuntime((s) => s.status === 'connected' || s.status === 'reconnecting')
  const [talking, setTalking] = useState(false)
  const micRef = useRef(mic)
  micRef.current = mic

  useEffect(() => {
    if (!enabled || !connected) return
    let down = false
    const apply = (on: boolean) => {
      down = on
      setTalking(on)
      if (useVoiceControls.getState().micMuted) return
      void voiceEngine.setMic(on, micRef.current).catch(() => undefined)
    }
    apply(false)
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== code || e.repeat || down || typingIn(e.target)) return
      e.preventDefault()
      apply(true)
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === code && down) apply(false)
    }
    const onBlur = () => down && apply(false)
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      setTalking(false)
      // Рацию выключили — микрофон снова по голосу (если его не выключили кнопкой)
      if (!useVoiceControls.getState().micMuted)
        void voiceEngine.setMic(true, micRef.current).catch(() => undefined)
    }
  }, [enabled, connected, code])

  return talking
}
