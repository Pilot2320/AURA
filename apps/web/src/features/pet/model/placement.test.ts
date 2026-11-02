import { describe, expect, it } from 'vitest'
import { clampPoint, findPetPosition, intersects } from './placement'

describe('floating pet safe areas', () => {
  const size = { width: 88, height: 136 }
  const bounds = { x: 12, y: 47, width: 366, height: 720 }
  const controls = [
    { x: 0, y: 620, width: 390, height: 224 },
    { x: 0, y: 0, width: 390, height: 100 },
    { x: 12, y: 150, width: 50, height: 400 },
  ]
  it('moves away from the composer and navigation while staying in the safe viewport', () => {
    const result = findPetPosition({ x: 300, y: 700 }, size, bounds, controls)
    expect(result).not.toBeNull()
    if (!result) throw new Error('No safe position')
    expect(result.x).toBeGreaterThanOrEqual(bounds.x)
    expect(result.y).toBeGreaterThanOrEqual(bounds.y)
    expect(result.x + size.width).toBeLessThanOrEqual(bounds.x + bounds.width)
    expect(result.y + size.height).toBeLessThanOrEqual(bounds.y + bounds.height)
    expect(controls.some((control) => intersects({ ...result, ...size }, control))).toBe(false)
  })
  it('preserves a free position, clamps a drag, and refuses a completely occupied screen', () => {
    expect(findPetPosition({ x: 150, y: 200 }, size, bounds, [])).toEqual({ x: 150, y: 200 })
    expect(clampPoint({ x: -100, y: 900 }, size, bounds)).toEqual({ x: 12, y: 631 })
    expect(findPetPosition({ x: 0, y: 0 }, size, bounds, [bounds])).toBeNull()
    expect(findPetPosition({ x: 0, y: 0 }, size, { ...bounds, width: 30 }, [])).toBeNull()
  })
})
