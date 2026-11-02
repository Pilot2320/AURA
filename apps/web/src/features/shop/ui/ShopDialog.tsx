import { type ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useOverlay } from '@/shared/lib/overlay'
import { Button } from '@/shared/ui'
import './shop.css'

export function ShopDialog({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useOverlay()
  const heading = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className="shop-dialog"
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation()
      }}
    >
      <header className="shop-dialog__head">
        <h2 id={heading}>{title}</h2>
        <Button variant="ghost" icon="close" aria-label="Закрыть" onClick={onClose} />
      </header>
      <div className="shop-dialog__body">{children}</div>
    </dialog>,
    document.body,
  )
}
