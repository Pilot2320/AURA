import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useSession } from '@/entities/session'
import { getSpeciesGrid, shopQueries } from '@/entities/shop'
import { Button, GlassPanel } from '@/shared/ui'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import { cloneGrid, createDefaultAnimations, createEmptyGrid, getUsedColors } from '../model/helpers'
import {
  downloadProject,
  MAX_FRAMES,
  type PetDraft,
  type PetProject,
  readDraft,
  validateProject,
  writeDraft,
} from '../model/project'
import type { DrawingTool, Grid, PetAnimationState, PetMetadata } from '../model/types'
import { AnimationTimeline } from './AnimationTimeline'
import { DrawingPalette } from './DrawingPalette'
import { PetSelectorDialog } from './PetSelectorDialog'
import { PixelCanvas } from './PixelCanvas'
import { SavePetDialog } from './SavePetDialog'
import { ServerPetProject } from './ServerPetProject'
import './PetEditorPage.css'

export function PetEditorPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  const cap = useQuery(shopQueries.capabilities(uid))
  return (
    <div className="pet-editor-shell">
      <ServerRail activeGuildId="shop" />
      <GlassPanel as="header" className="pet-editor-topbar">
        <Link to="/shop/collection" className="pet-editor-back-link">
          ← Коллекция
        </Link>
        <div className="pet-editor-title-group">
          <h1>Мастерская питомцев</h1>
          <span className="pet-editor-badge">32 × 36</span>
        </div>
        <TopBarActions />
      </GlassPanel>
      <GlassPanel className="pet-editor-main-panel">
        {cap.isPending ? (
          <p role="status" className="pet-editor-center-msg">
            Проверяем доступ…
          </p>
        ) : cap.isError ? (
          <div className="pet-editor-center-msg" role="alert">
            <p>Не удалось проверить доступ.</p>
            <Button onClick={() => void cap.refetch()}>Повторить</Button>
          </div>
        ) : cap.data?.manageShop ? (
          <PetEditorWorkspace key={uid} uid={uid} />
        ) : (
          <div className="pet-editor-center-msg">
            <h2>Доступ ограничен</h2>
            <p>Мастерская доступна администраторам магазина.</p>
            <Link to="/shop/collection" className="btn btn--primary btn--md">
              Смотреть персонажей
            </Link>
          </div>
        )}
      </GlassPanel>
    </div>
  )
}
/** Local autosave plus explicit revisioned server save and publication. */
export function PetEditorWorkspace({ uid }: { uid: string }) {
  const [initial] = useState(() => readDraft(uid))
  const [animations, setAnimations] = useState(
    () => initial.data?.animations ?? createDefaultAnimations(getSpeciesGrid('kitten')),
  )
  const [activeState, setActiveState] = useState<PetAnimationState>(initial.data?.activeState ?? 'idle')
  const [activeFrameIndex, setActiveFrameIndex] = useState(initial.data?.activeFrameIndex ?? 0)
  const [metadata, setMetadata] = useState<PetMetadata>(
    initial.data?.metadata ?? { name: '', description: '', price: 200, rarity: 'blue' },
  )
  const [fps, setFps] = useState(initial.data?.fps ?? 4)
  const [tool, setTool] = useState<DrawingTool>('pencil'),
    [color, setColor] = useState('#b8b4bd'),
    [showGrid, setShowGrid] = useState(true),
    [onion, setOnion] = useState(false),
    [playing, setPlaying] = useState(true)
  const [past, setPast] = useState<Grid[]>([]),
    [future, setFuture] = useState<Grid[]>([])
  const [selector, setSelector] = useState(false),
    [saving, setSaving] = useState(false),
    [notice, setNotice] = useState(initial.error)
  const [canStore, setCanStore] = useState(!initial.error)
  const input = useRef<HTMLInputElement>(null)
  const frames = animations[activeState],
    index = Math.min(activeFrameIndex, frames.length - 1),
    current = frames[index]?.grid ?? createEmptyGrid()
  const latest = useRef<PetDraft>({
    format: 'aura-pet-pixel-v1',
    fps,
    animations,
    metadata,
    activeState,
    activeFrameIndex: index,
  })
  latest.current = {
    format: 'aura-pet-pixel-v1',
    fps,
    animations,
    metadata,
    activeState,
    activeFrameIndex: index,
  }
  useEffect(() => {
    if (!canStore) return
    const draft: PetDraft = {
      format: 'aura-pet-pixel-v1',
      fps,
      animations,
      metadata,
      activeState,
      activeFrameIndex: index,
    }
    const timer = setTimeout(() => setNotice(writeDraft(uid, draft)), 500)
    return () => clearTimeout(timer)
  }, [uid, animations, metadata, fps, activeState, index, canStore])
  useEffect(() => {
    if (!canStore) return
    const flush = () => {
      writeDraft(uid, latest.current)
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [uid, canStore])
  const clearHistory = () => {
    setPast([])
    setFuture([])
  }
  const switchFrame = (state: PetAnimationState, frame: number) => {
    clearHistory()
    setActiveState(state)
    setActiveFrameIndex(frame)
  }
  const replaceGrid = (grid: Grid) =>
    setAnimations((all) => ({
      ...all,
      [activeState]: all[activeState].map((f, i) => (i === index ? { ...f, grid } : f)),
    }))
  const stroke = () => {
    if (tool === 'picker') return
    rememberGrid()
  }
  const rememberGrid = () => {
    setPast((v) => [...v.slice(-29), cloneGrid(current)])
    setFuture([])
  }
  const newFrame = (duplicate: boolean) => {
    if (frames.length >= MAX_FRAMES) return
    const next = { id: crypto.randomUUID(), grid: duplicate ? cloneGrid(current) : createEmptyGrid() }
    setAnimations((all) => ({
      ...all,
      [activeState]: [...all[activeState].slice(0, index + 1), next, ...all[activeState].slice(index + 1)],
    }))
    clearHistory()
    setActiveFrameIndex(index + 1)
  }
  const applyProject = (p: PetProject) => {
    setAnimations(p.animations)
    setMetadata(p.metadata)
    setFps(p.fps)
    switchFrame('idle', 0)
    setCanStore(true)
    setNotice('Проект открыт. Черновик сохраняется в этом аккаунте.')
  }
  return (
    <div className="pet-workspace">
      <div className="pet-workspace-intro">
        <p>
          Рисуй, собирай кадры и сохраняй проект. Undo относится к текущему кадру; при переключении история
          начинается заново.
        </p>
        <span>{canStore ? 'Автосохранение в этом браузере' : 'Автосохранение приостановлено'}</span>
      </div>
      {notice && (
        <p role="status" className="pet-warning-banner">
          {notice}
        </p>
      )}
      {!canStore && (
        <Button
          onClick={() => {
            setCanStore(true)
            setNotice('Новый черновик заменит повреждённую запись.')
          }}
        >
          Начать новый проект
        </Button>
      )}
      <div className="pet-workspace-body">
        <div className="pet-canvas-column">
          <AnimationTimeline
            activeState={activeState}
            onSelectState={(s) => switchFrame(s, 0)}
            frames={frames}
            activeFrameIndex={index}
            onSelectFrame={(i) => switchFrame(activeState, i)}
            onAddFrame={() => newFrame(false)}
            onDuplicateFrame={() => newFrame(true)}
            onDeleteFrame={(i) => {
              if (frames.length < 2) return
              setAnimations((all) => ({
                ...all,
                [activeState]: all[activeState].filter((_, at) => at !== i),
              }))
              switchFrame(activeState, Math.max(0, index - (i <= index ? 1 : 0)))
            }}
          />
          <PixelCanvas
            grid={current}
            previousFrameGrid={index ? (frames[index - 1]?.grid ?? null) : null}
            tool={tool}
            color={color}
            showGrid={showGrid}
            showOnionSkin={onion}
            onDrawPixels={(cells, fill) =>
              setAnimations((all) => {
                const old = all[activeState],
                  g = cloneGrid(old[index]?.grid ?? createEmptyGrid())
                for (const p of cells) {
                  const row = g[p.y]
                  if (row) row[p.x] = fill
                }
                return { ...all, [activeState]: old.map((f, i) => (i === index ? { ...f, grid: g } : f)) }
              })
            }
            onPickColor={(c) => {
              setColor(c)
              setTool('pencil')
            }}
            onStrokeStart={stroke}
            onStrokeEnd={() => {}}
          />
        </div>
        <DrawingPalette
          tool={tool}
          onSelectTool={setTool}
          color={color}
          onChangeColor={setColor}
          usedColors={getUsedColors(current)}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onUndo={() => {
            if (!past.length) return
            const last = past.at(-1)
            if (!last) return
            setPast((v) => v.slice(0, -1))
            setFuture((v) => [cloneGrid(current), ...v])
            replaceGrid(cloneGrid(last))
          }}
          onRedo={() => {
            const next = future[0]
            if (!next) return
            setFuture((v) => v.slice(1))
            setPast((v) => [...v, cloneGrid(current)])
            replaceGrid(cloneGrid(next))
          }}
          onClear={() => {
            rememberGrid()
            replaceGrid(createEmptyGrid())
          }}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
          showOnionSkin={onion}
          onToggleOnionSkin={() => setOnion((v) => !v)}
          frames={frames}
          fps={fps}
          onChangeFps={setFps}
          isPlaying={playing}
          onTogglePlay={() => setPlaying((v) => !v)}
        />
      </div>
      <ServerPetProject
        uid={uid}
        project={{ format: 'aura-pet-pixel-v1', fps, animations, metadata }}
        onLoad={applyProject}
      />
      <footer className="pet-bottom-bar surface-soft">
        <div className="pet-bottom-left">
          <Button variant="ghost" onClick={() => setSelector(true)}>
            Взять за основу
          </Button>
          <Button variant="ghost" onClick={() => input.current?.click()}>
            Открыть проект
          </Button>
        </div>
        <Button variant="primary" onClick={() => setSaving(true)}>
          Сохранить проект
        </Button>
      </footer>
      <input
        ref={input}
        hidden
        type="file"
        accept=".json,application/json"
        aria-label="Файл проекта питомца"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > 2_000_000) throw new Error('Проект слишком большой. Допустимо до 2 МБ.')
            applyProject(validateProject(JSON.parse(await file.text())))
          } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Не удалось открыть файл.')
          }
        }}
      />
      {selector && (
        <PetSelectorDialog
          onClose={() => setSelector(false)}
          onSelectGrid={(grid, name) => {
            setAnimations(createDefaultAnimations(grid))
            setMetadata((v) => ({ ...v, name }))
            switchFrame('idle', 0)
          }}
          onSelectProject={applyProject}
        />
      )}
      {saving && (
        <SavePetDialog
          previewGrid={animations.idle[0]?.grid ?? current}
          initialMetadata={metadata}
          onClose={() => setSaving(false)}
          onSave={(meta, download = true) => {
            const project: PetProject = { format: 'aura-pet-pixel-v1', fps, animations, metadata: meta }
            try {
              if (download) downloadProject(project)
              setMetadata(meta)
              setSaving(false)
              setNotice(
                download
                  ? 'Проект скачан. В файле сохранены все четыре состояния анимации.'
                  : 'Параметры сохранены в черновике. Теперь можно сохранить проект на сервере.',
              )
            } catch (error) {
              setNotice(error instanceof Error ? error.message : 'Не удалось сохранить файл.')
            }
          }}
        />
      )}
    </div>
  )
}
