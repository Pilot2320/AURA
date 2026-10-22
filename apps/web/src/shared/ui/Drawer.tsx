import { AnimatePresence, LayoutGroup, m as motion, type PanInfo } from 'motion/react'
import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { useOverlay } from '@/shared/lib/overlay'

interface DrawerProps {
  side: 'left' | 'right'
  open: boolean
  onClose: () => void
  /** Подпись для скринридера: «Серверы и каналы», «Клан» */
  label: string
  children: ReactNode
  className?: string
}

/** Сколько смахнуть к краю или с какой скоростью, чтобы шторка закрылась */
const CLOSE_OFFSET = 80
const CLOSE_VELOCITY = 400

/**
 * Шторка мобильной раскладки: выезжает с края поверх интерфейса, позади — затемнение.
 * Закрывается тапом по затемнению, Esc и смахиванием обратно к краю.
 */
export function Drawer({ side, open, onClose, label, children, className }: DrawerProps) {
  useOverlay(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const hidden = side === 'left' ? '-105%' : '105%'
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const toward = side === 'left' ? -1 : 1
    if (info.offset.x * toward > CLOSE_OFFSET || info.velocity.x * toward > CLOSE_VELOCITY) onClose()
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="drawer" data-side={side}>
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть"
            className="drawer__backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className={cn('drawer__panel', className)}
            initial={{ x: hidden }}
            animate={{ x: 0 }}
            exit={{ x: hidden }}
            transition={spring.soft}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={side === 'left' ? { left: 0.7, right: 0 } : { left: 0, right: 0.7 }}
            onDragEnd={onDragEnd}
          >
            {/* Свои layoutId: колонка серверов и лички смонтированы и в раскладке, и здесь — подсветки не путаются */}
            <LayoutGroup id={`drawer-${side}`}>{children}</LayoutGroup>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
