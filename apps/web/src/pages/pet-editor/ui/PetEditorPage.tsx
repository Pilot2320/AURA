import type { AdminItemInput } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { getSpeciesGrid, shopQueries } from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { Button, GlassPanel } from '@/shared/ui'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import {
  cloneGrid,
  createDefaultAnimations,
  createEmptyGrid,
  getUsedColors,
  loadDraft,
  saveDraft,
} from '../model/helpers'
import type { DrawingTool, Grid, PetAnimationData, PetAnimationState, PetMetadata } from '../model/types'
import { AnimationTimeline } from './AnimationTimeline'
import { DrawingPalette } from './DrawingPalette'
import './PetEditorPage.css'
import { PetSelectorDialog } from './PetSelectorDialog'
import { PixelCanvas } from './PixelCanvas'
import { SavePetDialog } from './SavePetDialog'

export function PetEditorPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  const cap = useQuery(shopQueries.capabilities(uid))

  return (
    <div className="pet-editor-shell">
      <ServerRail activeGuildId="" />
      <GlassPanel className="pet-editor-topbar">
        <Link to="/shop" className="pet-editor-back-link">
          ← В магазин
        </Link>
        <div className="pet-editor-title-group">
          <h1>Мастерская питомцев</h1>
          <span className="pet-editor-badge">Сетка 32 × 36</span>
        </div>
        <TopBarActions />
      </GlassPanel>

      <GlassPanel variant="dense" className="pet-editor-main-panel">
        {cap.isPending ? (
          <div className="pet-editor-center-msg" role="status">
            <p>Проверяем права доступа…</p>
          </div>
        ) : !cap.data?.manageShop || cap.isError ? (
          <div className="pet-editor-center-msg">
            <h2>Доступ ограничен</h2>
            <p>Редактор питомцев доступен только администраторам проекта (команда AURA_TEAM).</p>
            <Link to="/shop" className="btn btn--primary btn--md">
              Вернуться в магазин
            </Link>
          </div>
        ) : (
          <PetEditorContent uid={uid} />
        )}
      </GlassPanel>
    </div>
  )
}

function PetEditorContent({ uid }: { uid: string }) {
  const catalog = useQuery(shopQueries.catalog())
  const operation = useEconomyOperation()
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const busy = !!pending || operation.isPending || !!storageError

  // Initialize from draft or default kitten
  const draft = loadDraft()
  const [animations, setAnimations] = useState<PetAnimationData>(() => {
    if (draft?.animations) return draft.animations
    const kittenGrid = getSpeciesGrid('kitten')
    return createDefaultAnimations(kittenGrid)
  })
  const [activeState, setActiveState] = useState<PetAnimationState>(() => draft?.activeState ?? 'idle')
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(() => draft?.activeFrameIndex ?? 0)

  // Drawing tools & palette
  const [tool, setTool] = useState<DrawingTool>('pencil')
  const [color, setColor] = useState('#b8b4bd')
  const [showGrid, setShowGrid] = useState(true)
  const [showOnionSkin, setShowOnionSkin] = useState(false)
  const [fps, setFps] = useState(4)
  const [isPlaying, setIsPlaying] = useState(true)

  // History stack for Undo / Redo
  const [historyPast, setHistoryPast] = useState<Grid[]>([])
  const [historyFuture, setHistoryFuture] = useState<Grid[]>([])

  // Dialogs
  const [showPetSelector, setShowPetSelector] = useState(false)
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [petMetadata, setPetMetadata] = useState<PetMetadata>(() => ({
    name: draft?.metadata?.name ?? '',
    description: draft?.metadata?.description ?? '',
    rarity: (draft?.metadata?.rarity as PetMetadata['rarity']) ?? 'blue',
    price: draft?.metadata?.price ?? 200,
  }))

  const currentFrames = animations[activeState] ?? []
  const safeFrameIndex = Math.min(activeFrameIndex, Math.max(0, currentFrames.length - 1))
  const currentGrid: Grid = currentFrames[safeFrameIndex]?.grid ?? createEmptyGrid()
  const previousFrameGrid: Grid | null =
    safeFrameIndex > 0 ? (currentFrames[safeFrameIndex - 1]?.grid ?? null) : null

  const usedColors = getUsedColors(currentGrid)

  // Persist draft on changes
  useEffect(() => {
    saveDraft({
      animations,
      activeState,
      activeFrameIndex: safeFrameIndex,
      metadata: petMetadata,
    })
  }, [animations, activeState, safeFrameIndex, petMetadata])

  // Stroke handlers for Undo
  const handleStrokeStart = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-30), cloneGrid(currentGrid)])
    setHistoryFuture([])
  }, [currentGrid])

  const handleStrokeEnd = useCallback(() => {
    // History already captured at start
  }, [])

  const handleDrawPixel = useCallback(
    (x: number, y: number, cellColor: string | null) => {
      setAnimations((prev) => {
        const frames = prev[activeState] ?? []
        const targetFrame = frames[safeFrameIndex]
        if (!targetFrame) return prev

        const updatedGrid = cloneGrid(targetFrame.grid)
        if (updatedGrid[y]) {
          updatedGrid[y][x] = cellColor
        }

        const newFrames = [...frames]
        newFrames[safeFrameIndex] = {
          ...targetFrame,
          grid: updatedGrid,
        }

        return {
          ...prev,
          [activeState]: newFrames,
        }
      })
    },
    [activeState, safeFrameIndex],
  )

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return
    const previous = historyPast[historyPast.length - 1]
    if (!previous) return

    setHistoryPast((prev) => prev.slice(0, -1))
    setHistoryFuture((prev) => [cloneGrid(currentGrid), ...prev])

    setAnimations((prev) => {
      const frames = prev[activeState] ?? []
      const targetFrame = frames[safeFrameIndex]
      if (!targetFrame) return prev

      const newFrames = [...frames]
      newFrames[safeFrameIndex] = {
        ...targetFrame,
        grid: cloneGrid(previous),
      }
      return { ...prev, [activeState]: newFrames }
    })
  }, [historyPast, currentGrid, activeState, safeFrameIndex])

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return
    const next = historyFuture[0]
    if (!next) return

    setHistoryFuture((prev) => prev.slice(1))
    setHistoryPast((prev) => [...prev, cloneGrid(currentGrid)])

    setAnimations((prev) => {
      const frames = prev[activeState] ?? []
      const targetFrame = frames[safeFrameIndex]
      if (!targetFrame) return prev

      const newFrames = [...frames]
      newFrames[safeFrameIndex] = {
        ...targetFrame,
        grid: cloneGrid(next),
      }
      return { ...prev, [activeState]: newFrames }
    })
  }, [historyFuture, currentGrid, activeState, safeFrameIndex])

  const handleClear = useCallback(() => {
    handleStrokeStart()
    setAnimations((prev) => {
      const frames = prev[activeState] ?? []
      const targetFrame = frames[safeFrameIndex]
      if (!targetFrame) return prev

      const newFrames = [...frames]
      newFrames[safeFrameIndex] = {
        ...targetFrame,
        grid: createEmptyGrid(),
      }
      return { ...prev, [activeState]: newFrames }
    })
  }, [handleStrokeStart, activeState, safeFrameIndex])

  // Frame manipulation
  const handleAddFrame = useCallback(() => {
    setAnimations((prev) => {
      const frames = prev[activeState] ?? []
      const last = frames[frames.length - 1]
      const newGrid = last ? cloneGrid(last.grid) : createEmptyGrid()
      const newFrame = { id: crypto.randomUUID(), grid: newGrid }
      return {
        ...prev,
        [activeState]: [...frames, newFrame],
      }
    })
    setActiveFrameIndex(currentFrames.length)
  }, [activeState, currentFrames.length])

  const handleDuplicateFrame = useCallback(() => {
    setAnimations((prev) => {
      const frames = prev[activeState] ?? []
      const current = frames[safeFrameIndex]
      if (!current) return prev
      const newFrame = { id: crypto.randomUUID(), grid: cloneGrid(current.grid) }
      const newFrames = [...frames]
      newFrames.splice(safeFrameIndex + 1, 0, newFrame)
      return {
        ...prev,
        [activeState]: newFrames,
      }
    })
    setActiveFrameIndex(safeFrameIndex + 1)
  }, [activeState, safeFrameIndex])

  const handleDeleteFrame = useCallback(
    (idx: number) => {
      if (currentFrames.length <= 1) return
      setAnimations((prev) => {
        const frames = prev[activeState] ?? []
        return {
          ...prev,
          [activeState]: frames.filter((_, i) => i !== idx),
        }
      })
      if (safeFrameIndex >= idx && safeFrameIndex > 0) {
        setActiveFrameIndex(safeFrameIndex - 1)
      }
    },
    [activeState, currentFrames.length, safeFrameIndex],
  )

  // Loading an existing pet from dialog
  const handleLoadExistingPet = (grid: Grid, name: string) => {
    handleStrokeStart()
    setAnimations(createDefaultAnimations(grid))
    setPetMetadata((prev) => ({
      ...prev,
      name,
    }))
    setActiveFrameIndex(0)
  }

  // Save to Shop via admin-item API
  const handleSaveToShop = (meta: PetMetadata) => {
    setPetMetadata(meta)
    setShowSaveDialog(false)

    // Generate slug ID based on name or random
    const cleanSlug = meta.name
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    const slug = `pet-${cleanSlug || 'custom'}-${Date.now().toString(36)}`

    // Compile frames into lightweight JSON assets
    const spriteDefinition = {
      renderer_key: slug,
      species: cleanSlug || 'custom',
      animated: Object.values(animations).some((frames) => frames.length > 1),
      sound_key: null,
      assets: {
        description: meta.description,
      },
    }

    const adminInput: AdminItemInput = {
      expectedRevision: 0,
      name: meta.name,
      category: 'pet',
      rarity: meta.rarity,
      price: meta.price,
      enabled: true,
      definition: spriteDefinition,
    }

    operation.start(
      uid,
      { kind: 'admin-item', id: slug, input: adminInput },
      `Добавить питомца «${meta.name}» в магазин`,
    )
  }

  return (
    <div className="pet-workspace">
      {/* Notifications / Pending Operations */}
      <OperationStatus uid={uid} operation={operation} />
      {storageError && (
        <p role="alert" className="pet-warning-banner">
          {storageError}
        </p>
      )}

      {/* Main Workspace Body */}
      <div className="pet-workspace-body">
        {/* Left / Center: Canvas & Timeline */}
        <div className="pet-canvas-column">
          {/* Timeline on top of canvas for state & frame switching */}
          <AnimationTimeline
            activeState={activeState}
            onSelectState={(st) => {
              setActiveState(st)
              setActiveFrameIndex(0)
            }}
            frames={currentFrames}
            activeFrameIndex={safeFrameIndex}
            onSelectFrame={setActiveFrameIndex}
            onAddFrame={handleAddFrame}
            onDuplicateFrame={handleDuplicateFrame}
            onDeleteFrame={handleDeleteFrame}
          />

          {/* Interactive 32x36 Pixel Canvas */}
          <PixelCanvas
            grid={currentGrid}
            previousFrameGrid={previousFrameGrid}
            tool={tool}
            color={color}
            showGrid={showGrid}
            showOnionSkin={showOnionSkin}
            onDrawPixel={handleDrawPixel}
            onPickColor={(picked) => {
              setColor(picked)
              setTool('pencil')
            }}
            onStrokeStart={handleStrokeStart}
            onStrokeEnd={handleStrokeEnd}
          />
        </div>

        {/* Right: Drawing Tools & Live Preview */}
        <DrawingPalette
          tool={tool}
          onSelectTool={setTool}
          color={color}
          onChangeColor={setColor}
          usedColors={usedColors}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
          showOnionSkin={showOnionSkin}
          onToggleOnionSkin={() => setShowOnionSkin((v) => !v)}
          frames={currentFrames}
          fps={fps}
          onChangeFps={setFps}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((v) => !v)}
        />
      </div>

      {/* Bottom Action Bar */}
      <footer className="pet-bottom-bar surface-soft">
        <div className="pet-bottom-left">
          <Button variant="ghost" onClick={() => setShowPetSelector(true)} className="pet-btn-existing">
            📂 Редактировать готового пета
          </Button>
          <span className="pet-bottom-info">
            Состояние: <b>{activeState}</b> · Кадр <b>{safeFrameIndex + 1}</b> из {currentFrames.length}
          </span>
        </div>

        <div className="pet-bottom-right">
          <Button
            variant="primary"
            onClick={() => setShowSaveDialog(true)}
            disabled={busy}
            loading={busy}
            className="pet-btn-save-shop"
          >
            🛍 Сохранить и добавить в магазин
          </Button>
        </div>
      </footer>

      {/* Dialog: Select Existing Pet */}
      {showPetSelector && (
        <PetSelectorDialog
          onClose={() => setShowPetSelector(false)}
          onSelectGrid={handleLoadExistingPet}
          catalogItems={catalog.data?.items}
        />
      )}

      {/* Dialog: Save and publish to shop */}
      {showSaveDialog && (
        <SavePetDialog
          previewGrid={animations.idle[0]?.grid ?? currentGrid}
          initialMetadata={petMetadata}
          busy={busy}
          onClose={() => setShowSaveDialog(false)}
          onSave={handleSaveToShop}
        />
      )}
    </div>
  )
}
