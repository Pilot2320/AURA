import { AnimatePresence, m as motion } from 'motion/react'
import { useRef, useState } from 'react'
import { useUserMap } from '@/entities/user'
import { VoiceVideo } from '@/features/voice-session'
import { useVoiceRuntime, type VideoFeed } from '@/shared/api'
import { useFullscreen } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { Button } from '@/shared/ui'
import './CallStage.css'

/** Что важнее показать большим: чужой экран, чужая камера, свой экран, своя камера — своё обычно миниатюрой */
const rank = (f: VideoFeed) => (f.local ? 2 : 0) + (f.source === 'screen' ? 0 : 1)

/**
 * Видео звонка в личке — над перепиской: большим — экран или камера собеседника, остальное — миниатюрами
 * (нажатие меняет местами). Пока ни у кого нет ни камеры, ни экрана — сцены нет, звонок виден в HUD
 */
export function CallStage() {
  const videos = useVoiceRuntime((s) => s.videos)
  const users = useUserMap()
  const [pinned, setPinned] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const full = useFullscreen(ref)
  const sorted = [...videos].sort((a, b) => rank(a) - rank(b))
  const main = sorted.find((f) => f.key === pinned) ?? sorted[0]
  const rest = sorted.filter((f) => f !== main)

  const label = (f: VideoFeed) => {
    if (f.local) return f.source === 'screen' ? 'Свой экран' : 'Своя камера'
    const who = users.get(f.userId)?.nickname ?? 'Собеседник'
    return f.source === 'screen' ? `${who} · экран` : who
  }

  return (
    <AnimatePresence initial={false}>
      {main && (
        <motion.div
          key="call-stage"
          ref={ref}
          className="callstage"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={spring.soft}
        >
          <div className="callstage__main" data-source={main.source}>
            <VoiceVideo key={main.key} feed={main} className="callstage__video" />
            <span className="callstage__label">{label(main)}</span>
            <Button
              size="sm"
              variant="ghost"
              icon={full.active ? 'collapse' : 'expand'}
              aria-label={full.active ? 'Свернуть' : 'На весь экран'}
              className="callstage__full"
              onClick={full.toggle}
            />
          </div>
          {rest.length > 0 && (
            <div className="callstage__thumbs">
              {rest.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className="callstage__thumb"
                  aria-label={`Показать большим: ${label(f)}`}
                  onClick={() => setPinned(f.key)}
                >
                  <VoiceVideo feed={f} />
                  <span className="callstage__label">{label(f)}</span>
                </button>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
