import { useEffect, useRef } from 'react'
import type { PetMood } from '@/entities/shop'
import type { usePetPlacement } from './usePetPlacement'

export function usePetRoaming(place: ReturnType<typeof usePetPlacement>, enabled: boolean, mood: PetMood) {
  const latestMood = useRef(mood)
  latestMood.current = mood
  const { jump, dragging, travelling } = place
  useEffect(() => {
    if (!enabled) return
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let clickTimer: ReturnType<typeof setTimeout> | undefined
    let lastActivity = performance.now()
    let lastJump = -Infinity
    const resting = () => {
      const pet = document.querySelector('[data-pet-companion]')
      const focused = document.activeElement
      const editing =
        focused instanceof HTMLElement &&
        (focused.matches('input,textarea,select') || focused.isContentEditable)
      const hovered = matchMedia('(hover: hover)').matches && pet?.matches(':hover')
      return (
        !document.hidden &&
        !document.documentElement.hasAttribute('data-overlay') &&
        document.documentElement.dataset.keyboardOpen !== 'true' &&
        !document.querySelector('dialog[open],[role="menu"],[role="listbox"],.noterec') &&
        !editing &&
        !hovered &&
        !pet?.contains(focused) &&
        !dragging.current &&
        !travelling.current &&
        latestMood.current === 'idle'
      )
    }
    const attempt = (source?: { x: number; y: number }, idle = false) => {
      const now = performance.now()
      if (!resting() || now - lastJump < 2800) return
      if (jump(source, idle)) lastJump = now
    }
    const idle = () => {
      if (performance.now() - lastActivity >= 6000) attempt(undefined, true)
      idleTimer = setTimeout(idle, 18_000 + Math.random() * 14_000)
    }
    const activity = () => {
      lastActivity = performance.now()
    }
    const click = (event: MouseEvent) => {
      activity()
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      const target =
        event.target instanceof Element ? event.target.closest<HTMLElement>('button,[role="button"],a') : null
      if (
        !target ||
        target.closest('[data-pet-companion],.pet-playground') ||
        target.matches(':disabled,[aria-disabled="true"]')
      )
        return
      clearTimeout(clickTimer)
      clickTimer = setTimeout(() => {
        const rect = target.isConnected ? target.getBoundingClientRect() : null
        attempt(rect ? { x: rect.left + rect.width / 2, y: rect.top } : undefined)
      }, 120)
    }
    document.addEventListener('click', click)
    document.addEventListener('pointerdown', activity, { passive: true })
    document.addEventListener('keydown', activity)
    document.addEventListener('scroll', activity, { capture: true, passive: true })
    idleTimer = setTimeout(idle, 8000 + Math.random() * 4000)
    return () => {
      clearTimeout(idleTimer)
      clearTimeout(clickTimer)
      document.removeEventListener('click', click)
      document.removeEventListener('pointerdown', activity)
      document.removeEventListener('keydown', activity)
      document.removeEventListener('scroll', activity, true)
    }
  }, [enabled, jump, dragging, travelling])
}
