import { useEffect } from 'react'

/** Сколько окон поверх интерфейса открыто сейчас (настройки, шторка) — они могут открываться одно из другого */
let open = 0

/**
 * Отмечает, что поверх интерфейса открыто окно: на <html> ставится data-overlay, и фон замирает.
 * Под затемнением фигур почти не видно, а их движение заставляло все стеклянные панели пересчитывать
 * размытие каждый кадр — окна открывались рывками (замер: кадры до 180 мс, с паузой фона — до 50 мс).
 */
export function useOverlay(active = true) {
  useEffect(() => {
    if (!active) return
    open += 1
    document.documentElement.dataset.overlay = ''
    return () => {
      open -= 1
      if (open === 0) delete document.documentElement.dataset.overlay
    }
  }, [active])
}
