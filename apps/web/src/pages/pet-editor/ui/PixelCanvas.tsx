import { type MouseEvent, useRef, useState } from 'react'
import { gridToLayers } from '../model/helpers'
import type { DrawingTool, Grid } from '../model/types'
import { GRID_HEIGHT, GRID_WIDTH } from '../model/types'

const STATIC_GRID_CELLS = Array.from({ length: GRID_WIDTH * GRID_HEIGHT }, (_, i) => ({
  id: `c-${i % GRID_WIDTH}-${Math.floor(i / GRID_WIDTH)}`,
  x: i % GRID_WIDTH,
  y: Math.floor(i / GRID_WIDTH),
}))

interface PixelCanvasProps {
  grid: Grid
  previousFrameGrid?: Grid | null
  tool: DrawingTool
  color: string
  showGrid: boolean
  showOnionSkin: boolean
  onDrawPixel: (x: number, y: number, color: string | null) => void
  onPickColor: (color: string) => void
  onStrokeStart: () => void
  onStrokeEnd: () => void
}

export function PixelCanvas({
  grid,
  previousFrameGrid,
  tool,
  color,
  showGrid,
  showOnionSkin,
  onDrawPixel,
  onPickColor,
  onStrokeStart,
  onStrokeEnd,
}: PixelCanvasProps) {
  const [isDrawing, setIsDrawing] = useState(false)
  const [hoverCoords, setHoverCoords] = useState<{ x: number; y: number } | null>(null)
  const lastCellRef = useRef<{ x: number; y: number } | null>(null)

  const handleCellAction = (x: number, y: number) => {
    if (tool === 'picker') {
      const picked = grid[y]?.[x]
      if (picked) onPickColor(picked)
      return
    }

    const newColor = tool === 'eraser' ? null : color
    if (grid[y]?.[x] !== newColor) {
      onDrawPixel(x, y, newColor)
    }
  }

  const handleMouseDown = (x: number, y: number, e: MouseEvent) => {
    if (e.button !== 0) return // Left click only
    setIsDrawing(true)
    lastCellRef.current = { x, y }
    onStrokeStart()
    handleCellAction(x, y)
  }

  const handleMouseEnter = (x: number, y: number) => {
    setHoverCoords({ x, y })
    if (!isDrawing) return
    if (lastCellRef.current?.x === x && lastCellRef.current?.y === y) return
    lastCellRef.current = { x, y }
    handleCellAction(x, y)
  }

  const handleMouseUp = () => {
    if (isDrawing) {
      setIsDrawing(false)
      lastCellRef.current = null
      onStrokeEnd()
    }
  }

  const handleMouseLeaveCanvas = () => {
    setHoverCoords(null)
    if (isDrawing) {
      setIsDrawing(false)
      lastCellRef.current = null
      onStrokeEnd()
    }
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: canvas drawing interaction
    <div
      className="pet-canvas-wrapper"
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeaveCanvas}
      role="presentation"
    >
      <div
        className={`pet-canvas ${showGrid ? 'pet-canvas--grid' : ''}`}
        style={
          {
            '--grid-cols': GRID_WIDTH,
            '--grid-rows': GRID_HEIGHT,
          } as Record<string, string | number>
        }
      >
        {/* Onion skinning layer (previous frame silhouette) */}
        {showOnionSkin && previousFrameGrid && (
          <div className="pet-canvas__onion-layer" aria-hidden="true">
            <svg
              viewBox="0 0 32 36"
              aria-hidden="true"
              style={{ width: '100%', height: '100%', opacity: 0.35 }}
              shapeRendering="crispEdges"
            >
              {gridToLayers(previousFrameGrid).map((layer) => (
                <path key={layer.fill} d={layer.d} fill={layer.fill} />
              ))}
            </svg>
          </div>
        )}

        {/* Interactive pixel cells */}
        {STATIC_GRID_CELLS.map((cell) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: canvas cell drag-to-draw
          <div
            key={cell.id}
            className="pet-canvas__cell"
            style={{
              backgroundColor: grid[cell.y]?.[cell.x] ?? 'transparent',
            }}
            onMouseDown={(e) => handleMouseDown(cell.x, cell.y, e)}
            onMouseEnter={() => handleMouseEnter(cell.x, cell.y)}
          />
        ))}
      </div>

      {/* Coordinate tooltip */}
      <div className="pet-canvas__coords">
        {hoverCoords ? (
          <span>
            X: {hoverCoords.x} · Y: {hoverCoords.y}
          </span>
        ) : (
          <span>32 × 36 пикс.</span>
        )}
      </div>
    </div>
  )
}
