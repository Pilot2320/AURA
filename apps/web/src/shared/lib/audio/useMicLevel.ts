import { useCallback, useEffect, useRef, useState } from 'react'

interface MicLevelOptions {
  /** Громкость 0..1 на каждый кадр — без перерисовки React (например, в CSS-переменную) */
  onLevel?: (level: number) => void
  /** Начал или перестал говорить (с гистерезисом, чтобы не мигало на паузах между словами) */
  onSpeaking?: (speaking: boolean) => void
  /** Микрофон и обработка звука из настроек «Звук и голос» */
  constraints?: MediaTrackConstraints
}

/** Порог «говорит» и «замолчал»: разные, чтобы индикатор не дрожал на границе */
const ON = 0.08
const OFF = 0.04
/** Сколько тишины нужно, чтобы считать, что человек замолчал, мс */
const HOLD_MS = 350

/**
 * Громкость микрофона в реальном времени (Web Audio). Микрофон включается только по start() —
 * браузер спросит разрешение. С LiveKit уровень будет приходить из SDK, интерфейс тот же.
 */
export function useMicLevel({ onLevel, onSpeaking, constraints }: MicLevelOptions = {}) {
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string>()
  const stopRef = useRef<() => void>(() => {})
  // Обработчики держим в ref: цикл анимации живёт дольше одного рендера и должен видеть свежие
  const handlers = useRef({ onLevel, onSpeaking, constraints })
  useEffect(() => {
    handlers.current = { onLevel, onSpeaking, constraints }
  })

  const stop = useCallback(() => {
    stopRef.current()
    stopRef.current = () => {}
    setActive(false)
    handlers.current.onLevel?.(0)
    handlers.current.onSpeaking?.(false)
  }, [])

  const start = useCallback(async () => {
    setError(undefined)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, ...handlers.current.constraints },
      })
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)

      let level = 0
      let speaking = false
      let quietSince = 0
      let frame = 0

      const tick = (now: number) => {
        analyser.getFloatTimeDomainData(samples)
        let sum = 0
        for (const v of samples) sum += v * v
        // RMS, растянутый в удобный диапазон, со сглаживанием: вверх быстро, вниз плавно
        const raw = Math.min(1, Math.sqrt(sum / samples.length) * 6)
        level = raw > level ? raw : level * 0.85 + raw * 0.15
        handlers.current.onLevel?.(level)

        if (!speaking && level > ON) {
          speaking = true
          handlers.current.onSpeaking?.(true)
        } else if (speaking && level < OFF) {
          quietSince ||= now
          if (now - quietSince > HOLD_MS) {
            speaking = false
            quietSince = 0
            handlers.current.onSpeaking?.(false)
          }
        } else {
          quietSince = 0
        }
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)

      stopRef.current = () => {
        cancelAnimationFrame(frame)
        for (const track of stream.getTracks()) track.stop()
        void ctx.close()
      }
      setActive(true)
    } catch {
      setError('Нет доступа к микрофону. Разрешите его в настройках браузера.')
    }
  }, [])

  // Уходим со страницы — микрофон выключаем
  useEffect(() => () => stopRef.current(), [])

  return { active, error, start, stop }
}
