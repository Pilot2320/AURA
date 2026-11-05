import { type RefObject, useEffect, useRef } from 'react'

/** Ambient reactions never move the hit area, play sound or write server state. */
export function usePetAttention(
  enabled: boolean,
  animal: RefObject<HTMLButtonElement | null>,
  eyes: RefObject<SVGGElement | null>,
) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!enabled || !node) return
    let frame = 0
    let pointer: { x: number; y: number } | null = null
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let scrollTimer: ReturnType<typeof setTimeout> | undefined
    const offsets = new WeakMap<EventTarget, number>()
    const relax = () => {
      node.style.removeProperty('translate')
      node.removeAttribute('data-looking')
      eyes.current?.removeAttribute('transform')
    }
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      pointer = { x: event.clientX, y: event.clientY }
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const box = animal.current?.getBoundingClientRect()
        if (!box || !pointer || animal.current?.dataset.mood !== 'idle') return
        const x = Math.max(-1, Math.min(1, (pointer.x - box.x - box.width / 2) / 180)).toFixed(2)
        const y = Math.max(-1, Math.min(1, (pointer.y - box.y - box.height / 2) / 180)).toFixed(2)
        const transform = `translate(${x} ${y})`
        if (eyes.current?.getAttribute('transform') !== transform)
          eyes.current?.setAttribute('transform', transform)
        node.style.translate = `${x}px calc(var(--pet-ground-gap, 0px) + ${y}px)`
        node.dataset.looking = 'true'
        clearTimeout(idleTimer)
        idleTimer = setTimeout(relax, 1400)
      })
    }
    const reactToScroll = (delta: number) => {
      if (!delta || animal.current?.dataset.mood !== 'idle') return
      node.dataset.scrollDirection = delta > 0 ? 'down' : 'up'
      clearTimeout(scrollTimer)
      scrollTimer = setTimeout(() => node.removeAttribute('data-scroll-direction'), 560)
    }
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) reactToScroll(event.deltaY)
    }
    const scroll = (event: Event) => {
      const target = event.target
      if (!target) return
      const offset = target instanceof Element ? target.scrollTop : window.scrollY
      const previous = offsets.get(target) ?? 0
      offsets.set(target, offset)
      reactToScroll(offset - previous)
    }
    window.addEventListener('pointermove', follow, { passive: true })
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('scroll', scroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(idleTimer)
      clearTimeout(scrollTimer)
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('scroll', scroll, true)
      node.removeAttribute('data-scroll-direction')
      relax()
    }
  }, [enabled, animal, eyes])
  return ref
}
