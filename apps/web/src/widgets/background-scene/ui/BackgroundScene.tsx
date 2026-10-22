import type { CSSProperties } from 'react'
import { defaultScene, type Scene, type SceneShape } from '../model/scene'
import './BackgroundScene.css'

const layerOrder = { far: 0, mid: 1, near: 2 } as const

/** Цвета идут через --ca / --cb: это зарегистрированные свойства, поэтому при смене сцены они плавно перетекают */
function shapeFill({ facet }: SceneShape) {
  return facet === undefined
    ? 'linear-gradient(160deg, var(--ca), var(--cb))'
    : `linear-gradient(${facet}deg, var(--ca) 0 50%, var(--cb) 50% 100%)`
}

function shapeStyle(s: SceneShape): CSSProperties {
  const d = s.drift
  return {
    left: s.x,
    top: s.y,
    background: shapeFill(s),
    '--ca': s.colors[0],
    '--cb': s.colors[1],
    '--s': s.size ?? 1,
    '--r0': `${s.rotate ?? 0}deg`,
    '--dx': `${d?.x ?? 0}px`,
    '--dy': `${d?.y ?? 0}px`,
    '--dr': `${d?.rotate ?? 0}deg`,
    '--dur': `${d?.duration ?? 30}s`,
    '--delay': `${d?.delay ?? 0}s`,
  } as CSSProperties
}

/**
 * drift — фигуры медленно плывут. Внутри приложения выключено: пока под стеклом что-то движется, GPU каждый кадр
 * заново размывает фон под каждой панелью (на телефоне — лаги, 120 к/с недостижимы). Смена сцены всё равно перетекает.
 */
export function BackgroundScene({ scene = defaultScene, drift = true }: { scene?: Scene; drift?: boolean }) {
  // Порядок в DOM = порядок отрисовки: дальний план всегда под ближним
  const shapes = scene.shapes
    .map((shape, index) => ({ shape, index }))
    .sort((a, b) => layerOrder[a.shape.layer] - layerOrder[b.shape.layer])

  return (
    <div className="scene" data-still={drift ? undefined : true} aria-hidden="true">
      {scene.stripes.map((s, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: полосы одной сцены перетекают в полосы другой по порядку
          key={i}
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
