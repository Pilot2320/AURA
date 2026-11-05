import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../lib/motion'
import { Button } from './Button'
import { ImageCropper, type ImageCropperHandle } from './ImageCropper'
import { toast } from './toast'
import './CropDialog.css'

export type CropKind = 'avatar' | 'banner' | 'icon'

interface CropGeometry {
  /** Рамка на экране, px */
  width: number
  height: number
  /** Размер готового файла */
  out: { width: number; height: number }
  shape: 'round' | 'wide'
  title: string
}

/** Аватар — круг 256, значок клана — квадрат 256, баннер — 3:1, 960×320 */
const geometry: Record<CropKind, CropGeometry> = {
  avatar: { width: 260, height: 260, out: { width: 256, height: 256 }, shape: 'round', title: 'Аватар' },
  icon: { width: 260, height: 260, out: { width: 256, height: 256 }, shape: 'wide', title: 'Значок клана' },
  banner: { width: 420, height: 140, out: { width: 960, height: 320 }, shape: 'wide', title: 'Баннер' },
}

/** Окно кадрирования поверх настроек: «Готово» отдаёт обрезанный файл, «Отмена» и Esc — закрыть */
export function CropDialog({
  kind,
  src,
  onDone,
  onClose,
}: {
  kind: CropKind | null
  src: string | null
  onDone: (file: File) => void
  onClose: () => void
}) {
  const cropper = useRef<ImageCropperHandle>(null)
  const [busy, setBusy] = useState(false)
  const open = !!kind && !!src
  // Рамка влезает в экран телефона: расчёт кадра идёт от этих же размеров, поэтому CSS её не сжимает
  const frameFor = (g: (typeof geometry)[CropKind]) => {
    const k = Math.min(1, (window.innerWidth - 76) / g.width)
    return { width: Math.round(g.width * k), height: Math.round(g.height * k) }
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const done = async () => {
    if (!kind || !cropper.current) return
    setBusy(true)
    try {
      onDone(await cropper.current.export(geometry[kind].out, kind))
    } catch {
      toast({
        tone: 'error',
        title: 'Не удалось обрезать картинку',
        description: 'Нужно другое изображение.',
      })
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && kind && src && (
        <div className="crop-dialog" key="crop">
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть"
            className="crop-dialog__backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className="crop-dialog__card"
            role="dialog"
            aria-modal="true"
            aria-label={`Кадр: ${geometry[kind].title}`}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.15 } }}
            transition={spring.soft}
          >
            <h3>{geometry[kind].title}</h3>
            <p>Перетаскивание меняет положение. Колесо и ползунок меняют масштаб.</p>
            <ImageCropper
              ref={cropper}
              src={src}
              shape={geometry[kind].shape}
              width={frameFor(geometry[kind]).width}
              height={frameFor(geometry[kind]).height}
            />
            <div className="crop-dialog__actions">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Отмена
              </Button>
              <Button variant="primary" size="sm" loading={busy} onClick={() => void done()}>
                Готово
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
