import { describe, expect, it } from 'vitest'
import { clampPoint, findPetPerches, findPetPosition, intersects } from './placement'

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
  it('finds narrow safe gaps between controls without moving a free point', () => {
    const area = { x: 0, y: 0, width: 200, height: 100 }
    const controls = [
      { x: 0, y: 0, width: 67, height: 100 },
      { x: 103, y: 0, width: 97, height: 100 },
    ]
    expect(findPetPosition({ x: 20, y: 30 }, { width: 20, height: 20 }, area, controls)).toEqual({
      x: 75,
      y: 30,
    })
    expect(findPetPosition({ x: 75, y: 30 }, { width: 20, height: 20 }, area, controls)).toEqual({
      x: 75,
      y: 30,
    })
  })
  it('lands above panel edges and excludes controls and offscreen or undersized surfaces', () => {
    const area = { x: 0, y: 0, width: 600, height: 500 }
    const size = { width: 80, height: 80 }
    const button = { x: 100, y: 100, width: 100, height: 100 }
    const surfaces = [
      { x: 100, y: 200, width: 300, height: 200 },
      { x: 0, y: 40, width: 300, height: 100 },
      { x: 500, y: 300, width: 50, height: 100 },
    ]
    const perches = findPetPerches({ x: 10, y: 10 }, size, area, [button], surfaces)
    expect(perches).toHaveLength(2)
    for (const point of perches) {
      expect(point.y).toBe(112)
      expect(intersects({ ...point, ...size }, button)).toBe(false)
      expect(clampPoint(point, size, area)).toEqual(point)
    }
  })
  it('keeps a landing away from the description above a case and the roster rows', () => {
    const area = { x: 0, y: 0, width: 600, height: 500 }
    const size = { width: 88, height: 88 }
    const description = { x: 0, y: 95, width: 600, height: 30 }
    const roster = { x: 450, y: 140, width: 130, height: 270 }
    const obstacles = [description, roster]
    const perches = findPetPerches({ x: 20, y: 30 }, size, area, obstacles, [
      { x: 20, y: 200, width: 400, height: 220 },
    ])
    expect(perches).toEqual([])
    const settled = findPetPosition({ x: 460, y: 200 }, size, area, obstacles)
    expect(settled).not.toBeNull()
    if (!settled) throw new Error('No safe position')
    expect(obstacles.some((box) => intersects({ ...settled, ...size }, box))).toBe(false)
  })
})
