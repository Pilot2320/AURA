import { type KeyboardEvent, type PointerEvent, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { type CropState, clampOffset, exportCrop, type Size, scaleFor } from '../lib/image/crop'
import './ImageCropper.css'

export interface ImageCropperHandle {
  /** Вырезать видимый кадр в файл заданного размера */
  export: (out: Size, name: string) => Promise<File>
}

const MAX_ZOOM = 4
const KEY_STEP = 12

/**
 * Кадрирование: картинку тащат пальцем или мышью, приближают колесом или ползунком; стрелки двигают кадр,
 * +/- приближают. Рамка круглая (аватар) или широкая (баннер). Результат забирают через ref.export().
 */
export function ImageCropper({
  src,
  shape,
  width,
  height,
  ref,
}: {
  src: string
  shape: 'round' | 'wide'
  /** Рамка на экране, px */
  width: number
  height: number
  ref?: Ref<ImageCropperHandle>
}) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [natural, setNatural] = useState<Size>()
  const [state, setState] = useState<CropState>({ zoom: 1, x: 0, y: 0 })
  const drag = useRef<{ id: number; x: number; y: number }>(undefined)
  const frame = { width, height }

  const update = (next: CropState) => natural && setState(clampOffset(natural, frame, next))

  useImperativeHandle(ref, () => ({
    export: (out, name) => {
      const img = imgRef.current
      if (!img || !natural) return Promise.reject(new Error('картинка ещё не загрузилась'))
      return exportCrop(img, frame, state, out, name)
    },
  }))

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX - state.x, y: e.clientY - state.y }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    update({ ...state, x: e.clientX - d.x, y: e.clientY - d.y })
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    }
    const move = moves[e.key]
    if (move) {
      e.preventDefault()
      update({ ...state, x: state.x + move[0], y: state.y + move[1] })
    } else if (e.key === '+' || e.key === '=') {
      update({ ...state, zoom: Math.min(MAX_ZOOM, state.zoom + 0.1) })
    } else if (e.key === '-') {
      update({ ...state, zoom: Math.max(1, state.zoom - 0.1) })
    }
  }

  const scale = natural ? scaleFor(natural, frame, state.zoom) : 1
  return (
    <div className="cropper">
      <div
        className="cropper__frame"
        data-shape={shape}
        style={{ width, height }}
        role="application"
        aria-label="Обрезка изображения. Перетаскивание и стрелки — положение. Колесо и +/− — масштаб."
        // biome-ignore lint/a11y/noNoninteractiveTabindex: кадр управляется с клавиатуры (стрелки, +/−)
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          drag.current = undefined
        }}
        onWheel={(e) =>
          update({ ...state, zoom: Math.min(MAX_ZOOM, Math.max(1, state.zoom - e.deltaY * 0.0015)) })
        }
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          className="cropper__img"
          onLoad={(e) =>
            setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })
          }
          style={
            natural && {
              width: natural.width,
              height: natural.height,
              transform: `translate(-50%, -50%) translate(${state.x}px, ${state.y}px) scale(${scale})`,
            }
          }
        />
        <span className="cropper__mask" aria-hidden="true" />
      </div>
      <input
        type="range"
        className="cropper__zoom"
        min={1}
        max={MAX_ZOOM}
        step={0.01}
        value={state.zoom}
        aria-label="Приближение"
        onChange={(e) => update({ ...state, zoom: Number(e.target.value) })}
      />
    </div>
  )
}
