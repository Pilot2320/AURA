import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useConnectionStatus } from '@/shared/api'
import { spring } from '@/shared/lib/motion'
import './ConnectionStatus.css'

/** Короткие обрывы (Phoenix переподключается за долю секунды) не показываем, чтобы плашка не мигала */
const SHOW_AFTER_MS = 1500
/** Сколько держать «Снова в сети» после восстановления */
const BACK_MS = 1800

type Banner = 'reconnecting' | 'offline' | 'back' | null

/**
 * Стеклянная плашка сверху по центру: «Переподключение…», «Нет сети», после восстановления — «Снова в сети».
 * Пропущенные за это время сообщения догружает RealtimeSync (connection.onReconnect).
 */
export function ConnectionStatus() {
  const status = useConnectionStatus()
  const [banner, setBanner] = useState<Banner>(null)
  const down = status === 'reconnecting' || status === 'offline'

  useEffect(() => {
    if (down) {
      const t = setTimeout(() => setBanner(status), SHOW_AFTER_MS)
      return () => clearTimeout(t)
    }
    // Связь вернулась: если плашку успели показать — коротко сообщаем, что всё в порядке
    const wasShown = (cur: Banner) => cur === 'reconnecting' || cur === 'offline'
    setBanner((cur) => (wasShown(cur) ? (status === 'online' ? 'back' : null) : cur))
  }, [down, status])

  useEffect(() => {
    if (banner !== 'back') return
    const t = setTimeout(() => setBanner(null), BACK_MS)
    return () => clearTimeout(t)
  }, [banner])

  const text =
    banner === 'offline'
      ? 'Нет сети — сообщения придут, когда она появится'
      : banner === 'back'
        ? 'Снова в сети'
        : 'Переподключение…'

  return (
    <div className="conn" role="status" aria-live="polite">
      <AnimatePresence>
        {banner && (
          <motion.div
            className="conn__pill"
            data-tone={banner}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }}
            transition={spring.soft}
          >
            <span className="conn__mark" aria-hidden="true" />
            {text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
