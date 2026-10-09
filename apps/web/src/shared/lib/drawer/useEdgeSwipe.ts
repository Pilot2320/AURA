import { type TouchEvent, useRef } from 'react'

/** Ширина зоны у края экрана, откуда свайп открывает шторку */
const EDGE_PX = 28
/** Сколько протянуть пальцем по горизонтали, чтобы шторка открылась */
const PULL_PX = 56
/** Шторки есть только на узких экранах — те же границы, что в CSS раскладок */
const LEFT_MAX = '(max-width: 820px)'
const RIGHT_MAX = '(max-width: 1240px)'
const fits = (query: string) => window.matchMedia(query).matches

interface Handlers {
  left?: () => void
  right?: () => void
}

/**
 * Свайп от края экрана: от левого — вправо, от правого — влево. Срабатывает, только если жест
 * горизонтальный (по вертикали палец ушёл меньше, чем по горизонтали), чтобы не мешать прокрутке.
 */
export function useEdgeSwipe({ left, right }: Handlers) {
  const start = useRef<{ x: number; y: number; side: 'left' | 'right' } | null>(null)

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    if (!t) return
    if (left && t.clientX <= EDGE_PX && fits(LEFT_MAX))
      start.current = { x: t.clientX, y: t.clientY, side: 'left' }
    else if (right && t.clientX >= window.innerWidth - EDGE_PX && fits(RIGHT_MAX))
      start.current = { x: t.clientX, y: t.clientY, side: 'right' }
    else start.current = null
  }

  const onTouchMove = (e: TouchEvent) => {
    const s = start.current
    const t = e.touches[0]
    if (!s || !t) return
    const dx = t.clientX - s.x
    const dy = Math.abs(t.clientY - s.y)
    if (dy > Math.abs(dx)) {
      start.current = null
      return
    }
    if (s.side === 'left' && dx > PULL_PX) {
      start.current = null
      left?.()
    } else if (s.side === 'right' && -dx > PULL_PX) {
      start.current = null
      right?.()
    }
  }

  const onTouchEnd = () => {
    start.current = null
  }

  return { onTouchStart, onTouchMove, onTouchEnd }
}
