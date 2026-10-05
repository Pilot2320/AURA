import type { CSSProperties } from 'react'
import { defaultScene, type Scene, type SceneShape } from '../model/scene'
import './BackgroundScene.css'

const layerOrder = { far: 0, mid: 1, near: 2 } as const

function shapeFill({ colors: [a, b], facet }: SceneShape) {
  return facet === undefined
    ? `linear-gradient(160deg, ${a}, ${b})`
    : `linear-gradient(${facet}deg, ${a} 0 50%, ${b} 50% 100%)`
}

function shapeStyle(s: SceneShape): CSSProperties {
  const d = s.drift
  return {
    left: s.x,
    top: s.y,
    background: shapeFill(s),
    '--s': s.size ?? 1,
    '--r0': `${s.rotate ?? 0}deg`,
    '--dx': `${d?.x ?? 0}px`,
    '--dy': `${d?.y ?? 0}px`,
    '--dr': `${d?.rotate ?? 0}deg`,
    '--dur': `${d?.duration ?? 30}s`,
    '--delay': `${d?.delay ?? 0}s`,
  } as CSSProperties
}

export function BackgroundScene({ scene = defaultScene }: { scene?: Scene }) {
  // Порядок в DOM = порядок отрисовки: дальний план всегда под ближним
  const shapes = scene.shapes
    .map((shape, index) => ({ shape, index }))
    .sort((a, b) => layerOrder[a.shape.layer] - layerOrder[b.shape.layer])

  return (
    <div className="scene" aria-hidden="true">
      {scene.stripes.map((s) => (
        <div
          key={s.top}
          className="scene__band"
          style={{
            top: s.top,
            height: s.height,
            opacity: s.opacity ?? 1,
            rotate: `${s.angle ?? -35}deg`,
          }}
        />
      ))}
      {shapes.map(({ shape, index }) => (
        <span
          key={index}
          className={`scene__shape scene__shape--${shape.kind} scene__shape--${shape.layer}`}
          style={shapeStyle(shape)}
        />
      ))}
      <div className="scene__vignette" />
    </div>
  )
}
