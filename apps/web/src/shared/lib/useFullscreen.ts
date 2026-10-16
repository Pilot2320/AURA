import { type RefObject, useEffect, useState } from 'react'

/** iPhone: Safari не разворачивает блоки, только само видео — своим плеером со своей кнопкой «свернуть» */
type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

/**
 * Полный экран для блока (сцена звонка, эфир): toggle разворачивает и сворачивает обратно, active —
 * развёрнут ли именно этот блок (Esc и системная кнопка тоже сворачивают — состояние следует за браузером).
 */
export function useFullscreen<T extends HTMLElement>(ref: RefObject<T | null>) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const sync = () => setActive(!!ref.current && document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [ref])

  const toggle = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
      return
    }
    const el = ref.current
    if (!el) return
    if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => undefined)
      return
    }
    const video = el.querySelector<IosVideo>('video')
    video?.webkitEnterFullscreen?.()
  }

  return { active, toggle }
}
