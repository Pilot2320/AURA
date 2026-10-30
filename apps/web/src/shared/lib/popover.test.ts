import { describe, expect, it } from 'vitest'
import { placePopover } from './popover'

describe('placePopover', () => {
  const view = { left: 0, top: 0, width: 320, height: 568, layoutHeight: 568 }
  it('keeps a wide palette inside a narrow screen', () => {
    expect(placePopover({ left: 288, top: 100, bottom: 136, width: 36 }, view, 220, 232)).toMatchObject({
      left: 80,
      width: 232,
      top: 142,
      maxHeight: 220,
    })
  })
  it('opens upwards when a keyboard covers the bottom of the layout viewport', () => {
    expect(
      placePopover({ left: 16, top: 280, bottom: 320, width: 288 }, { ...view, height: 340 }, 280),
    ).toMatchObject({ bottom: 294, maxHeight: 266 })
  })
  it('includes the visible viewport offset after the browser pans to an input', () => {
    expect(
      placePopover({ left: 16, top: 120, bottom: 160, width: 288 }, { ...view, top: 100, height: 280 }, 280),
    ).toMatchObject({ top: 166, maxHeight: 206 })
  })
  it('caps oversized controls to the visible width', () => {
    expect(placePopover({ left: -40, top: 20, bottom: 60, width: 500 }, view, 280)).toMatchObject({
      left: 8,
      width: 304,
    })
  })
})
