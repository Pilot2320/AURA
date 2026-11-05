import type { VoiceSession } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { voiceKeys } from '@/entities/voice'
import { useVoiceRuntime } from '@/shared/api'
import { playSound } from '@/shared/lib/audio'
import { toast } from '@/shared/ui'
import { leaveVoice } from './voiceCall'

/** Без активности столько — выходим из голосового канала или завершаем звонок */
export const AFK_MS = 5 * 60_000
/** За столько до выхода — предупреждение с отсчётом */
export const AFK_WARN_MS = 10_000

// Любое из этого в окне AURA — вы здесь. pointermove только переписывает число: на частоту кадров не влияет
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'focus'] as const

/**
 * Выход из голоса по бездействию: 5 минут вы не говорите, не трогаете AURA и не показываете камеру или экран.
 * За 10 секунд — предупреждение (карточка, а при свёрнутой вкладке — системное уведомление).
 * Возвращает, сколько секунд осталось (null — предупреждать рано), и stay — «Я здесь»
 */
export function useAfkLeave(meId: string | undefined) {
  const qc = useQueryClient()
  const connected = useVoiceRuntime((s) => s.status === 'connected')
  const [left, setLeft] = useState<number | null>(null)
  // «Я здесь» сбрасывает таймер того же эффекта
  const touchRef = useRef(() => {})

  useEffect(() => {
    if (!connected || !meId) return
    let last = Date.now()
    let warned = false
    const touch = () => {
      last = Date.now()
    }
    // Говорю сам или показываю камеру/экран — тоже активность
    const busy = () => {
      const rt = useVoiceRuntime.getState()
      return rt.speakingIds.includes(meId) || rt.videos.some((v) => v.local)
    }
    for (const type of ACTIVITY) window.addEventListener(type, touch, { passive: true, capture: true })
    touchRef.current = touch

    const tick = setInterval(() => {
      if (busy()) touch()
      const idle = Date.now() - last
      if (idle >= AFK_MS) {
        clearInterval(tick)
        setLeft(null)
        const dm = !qc.getQueryData<VoiceSession | null>(voiceKeys.current)?.guildId
        void leaveVoice(qc)
        toast(
          {
            tone: 'info',
            title: dm ? 'Звонок завершён' : 'Соединение с голосовым каналом завершено',
            description: '5 минут без активности',
          },
          8000,
        )
        return
      }
      const warn = idle >= AFK_MS - AFK_WARN_MS
      setLeft(warn ? Math.ceil((AFK_MS - idle) / 1000) : null)
      if (warn && !warned) {
        void playSound('mention')
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
          const n = new Notification('Проверка активности', {
            body: 'Через 10 секунд AURA выйдет из голосового — 5 минут без активности',
            tag: 'aura-afk',
          })
          n.onclick = () => {
            window.focus()
            n.close()
          }
        }
      }
      warned = warn
    }, 1000)

    return () => {
      clearInterval(tick)
      for (const type of ACTIVITY) window.removeEventListener(type, touch, { capture: true })
      setLeft(null)
    }
  }, [connected, meId, qc])

  return { left, stay: () => touchRef.current() }
}
