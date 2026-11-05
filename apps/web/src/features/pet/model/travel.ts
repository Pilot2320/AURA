import type { Box, Point } from './placement'

export const petTransform = (point: Point, scaleX = 1, scaleY = 1) =>
  `translate3d(${point.x}px, ${point.y}px, 0) scale(${scaleX}, ${scaleY})`

/** Sample the arc once; the browser runs the flight without React or layout work per frame. */
export function petTravel(from: Point, to: Point, bounds: Box | null, jump: boolean) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  if (!jump)
    return {
      frames: [{ transform: petTransform(from) }, { transform: petTransform(to) }] as Keyframe[],
      duration: Math.min(340, 180 + distance * 0.3),
      easing: 'cubic-bezier(0.2, 0.75, 0.2, 1)',
    }
  const clearance = Math.min(from.y, to.y) - (bounds?.y ?? 0)
  const height = Math.max(0, Math.min(76, 32 + distance * 0.1, clearance))
  const frames: Keyframe[] = [
    { offset: 0, transform: petTransform(from) },
    { offset: 0.07, transform: petTransform(from, 1.025, 0.96), easing: 'ease-out' },
  ]
  for (let index = 0; index <= 24; index++) {
    const progress = index / 24
    const eased = progress * progress * (3 - 2 * progress)
    const point = {
      x: from.x + (to.x - from.x) * eased,
      y: from.y + (to.y - from.y) * eased - Math.sin(progress * Math.PI) * height,
    }
    frames.push({ offset: 0.1 + progress * 0.74, transform: petTransform(point) })
  }
  frames.push(
    { offset: 0.91, transform: petTransform(to, 1.035, 0.965), easing: 'ease-out' },
    { offset: 1, transform: petTransform(to) },
  )
  return { frames, duration: Math.min(1050, 720 + distance * 0.45), easing: 'linear' }
}
