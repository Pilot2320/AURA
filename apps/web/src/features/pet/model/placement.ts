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
export interface Size {
  width: number
  height: number
}
export const PET_CLEARANCE = 8
export const distanceSquared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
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
export function findPetPosition(preferred: Point, size: Size, bounds: Box, obstacles: Box[]) {
  if (size.width > bounds.width || size.height > bounds.height) return null
  const current = clampPoint(preferred, size, bounds)
  const free = (point: Point) => !obstacles.some((obstacle) => intersects({ ...point, ...size }, obstacle))
  if (free(current)) return current
  let best: Point | null = null
  let bestDistance = Infinity
  const consider = (point: Point) => {
    const bounded = clampPoint(point, size, bounds)
    const distance = distanceSquared(bounded, preferred)
    if (distance < bestDistance && free(bounded)) {
      best = bounded
      bestDistance = distance
    }
  }
  // Exact obstacle edges also find narrow gaps that a regular grid can miss.
  for (const obstacle of obstacles) {
    consider({ x: obstacle.x - size.width - PET_CLEARANCE, y: current.y })
    consider({ x: obstacle.x + obstacle.width + PET_CLEARANCE, y: current.y })
    consider({ x: current.x, y: obstacle.y - size.height - PET_CLEARANCE })
    consider({ x: current.x, y: obstacle.y + obstacle.height + PET_CLEARANCE })
  }
  const step = Math.max(20, Math.ceil(Math.sqrt((bounds.width * bounds.height) / 4000)))
  for (let y = bounds.y; y <= bounds.y + bounds.height - size.height; y += step)
    for (let x = bounds.x; x <= bounds.x + bounds.width - size.width; x += step) consider({ x, y })
  consider({ x: bounds.x + bounds.width - size.width, y: bounds.y + bounds.height - size.height })
  return best
}

/** The hit area stays above the card while the artwork's feet meet its edge. */
export function findPetPerches(current: Point, size: Size, bounds: Box, obstacles: Box[], surfaces: Box[]) {
  const candidates: Point[] = []
  for (const surface of surfaces) {
    if (surface.width < size.width + 16) continue
    const y = surface.y - size.height - PET_CLEARANCE
    const inset = Math.min(16, (surface.width - size.width) / 2)
    for (const x of [
      surface.x + inset,
      surface.x + surface.width - size.width - inset,
      surface.x + (surface.width - size.width) / 2,
    ]) {
      const point = { x, y }
      const bounded = clampPoint(point, size, bounds)
      if (bounded.x !== x || bounded.y !== y || distanceSquared(current, point) < 48 ** 2) continue
      if (obstacles.some((obstacle) => intersects({ ...point, ...size }, obstacle))) continue
      if (!candidates.some((candidate) => distanceSquared(candidate, point) < 8 ** 2)) candidates.push(point)
    }
  }
  return candidates
}
