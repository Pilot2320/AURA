import { useEffect, useRef, useState } from 'react'
import { strokeLine } from '../model/project'
import type { DrawingTool, Grid } from '../model/types'
export function PixelCanvas({
  grid,
  previousFrameGrid,
  tool,
  color,
  showGrid,
  showOnionSkin,
  onDrawPixels,
  onPickColor,
  onStrokeStart,
  onStrokeEnd,
}: {
  grid: Grid
  previousFrameGrid?: Grid | null
  tool: DrawingTool
  color: string
  showGrid: boolean
  showOnionSkin: boolean
  onDrawPixels: (cells: { x: number; y: number }[], color: string | null) => void
  onPickColor: (color: string) => void
  onStrokeStart: () => void
  onStrokeEnd: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    last = useRef<{ x: number; y: number } | null>(null)
  const [cursor, setCursor] = useState({ x: 0, y: 0 }),
    [focused, setFocused] = useState(false)
  useEffect(() => {
    const c = canvas.current?.getContext('2d')
    if (!c) return
    c.clearRect(0, 0, 320, 360)
    const paint = (source: Grid, opacity: number) => {
      c.globalAlpha = opacity
      source.forEach((row, y) => {
        row.forEach((fill, x) => {
          if (fill) {
            c.fillStyle = fill
            c.fillRect(x * 10, y * 10, 10, 10)
          }
        })
      })
    }
    if (showOnionSkin && previousFrameGrid) paint(previousFrameGrid, 0.25)
    paint(grid, 1)
    c.globalAlpha = 1
    if (showGrid) {
      c.strokeStyle = '#88888840'
      c.lineWidth = 0.5
      c.beginPath()
      for (let x = 0; x <= 32; x++) {
        c.moveTo(x * 10, 0)
        c.lineTo(x * 10, 360)
      }
      for (let y = 0; y <= 36; y++) {
        c.moveTo(0, y * 10)
        c.lineTo(320, y * 10)
      }
      c.stroke()
    }
    if (focused) {
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1
      c.strokeRect(cursor.x * 10 + 0.5, cursor.y * 10 + 0.5, 9, 9)
    }
  }, [grid, previousFrameGrid, showGrid, showOnionSkin, cursor, focused])
  const cell = (x: number, y: number) => {
    const box = canvas.current?.getBoundingClientRect()
    if (!box?.width || !box.height) return cursor
    return {
      x: Math.max(0, Math.min(31, Math.floor(((x - box.x) * 32) / box.width))),
      y: Math.max(0, Math.min(35, Math.floor(((y - box.y) * 36) / box.height))),
    }
  }
  const draw = (next: { x: number; y: number }) => {
    setCursor(next)
    if (tool === 'picker') {
      const c = grid[next.y]?.[next.x]
      if (c) onPickColor(c)
      return
    }
    onDrawPixels(strokeLine(last.current ?? next, next), tool === 'eraser' ? null : color)
    last.current = next
  }
  return (
    <div className="pet-canvas-wrapper">
      <canvas
        ref={canvas}
        width="320"
        height="360"
        tabIndex={0}
        role="img"
        aria-label="Холст питомца 32 на 36. Стрелки — выбрать пиксель, пробел — рисовать, Shift и пробел — стереть."
        className="pet-pixel-canvas"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          e.currentTarget.focus({ preventScroll: true })
          e.currentTarget.setPointerCapture(e.pointerId)
          onStrokeStart()
          const p = cell(e.clientX, e.clientY)
          last.current = p
          draw(p)
        }}
        onPointerMove={(e) => {
          if (last.current && e.currentTarget.hasPointerCapture(e.pointerId)) draw(cell(e.clientX, e.clientY))
        }}
        onPointerUp={(e) => {
          last.current = null
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId)
          onStrokeEnd()
        }}
        onPointerCancel={() => {
          last.current = null
          onStrokeEnd()
        }}
        onKeyDown={(e) => {
          const directions: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }
          const d = directions[e.key]
          if (d) {
            e.preventDefault()
            setCursor((p) => ({
              x: Math.max(0, Math.min(31, p.x + d[0])),
              y: Math.max(0, Math.min(35, p.y + d[1])),
            }))
          } else if (e.key === ' ') {
            e.preventDefault()
            onStrokeStart()
            if (tool === 'picker') {
              const c = grid[cursor.y]?.[cursor.x]
              if (c) onPickColor(c)
            } else onDrawPixels([cursor], e.shiftKey || tool === 'eraser' ? null : color)
            onStrokeEnd()
          }
        }}
      />
      <p className="pet-canvas__coords">
        X: {cursor.x} · Y: {cursor.y} · Рисование пальцем — на холсте, прокрутка — вокруг него.
      </p>
    </div>
  )
}
