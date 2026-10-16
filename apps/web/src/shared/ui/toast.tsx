import { AnimatePresence, m as motion } from 'motion/react'
import { create } from 'zustand'
import { spring } from '@/shared/lib/motion'
import { Icon } from './Icon'

export type ToastTone = 'info' | 'success' | 'error'

interface ToastItem {
  id: number
  tone: ToastTone
  title: string
  description?: string
}

interface ToastState {
  toasts: ToastItem[]
  dismiss: (id: number) => void
}

const useToasts = create<ToastState>()((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

let seq = 0

/** Показать уведомление. Вызывается откуда угодно, без хуков: toast({ tone: 'error', title: '…' }) */
export function toast(item: Omit<ToastItem, 'id'>, durationMs = 4500) {
  const id = ++seq
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-3), { ...item, id }] }))
  setTimeout(() => useToasts.getState().dismiss(id), durationMs)
}

/** Стопка уведомлений справа сверху. Монтируется один раз в app. */
export function Toaster() {
  const { toasts, dismiss } = useToasts()
  return (
    <div className="toaster" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            className={`toast toast--${t.tone}`}
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, transition: { duration: 0.15 } }}
            transition={spring.snappy}
          >
            <i className="toast__mark" aria-hidden="true" />
            <div className="toast__text">
              <b>{t.title}</b>
              {t.description && <span>{t.description}</span>}
            </div>
            <button type="button" className="toast__close" aria-label="Закрыть" onClick={() => dismiss(t.id)}>
              <Icon name="close" size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
