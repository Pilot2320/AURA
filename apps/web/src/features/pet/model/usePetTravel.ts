import { useLayoutEffect, useRef, useState } from 'react'
import { distanceSquared, type Point } from './placement'
import { petTravel } from './travel'
import type { usePetPlacement } from './usePetPlacement'

export function usePetTravel(place: ReturnType<typeof usePetPlacement>, enabled: boolean, animate: boolean) {
  const ref = useRef<HTMLElement>(null)
  const animation = useRef<Animation | null>(null)
  const previous = useRef<Point | null>(null)
  const [moving, setMoving] = useState(false)
  const { point, movement, bounds, dragging, travelling, settle } = place
  useLayoutEffect(() => {
    const node = ref.current
    const last = previous.current
    // An interrupted animation reports its actual painted position, not its old destination.
    const rect = animation.current && node ? node.getBoundingClientRect() : null
    const from = rect ? { x: rect.left, y: rect.top } : last
    animation.current?.cancel()
    animation.current = null
    travelling.current = false
    setMoving(false)
    previous.current = enabled ? point : null
    if (enabled && !animate && point) {
      settle()
      return
    }
    if (
      !enabled ||
      !animate ||
      !node ||
      !point ||
      !from ||
      dragging.current ||
      movement === 'drag' ||
      typeof node.animate !== 'function'
    )
      return
    if (movement !== 'jump' && distanceSquared(from, point) < 1) return
    const plan = petTravel(from, point, bounds.current, movement === 'jump')
    const flight = node.animate(plan.frames, { duration: plan.duration, easing: plan.easing })
    animation.current = flight
    travelling.current = true
    setMoving(true)
    flight.onfinish = () => {
      if (animation.current !== flight) return
      animation.current = null
      travelling.current = false
      setMoving(false)
      settle()
    }
    // Retargeting reads the live position above before cancelling this animation.
    return () => {
      flight.onfinish = null
    }
  }, [point, movement, enabled, animate, bounds, dragging, travelling, settle])
  useLayoutEffect(
    () => () => {
      animation.current?.cancel()
      animation.current = null
      travelling.current = false
    },
    [travelling],
  )
  return { ref, moving }
}
