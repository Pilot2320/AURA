import { describe, expect, it } from 'vitest'
import { clampOffset, cropRect, scaleFor } from './crop'

const img = { width: 2000, height: 1000 }
const frame = { width: 200, height: 200 }

describe('кадрирование', () => {
  it('без приближения картинка закрывает рамку по меньшей стороне', () => {
    expect(scaleFor(img, frame, 1)).toBe(0.2)
  })
  it('по центру без сдвига — квадрат из середины', () => {
    expect(cropRect(img, frame, { zoom: 1, x: 0, y: 0 })).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 })
  })
  it('сдвиг картинки вправо открывает её левую часть', () => {
    const r = cropRect(img, frame, { zoom: 1, x: 100, y: 0 })
    expect(r.sx).toBe(0)
  })
  it('приближение в 2 раза — вдвое меньший кусок', () => {
    expect(cropRect(img, frame, { zoom: 2, x: 0, y: 0 })).toMatchObject({
      sw: 500,
      sh: 500,
      sx: 750,
      sy: 250,
    })
  })
  it('сдвиг не выходит за края картинки', () => {
    expect(clampOffset(img, frame, { zoom: 1, x: 999, y: 50 })).toEqual({ zoom: 1, x: 100, y: 0 })
  })
})
