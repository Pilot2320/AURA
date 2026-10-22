import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../lib/motion'
import { useOverlay } from '../lib/overlay'
import { Icon } from './Icon'
import './MediaViewer.css'

export interface MediaItem {
  id: string
  url: string
  name: string
}

/** layoutId миниатюры и большой картинки одинаковый — картинка «вырастает» из сообщения */
export const mediaLayoutId = (id: string) => `media-${id}`

/** Свайп дальше этого (px) или быстрее этого (px/с) — листаем */
const SWIPE_PX = 80
const SWIPE_SPEED = 500

/**
 * Просмотр картинок на весь экран: разворачивается из миниатюры в сообщении, стрелки и свайп листают
 * картинки канала, Esc и клик мимо закрывают, «Скачать» сохраняет оригинал.
 */
export function MediaViewer({
  items,
  openId,
  onOpen,
  onClose,
}: {
  items: MediaItem[]
  /** Какая картинка открыта; undefined — просмотр закрыт */
  openId: string | undefined
  onOpen: (id: string) => void
  onClose: () => void
}) {
  const index = openId ? items.findIndex((i) => i.id === openId) : -1
  const item = index >= 0 ? items[index] : undefined
  useOverlay(!!item)

  const go = (step: number) => {
    const next = items[index + step]
    if (next) onOpen(next.id)
  }

  useEffect(() => {
    if (!item) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return createPortal(
    <AnimatePresence>
      {item && (
        <div className="viewer" role="dialog" aria-modal="true" aria-label={item.name}>
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть"
            className="viewer__backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.img
            key={item.id}
            layoutId={mediaLayoutId(item.id)}
            src={item.url}
            alt={item.name}
            className="viewer__img"
            draggable={false}
            transition={spring.soft}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.5}
            onDragEnd={(_, info) => {
              if (info.offset.x < -SWIPE_PX || info.velocity.x < -SWIPE_SPEED) go(1)
              else if (info.offset.x > SWIPE_PX || info.velocity.x > SWIPE_SPEED) go(-1)
            }}
          />
          <motion.div
            className="viewer__bar"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <span className="viewer__name">{item.name}</span>
            {items.length > 1 && (
              <span className="viewer__count">
                {index + 1} / {items.length}
              </span>
            )}
            <a
              className="viewer__btn"
              href={item.url}
              download={item.name}
              aria-label="Скачать"
              title="Скачать"
            >
              <Icon name="download" size={18} />
            </a>
            <button
              type="button"
              className="viewer__btn"
              aria-label="Закрыть"
              title="Закрыть (Esc)"
              onClick={onClose}
            >
              <Icon name="close" size={18} />
            </button>
          </motion.div>
          {index > 0 && (
            <button
              type="button"
              className="viewer__nav viewer__nav--prev"
              aria-label="Предыдущая"
              onClick={() => go(-1)}
            >
              <Icon name="chevronDown" size={22} />
            </button>
          )}
          {index < items.length - 1 && (
            <button
              type="button"
              className="viewer__nav viewer__nav--next"
              aria-label="Следующая"
              onClick={() => go(1)}
            >
              <Icon name="chevronDown" size={22} />
            </button>
          )}
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
