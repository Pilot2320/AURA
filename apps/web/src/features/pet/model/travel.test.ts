import { describe, expect, it } from 'vitest'
import { petTransform, petTravel } from './travel'

function point(frame: Keyframe) {
  const match = /translate3d\(([-\d.e]+)px, ([-\d.e]+)px/.exec(String(frame.transform))
  if (!match) throw new Error('Missing translation')
  return { x: Number(match[1]), y: Number(match[2]) }
}
describe('pet travel', () => {
  const bounds = { x: 12, y: 12, width: 600, height: 600 }
  it('starts and ends at the exact positions, with a bounded arc and landing', () => {
    const from = { x: 20, y: 180 },
      to = { x: 380, y: 260 }
    const travel = petTravel(from, to, bounds, true)
    expect(travel.frames[0]?.transform).toBe(petTransform(from))
    expect(travel.frames.at(-1)?.transform).toBe(petTransform(to))
    expect(travel.duration).toBeGreaterThanOrEqual(720)
    expect(travel.duration).toBeLessThanOrEqual(1050)
    const positions = travel.frames.map(point)
    expect(Math.min(...positions.map((p) => p.y))).toBeLessThan(from.y)
    expect(positions.every((p) => p.x >= bounds.x && p.x <= to.x && p.y >= bounds.y)).toBe(true)
    const offsets = travel.frames.map((frame) => Number(frame.offset))
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets)
  })
  it('keeps a hop inside the safe top inset and supports an in-place jump', () => {
    const from = { x: 20, y: 14 },
      to = { x: 180, y: 80 }
    expect(
      petTravel(from, to, bounds, true)
        .frames.map(point)
        .every((p) => p.y >= bounds.y),
    ).toBe(true)
    const stationary = { x: 100, y: 200 }
    const hop = petTravel(stationary, stationary, bounds, true)
    expect(Math.min(...hop.frames.map((frame) => point(frame).y))).toBeLessThan(stationary.y)
    expect(hop.frames.at(-1)?.transform).toBe(petTransform(stationary))
  })
  it('uses a short direct transition for layout changes instead of another jump', () => {
    const from = { x: 20, y: 80 },
      to = { x: 280, y: 180 }
    const move = petTravel(from, to, bounds, false)
    expect(move.frames).toHaveLength(2)
    expect(move.duration).toBeLessThanOrEqual(340)
    expect(move.frames.map(point)).toEqual([from, to])
  })
})
