import { Button, Icon } from '@/shared/ui'
import { MAX_FRAMES } from '../model/project'
import { ANIMATION_STATES, type AnimationFrame, type PetAnimationState, stateMeta } from '../model/types'
import { GridPreview } from './GridPreview'
export function AnimationTimeline({
  activeState,
  onSelectState,
  frames,
  activeFrameIndex,
  onSelectFrame,
  onAddFrame,
  onDuplicateFrame,
  onDeleteFrame,
}: {
  activeState: PetAnimationState
  onSelectState: (s: PetAnimationState) => void
  frames: AnimationFrame[]
  activeFrameIndex: number
  onSelectFrame: (i: number) => void
  onAddFrame: () => void
  onDuplicateFrame: () => void
  onDeleteFrame: (i: number) => void
}) {
  return (
    <div className="pet-timeline-container surface-soft">
      <div className="pet-state-tabs" role="tablist" aria-label="Состояние анимации">
        {ANIMATION_STATES.map((s) => (
          <button
            type="button"
            key={s}
            role="tab"
            aria-selected={s === activeState}
            className={`pet-state-tab ${s === activeState ? 'pet-state-tab--active' : ''}`}
            onClick={() => onSelectState(s)}
          >
            {stateMeta[s].label}
          </button>
        ))}
      </div>
      <div className="pet-frame-list">
        {frames.map((f, i) => (
          <div
            className={`pet-frame-card ${i === activeFrameIndex ? 'pet-frame-card--active' : ''}`}
            key={f.id}
          >
            <button
              type="button"
              className="pet-frame-select"
              aria-label={`Кадр ${i + 1}`}
              aria-pressed={i === activeFrameIndex}
              onClick={() => onSelectFrame(i)}
            >
              <GridPreview grid={f.grid} />
              <span>Кадр {i + 1}</span>
            </button>
            <button
              type="button"
              className="pet-frame-del-btn"
              aria-label={`Удалить кадр ${i + 1}`}
              disabled={frames.length === 1}
              onClick={() => onDeleteFrame(i)}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
      <div className="pet-frame-actions">
        <Button size="sm" disabled={frames.length >= MAX_FRAMES} onClick={onAddFrame}>
          Новый кадр
        </Button>
        <Button size="sm" disabled={frames.length >= MAX_FRAMES} onClick={onDuplicateFrame}>
          Дублировать кадр
        </Button>
        <span>
          {frames.length} / {MAX_FRAMES}
        </span>
      </div>
    </div>
  )
}
