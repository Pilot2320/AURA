export interface Box {
  x: number
  y: number
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
export function intersects(a: Box, b: Box, gap = 8) {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  )
}
export function clampPoint(point: Point, size: { width: number; height: number }, bounds: Box): Point {
  return {
    x: Math.max(bounds.x, Math.min(point.x, bounds.x + bounds.width - size.width)),
    y: Math.max(bounds.y, Math.min(point.y, bounds.y + bounds.height - size.height)),
  }
}
/** Nearest free perch. Search happens on layout changes, never in a permanent animation loop. */
export function findPetPosition(
  preferred: Point,
  size: { width: number; height: number },
  bounds: Box,
  obstacles: Box[],
) {
  if (size.width > bounds.width || size.height > bounds.height) return null
  const candidates = [clampPoint(preferred, size, bounds)]
  const step = Math.max(20, Math.ceil(Math.sqrt((bounds.width * bounds.height) / 4000)))
  for (let y = bounds.y; y <= bounds.y + bounds.height - size.height; y += step)
    for (let x = bounds.x; x <= bounds.x + bounds.width - size.width; x += step) candidates.push({ x, y })
  candidates.push({ x: bounds.x + bounds.width - size.width, y: bounds.y + bounds.height - size.height })
  candidates.sort(
    (a, b) =>
      Math.hypot(a.x - preferred.x, a.y - preferred.y) - Math.hypot(b.x - preferred.x, b.y - preferred.y),
  )
  return (
    candidates.find((point) => !obstacles.some((obstacle) => intersects({ ...point, ...size }, obstacle))) ??
    null
  )
}
