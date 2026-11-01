import { useCallback, useEffect, useRef, useState } from 'react'
import { clampPoint, findPetPosition, type Point } from './placement'

const FULL = { width: 176, height: 176 }
const SMALL = { width: 88, height: 88 }
const FOLDED = { width: 48, height: 48 }

function viewportBounds() {
  const view = window.visualViewport
  const style = getComputedStyle(document.documentElement)
  const inset = (edge: string) =>
    Math.max(12, Number.parseFloat(style.getPropertyValue(`--pet-safe-${edge}`)) || 0)
  const left = inset('left'),
    top = inset('top'),
    right = inset('right'),
    bottom = inset('bottom')
  return {
    x: (view?.offsetLeft ?? 0) + left,
    y: (view?.offsetTop ?? 0) + top,
    width: (view?.width ?? innerWidth) - left - right,
    height: (view?.height ?? innerHeight) - top - bottom,
  }
}
function geometry() {
  const bounds = viewportBounds()
  const obstacles = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button,a,input,textarea,select,[role="button"],[role="combobox"],[role="menu"],[contenteditable="true"],video,.composer,.mtabs,[data-pet-avoid]',
    ),
  )
    .filter((el) => !el.closest('[data-pet-companion]'))
    .flatMap((el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return rect.width &&
        rect.height &&
        rect.right > 0 &&
        rect.bottom > 0 &&
        rect.left < innerWidth &&
        rect.top < innerHeight &&
        style.display !== 'none'
        ? [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }]
        : []
    })
  return { bounds, obstacles }
}
export function usePetPlacement(enabled: boolean) {
  const [small, setSmall] = useState(false)
  const preferred = useRef<Point | null>(null)
  const dragging = useRef(false)
  const [point, setPoint] = useState<Point | null>(null)
  const [compact, setCompact] = useState(false)
  const size = compact ? FOLDED : small ? SMALL : FULL
  const settle = useCallback((target?: Point) => {
    const { bounds, obstacles } = geometry()
    const desired = target ??
      preferred.current ?? {
        x: bounds.x + bounds.width - FULL.width,
        y: bounds.y + bounds.height - FULL.height - 100,
      }
    const full = findPetPosition(desired, FULL, bounds, obstacles)
    const medium = !full ? findPetPosition(desired, SMALL, bounds, obstacles) : null
    const next = full ?? medium ?? findPetPosition(desired, FOLDED, bounds, obstacles)
    setSmall(!!medium)
    setCompact(!full && !medium)
    preferred.current = next
    setPoint((old) => (old?.x === next?.x && old?.y === next?.y ? old : next))
  }, [])
  useEffect(() => {
    if (!enabled) return
    let frame = 0
    const schedule = () => {
      if (!frame && !dragging.current)
        frame = requestAnimationFrame(() => {
          frame = 0
          settle()
        })
    }
    const observer = new MutationObserver((records) => {
      if (records.some((r) => !(r.target instanceof Element && r.target.closest('[data-pet-companion]'))))
        schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.visualViewport?.addEventListener('resize', schedule)
    settle()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      document.removeEventListener('scroll', schedule, true)
      window.visualViewport?.removeEventListener('resize', schedule)
    }
  }, [settle, enabled])
  const move = (target: Point) => {
    const next = clampPoint(target, size, viewportBounds())
    preferred.current = next
    setPoint(next)
  }
  return { point, compact, small, move, settle, dragging }
}
