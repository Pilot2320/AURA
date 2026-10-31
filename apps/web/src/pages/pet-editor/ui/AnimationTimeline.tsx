import { gridToLayers } from '../model/helpers'
import { ANIMATION_STATES, type AnimationFrame, type PetAnimationState, stateMeta } from '../model/types'

interface AnimationTimelineProps {
  activeState: PetAnimationState
  onSelectState: (state: PetAnimationState) => void
  frames: AnimationFrame[]
  activeFrameIndex: number
  onSelectFrame: (index: number) => void
  onAddFrame: () => void
  onDuplicateFrame: () => void
  onDeleteFrame: (index: number) => void
}

export function AnimationTimeline({
  activeState,
  onSelectState,
  frames,
  activeFrameIndex,
  onSelectFrame,
  onAddFrame,
  onDuplicateFrame,
  onDeleteFrame,
}: AnimationTimelineProps) {
  return (
    <div className="pet-timeline-container surface-soft">
      {/* 1. State Tabs */}
      <div className="pet-state-tabs">
        {ANIMATION_STATES.map((st) => {
          const meta = stateMeta[st]
          const isActive = activeState === st
          return (
            <button
              key={st}
              type="button"
              className={`pet-state-tab ${isActive ? 'pet-state-tab--active' : ''}`}
              onClick={() => onSelectState(st)}
              title={meta.desc}
            >
              <span className="pet-state-icon">{meta.icon}</span>
              <span className="pet-state-label">{meta.label}</span>
            </button>
          )
        })}
      </div>

      {/* 2. Frame Strip */}
      <div className="pet-frame-strip-wrap">
        <div className="pet-frame-strip">
          {frames.map((frame, index) => {
            const isCurrent = activeFrameIndex === index
            return (
              <button
                type="button"
                key={frame.id}
                className={`pet-frame-card ${isCurrent ? 'pet-frame-card--active' : ''}`}
                onClick={() => onSelectFrame(index)}
                aria-label={`Кадр ${index + 1}`}
              >
                <div className="pet-frame-thumb-box">
                  <svg
                    viewBox="0 0 32 36"
                    className="pet-frame-thumb-svg"
                    aria-hidden="true"
                    shapeRendering="crispEdges"
                    style={{ width: '100%', height: '100%' }}
                  >
                    {gridToLayers(frame.grid).map((layer) => (
                      <path key={layer.fill} d={layer.d} fill={layer.fill} />
                    ))}
                  </svg>
                </div>

                <div className="pet-frame-footer">
                  <span className="pet-frame-idx">Кадр {index + 1}</span>
                  {frames.length > 1 && (
                    <button
                      type="button"
                      className="pet-frame-del-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteFrame(index)
                      }}
                      title="Удалить кадр"
                    >
                      ×
                    </button>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Frame Action Buttons */}
        <div className="pet-frame-actions">
          <button
            type="button"
            className="pet-action-btn pet-action-btn--primary"
            onClick={onAddFrame}
            title="Создать следующий кадр на основе текущего"
          >
            + Новый кадр
          </button>
          <button
            type="button"
            className="pet-action-btn"
            onClick={onDuplicateFrame}
            title="Дублировать текущий кадр"
          >
            📋 Копия
          </button>
        </div>
      </div>
    </div>
  )
}
