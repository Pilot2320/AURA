import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Box,
  clampPoint,
  distanceSquared,
  findPetPerches,
  findPetPosition,
  PET_CLEARANCE,
  type Point,
} from './placement'

const sizes = {
  full: { width: 176, height: 176 },
  small: { width: 88, height: 88 },
  compact: { width: 48, height: 48 },
}
type PetSize = keyof typeof sizes
export type PetMovement = 'move' | 'drag' | 'jump'
interface Placement {
  point: Point | null
  size: PetSize
  movement: PetMovement
}

function viewportBounds(): Box {
  const view = window.visualViewport
  const style = getComputedStyle(document.documentElement)
  const inset = (edge: string) =>
    Math.max(12, Number.parseFloat(style.getPropertyValue(`--pet-safe-${edge}`)) || 0)
  return {
    x: (view?.offsetLeft ?? 0) + inset('left'),
    y: (view?.offsetTop ?? 0) + inset('top'),
    width: (view?.width ?? innerWidth) - inset('left') - inset('right'),
    height: (view?.height ?? innerHeight) - inset('top') - inset('bottom'),
  }
}
function visibleBoxes(selector: string): (Box & { element: HTMLElement })[] {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).flatMap((element) => {
    if (element.closest('[data-pet-companion]')) return []
    const rect = element.getBoundingClientRect()
    if (
      !rect.width ||
      !rect.height ||
      rect.right <= 0 ||
      rect.bottom <= 0 ||
      rect.left >= innerWidth ||
      rect.top >= innerHeight
    )
      return []
    const style = getComputedStyle(element)
    if (style.visibility === 'hidden' || style.opacity === '0') return []
    return [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height, element }]
  })
}
function geometry() {
  return {
    bounds: viewportBounds(),
    obstacles: visibleBoxes(
      'button,a,input,textarea,select,[role="button"],[role="combobox"],[role="menu"],[contenteditable="true"],video,.composer,.mtabs,h1,h2,h3,h4,p,li,dt,dd,td,th,label,legend,.person,.tile__head,.steam-card__stats,.shop-section-head,[data-pet-avoid]',
    ),
  }
}

export function usePetPlacement(enabled: boolean) {
  const initial: Placement = { point: null, size: 'full', movement: 'move' }
  const [position, setPosition] = useState(initial)
  const current = useRef(initial)
  const preferred = useRef<Point | null>(null)
  const anchor = useRef<{ element: HTMLElement; offsetX: number } | null>(null)
  const dragging = useRef(false)
  const travelling = useRef(false)
  const bounds = useRef<Box | null>(null)
  const dragFrame = useRef(0)
  const update = useCallback((point: Point | null, size: PetSize, movement: PetMovement) => {
    const old = current.current
    if (
      movement !== 'jump' &&
      old.size === size &&
      old.movement === movement &&
      old.point?.x === point?.x &&
      old.point?.y === point?.y
    )
      return
    const next = { point: point ? { ...point } : null, size, movement }
    current.current = next
    setPosition(next)
  }, [])

  const settle = useCallback(
    (target?: Point, resetSize = false) => {
      cancelAnimationFrame(dragFrame.current)
      dragFrame.current = 0
      const layout = geometry()
      bounds.current = layout.bounds
      if (target || !anchor.current?.element.isConnected) anchor.current = null
      const surface = anchor.current?.element.getBoundingClientRect()
      const desired = target ??
        preferred.current ?? {
          x: layout.bounds.x + layout.bounds.width - sizes.full.width,
          y: layout.bounds.y + layout.bounds.height - sizes.full.height - 100,
        }
      // Keep a settled size until the viewport changes, avoiding expansion/collapse oscillation.
      const order: PetSize[] =
        resetSize || current.current.size === 'full'
          ? ['full', 'small', 'compact']
          : current.current.size === 'small'
            ? ['small', 'compact']
            : ['compact']
      for (const size of order) {
        const perched =
          surface && surface.width >= sizes[size].width + 16 && surface.height > 0
            ? {
                x: surface.x + Math.min(anchor.current?.offsetX ?? 0, surface.width - sizes[size].width),
                y: surface.y - sizes[size].height - PET_CLEARANCE,
              }
            : null
        const wanted = perched ?? desired
        const point = findPetPosition(wanted, sizes[size], layout.bounds, layout.obstacles)
        if (point) {
          if (!perched || point.x !== perched.x || point.y !== perched.y) anchor.current = null
          preferred.current = point
          update(point, size, 'move')
          return
        }
      }
      anchor.current = null
      update(null, 'compact', 'move')
    },
    [update],
  )

  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let resetSize = false
    const schedule = (resize = false) => {
      resetSize ||= resize
      clearTimeout(timer)
      timer = setTimeout(() => {
        if ((dragging.current || travelling.current) && !resetSize) return
        settle(undefined, resetSize)
        resetSize = false
      }, 120)
    }
    const resized = () => schedule(true)
    const scrolled = () => schedule()
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (record) => !(record.target instanceof Element && record.target.closest('[data-pet-companion]')),
        )
      )
        schedule()
    })
    observer.observe(document.body, { childList: true, characterData: true, subtree: true })
    document.addEventListener('load', scrolled, true)
    window.addEventListener('resize', resized)
    document.addEventListener('scroll', scrolled, { capture: true, passive: true })
    window.visualViewport?.addEventListener('resize', resized)
    window.visualViewport?.addEventListener('scroll', scrolled)
    settle()
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(dragFrame.current)
      dragFrame.current = 0
      observer.disconnect()
      document.removeEventListener('load', scrolled, true)
      window.removeEventListener('resize', resized)
      document.removeEventListener('scroll', scrolled, true)
      window.visualViewport?.removeEventListener('resize', resized)
      window.visualViewport?.removeEventListener('scroll', scrolled)
    }
  }, [settle, enabled])

  const move = useCallback(
    (target: Point) => {
      anchor.current = null
      preferred.current = clampPoint(target, sizes[current.current.size], viewportBounds())
      if (dragFrame.current) return
      dragFrame.current = requestAnimationFrame(() => {
        dragFrame.current = 0
        if (preferred.current) update(preferred.current, current.current.size, 'drag')
      })
    },
    [update],
  )

  const jump = useCallback(
    (source?: Point, idle = false) => {
      const state = current.current
      if (!state.point || state.size === 'compact' || dragging.current || travelling.current) return false
      const layout = geometry()
      bounds.current = layout.bounds
      const size = sizes[state.size]
      const surfaces = visibleBoxes(
        '.tile,.now,.shop-card,.design-card,.profile__block,.pcard,[data-pet-perch]',
      )
      const perches = findPetPerches(state.point, size, layout.bounds, layout.obstacles, surfaces)
      const origin = source ?? state.point
      perches.sort((a, b) => distanceSquared(a, origin) - distanceSquared(b, origin))
      const perch = perches[idle ? Math.floor(Math.random() * Math.min(3, perches.length)) : 0]
      const direction = Math.random() < 0.5 ? -1 : 1
      const fallback = !perch
        ? findPetPosition(
            {
              x: state.point.x + direction * Math.min(300, layout.bounds.width * 0.35),
              y: state.point.y + (Math.random() - 0.5) * 160,
            },
            size,
            layout.bounds,
            layout.obstacles,
          )
        : null
      const destination = perch ?? fallback ?? state.point
      if (idle && distanceSquared(destination, state.point) < 48 ** 2) return false
      preferred.current = destination
      const surface = perch
        ? surfaces.find(
            (item) =>
              Math.abs(item.y - size.height - PET_CLEARANCE - perch.y) < 1 &&
              perch.x >= item.x &&
              perch.x + size.width <= item.x + item.width,
          )
        : undefined
      anchor.current = surface && perch ? { element: surface.element, offsetX: perch.x - surface.x } : null
      update(destination, state.size, 'jump')
      return true
    },
    [update],
  )

  return {
    ...position,
    size: sizes[position.size],
    compact: position.size === 'compact',
    small: position.size === 'small',
    bounds,
    dragging,
    travelling,
    move,
    settle,
    jump,
  }
}
