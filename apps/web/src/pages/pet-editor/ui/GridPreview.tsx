import { memo, useEffect, useRef } from 'react'
import type { Grid } from '../model/types'
export const GridPreview = memo(function GridPreview({ grid }: { grid: Grid }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 32, 36)
    grid.forEach((row, y) => {
      row.forEach((color, x) => {
        if (color) {
          ctx.fillStyle = color
          ctx.fillRect(x, y, 1, 1)
        }
      })
    })
  }, [grid])
  return (
    <canvas ref={ref} width="32" height="36" className="pet-grid-preview" tabIndex={-1} aria-hidden="true" />
  )
})
