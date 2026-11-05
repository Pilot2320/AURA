import { useEffect, useState } from 'react'
import { useAppearance } from '@/features/appearance-settings'
import { usePageVisible } from '@/features/pet/model/usePetEnvironment'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { Icon } from '@/shared/ui'
import { PALETTE_PRESETS } from '../model/helpers'
import type { AnimationFrame, DrawingTool, Grid } from '../model/types'
import { GridPreview } from './GridPreview'

interface DrawingPaletteProps {
  tool: DrawingTool
  onSelectTool: (tool: DrawingTool) => void
  color: string
  onChangeColor: (color: string) => void
  usedColors: string[]
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onClear: () => void
  showGrid: boolean
  onToggleGrid: () => void
  showOnionSkin: boolean
  onToggleOnionSkin: () => void
  // Preview
  frames: AnimationFrame[]
  fps: number
  onChangeFps: (fps: number) => void
  isPlaying: boolean
  onTogglePlay: () => void
}

export function DrawingPalette({
  tool,
  onSelectTool,
  color,
  onChangeColor,
  usedColors,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  showGrid,
  onToggleGrid,
  showOnionSkin,
  onToggleOnionSkin,
  frames,
  fps,
  onChangeFps,
  isPlaying,
  onTogglePlay,
}: DrawingPaletteProps) {
  const [hexInput, setHexInput] = useState(color)
  const [previewFrameIndex, setPreviewFrameIndex] = useState(0)
  const motion = useAppearance((s) => s.motion)
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const visible = usePageVisible()
  const reduced = motion === 'reduced' || (motion === 'system' && systemReduced)

  useEffect(() => {
    setHexInput(color)
  }, [color])

  // Animation preview timer
  useEffect(() => {
    if (frames.length <= 1) {
      setPreviewFrameIndex(0)
      return
    }
    if (!isPlaying || !visible || reduced) return

    const interval = 1000 / Math.max(1, fps)
    const timer = setInterval(() => {
      setPreviewFrameIndex((prev) => (prev + 1) % frames.length)
    }, interval)

    return () => clearInterval(timer)
  }, [isPlaying, frames.length, fps, visible, reduced])

  const handleHexChange = (val: string) => {
    setHexInput(val)
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      onChangeColor(val)
    }
  }

  const activePreviewGrid: Grid = frames[previewFrameIndex]?.grid ?? frames[0]?.grid ?? []

  return (
    <aside className="pet-sidebar">
      {/* 1. Animation Live Preview Box */}
      <section className="pet-section pet-preview-card surface-soft">
        <div className="pet-section__header">
          <span className="pet-section__title">Анимация</span>
          <button
            type="button"
            className={`pet-icon-btn ${isPlaying ? 'pet-icon-btn--active' : ''}`}
            onClick={onTogglePlay}
            title={isPlaying ? 'Пауза' : 'Воспроизвести'}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>
        </div>

        <div className="pet-preview-canvas-box">
          <GridPreview grid={activePreviewGrid} />
        </div>

        <div className="pet-preview-controls">
          <label className="pet-slider-label">
            <span>Скорость: {fps} FPS</span>
            <input
              type="range"
              min={1}
              max={12}
              value={fps}
              onChange={(e) => onChangeFps(Number(e.target.value))}
              className="pet-slider"
            />
          </label>

          <label className="pet-toggle-label">
            <input
              type="checkbox"
              checked={showOnionSkin}
              onChange={onToggleOnionSkin}
              disabled={frames.length <= 1}
            />
            <span>Калька (Onion Skin)</span>
          </label>
        </div>
      </section>

      {/* 2. Tools & Actions */}
      <section className="pet-section surface-soft">
        <span className="pet-section__title">Инструменты</span>
        <div className="pet-tool-row">
          <button
            type="button"
            className={`pet-tool-btn ${tool === 'pencil' ? 'pet-tool-btn--active' : ''}`}
            onClick={() => onSelectTool('pencil')}
            title="Карандаш (P)"
          >
            <span className="pet-tool-icon">✏️</span>
            <span>Карандаш</span>
          </button>
          <button
            type="button"
            className={`pet-tool-btn ${tool === 'eraser' ? 'pet-tool-btn--active' : ''}`}
            onClick={() => onSelectTool('eraser')}
            title="Ластик (E)"
          >
            <span className="pet-tool-icon">🧹</span>
            <span>Ластик</span>
          </button>
          <button
            type="button"
            className={`pet-tool-btn ${tool === 'picker' ? 'pet-tool-btn--active' : ''}`}
            onClick={() => onSelectTool('picker')}
            title="Пипетка (I)"
          >
            <span className="pet-tool-icon">👁️</span>
            <span>Пипетка</span>
          </button>
        </div>

        <div className="pet-action-row">
          <button
            type="button"
            className="pet-action-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title="Отменить действие"
          >
            <Icon name="back" size={16} />
            Отменить
          </button>
          <button
            type="button"
            className="pet-action-btn"
            disabled={!canRedo}
            onClick={onRedo}
            title="Повторить действие"
          >
            <Icon name="back" size={16} style={{ rotate: '180deg' }} />
            Повторить
          </button>
          <button
            type="button"
            className="pet-action-btn pet-action-btn--danger"
            onClick={onClear}
            title="Очистить весь холст текущего кадра"
          >
            <Icon name="trash" size={16} />
            Очистить
          </button>
          <button
            type="button"
            className={`pet-action-btn ${showGrid ? 'pet-action-btn--active' : ''}`}
            onClick={onToggleGrid}
            title="Переключить сетку"
            aria-pressed={showGrid}
          >
            <Icon name="grid" size={16} />
            Сетка
          </button>
        </div>
      </section>

      {/* 3. Color Palette */}
      <section className="pet-section surface-soft">
        <div className="pet-section__header">
          <span className="pet-section__title">Палитра цветов</span>
          <div className="pet-color-indicator-wrap">
            <input
              type="color"
              value={color}
              onChange={(e) => onChangeColor(e.target.value)}
              className="pet-native-color-picker"
              title="Выбрать свой цвет"
            />
            <div className="pet-color-indicator" style={{ backgroundColor: color }} />
          </div>
        </div>

        <div className="pet-hex-input-wrap">
          <span className="pet-hex-prefix">#</span>
          <input
            type="text"
            value={hexInput.replace('#', '')}
            onChange={(e) => handleHexChange(`#${e.target.value}`)}
            maxLength={6}
            className="pet-hex-input"
            placeholder="ffffff"
          />
        </div>

        {/* Used colors in current drawing */}
        {usedColors.length > 0 && (
          <div className="pet-palette-group">
            <span className="pet-palette-label">В рисунке:</span>
            <div className="pet-swatches">
              {usedColors.map((c) => (
                <button
                  key={`used-${c}`}
                  type="button"
                  className={`pet-swatch ${color.toLowerCase() === c.toLowerCase() ? 'pet-swatch--active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => onChangeColor(c)}
                  title={c}
                />
              ))}
            </div>
          </div>
        )}

        {/* Presets */}
        {PALETTE_PRESETS.map((group) => (
          <div key={group.category} className="pet-palette-group">
            <span className="pet-palette-label">{group.category}</span>
            <div className="pet-swatches">
              {group.colors.map((c) => (
                <button
                  key={`${group.category}-${c}`}
                  type="button"
                  className={`pet-swatch ${color.toLowerCase() === c.toLowerCase() ? 'pet-swatch--active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => onChangeColor(c)}
                  title={c}
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    </aside>
  )
}
