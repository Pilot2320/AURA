import { useQuery } from '@tanstack/react-query'
import { type Ref, useEffect, useRef, useState } from 'react'
import { type CollectionSkin, collectionUrl } from '../lib/collectionAssets'
import {
  type CollectionAction,
  type Particle,
  type PixelPath,
  poseAt,
  validCollectionRig,
} from '../lib/collectionRig'
import type { PetMood } from './PetArt'
import './CollectionPetArt.css'

const Paths = ({ paths }: { paths: PixelPath[] }) =>
  paths.map((p) => <path key={`${p.fill}-${p.d}`} fill={p.fill} d={p.d} />)
function EffectShape({ p, motif }: { p: Particle; motif: string }) {
  const s = p.size
  if (['bolt', 'crystal', 'stone'].includes(motif))
    return (
      <path
        fill={p.color}
        d={
          motif === 'bolt'
            ? `M0 ${-2 * s}L${-s} 0H0L${-0.4 * s} ${2 * s} ${s} 0H0Z`
            : `M0 ${-s}L${s} 0 0 ${s} ${-s} 0Z`
        }
      />
    )
  if (['leaf', 'petal', 'silk', 'ribbon'].includes(motif))
    return <path fill={p.color} d={`M${-s} ${s}Q${-2 * s} ${-s} ${s} ${-s}Q${2 * s} ${s} ${-s} ${s}`} />
  return <circle r={s} fill="none" stroke={p.color} strokeWidth=".5" />
}
export function CollectionPetArt({
  skin,
  mood = 'idle',
  reaction = 0,
  eyesRef,
}: {
  skin: CollectionSkin
  mood?: PetMood
  reaction?: number
  eyesRef?: Ref<SVGGElement>
}) {
  const id = skin.id
  const query = useQuery({
    queryKey: ['pet-art', id],
    queryFn: async ({ signal }) => {
      const response = await fetch(collectionUrl(skin, 'render.json'), { signal, credentials: 'omit' })
      if (!response.ok) throw new Error('Не удалось загрузить персонажа.')
      const text = await response.text()
      if (text.length > 100_000) throw new Error('Рисунок слишком большой.')
      return validCollectionRig(JSON.parse(text))
    },
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  })
  const groups = useRef<Record<string, SVGGElement | null>>({})
  const fx = useRef<(SVGGElement | null)[]>([])
  const frame = useRef(0)
  const [action, setAction] = useState<CollectionAction | null>(null)
  const data = query.data
  const currentReaction = useRef(reaction)
  currentReaction.current = reaction
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  useEffect(() => {
    if (!data || mood === 'idle') return
    const next: CollectionAction = mood === 'jump' || mood === 'land' ? mood : 'pet'
    const motion = data.motion.actions[next],
      rig = data.rig
    cancelAnimationFrame(frame.current)
    setAction(next)
    const start = performance.now()
    const put = (name: string, transform: string) =>
      groups.current[name]?.setAttribute('transform', transform)
    const turn = (name: string, angle: number, pivot: number[]) =>
      put(name, `rotate(${angle} ${pivot[0]} ${pivot[1]})`)
    const tick = (now: number) => {
      if (currentReaction.current !== reaction) return
      const time = Math.min((now - start) / 1000, motion.duration)
      const [x = 0, y = 0, sx = 1, sy = 1, roll = 0, head = 0, earL = 0, earR = 0, tail = 0, wing = 0] =
        poseAt(motion.keyframes, time)
      put('mover', `translate(${x} ${y}) rotate(${roll} 80 104)`)
      put('squash', `scale(${sx} ${sy})`)
      turn('head', head, rig.headPivot)
      turn('leftEar', earL, rig.earPivots[0])
      turn('rightEar', earR, rig.earPivots[1])
      turn('tail', tail, rig.tailPivot)
      turn('leftWing', wing, rig.wingPivots[0])
      turn('rightWing', -wing, rig.wingPivots[1])
      motion.particles.forEach((p, i) => {
        const age = time - p.delay,
          u = age / p.life,
          n = fx.current[i]
        n?.setAttribute('opacity', String(u >= 0 && u <= 1 ? (1 - u) * 0.88 : 0))
        n?.setAttribute(
          'transform',
          `translate(${p.x + p.vx * age} ${p.y + p.vy * age + 0.5 * p.gravity * age * age}) rotate(${p.rotation + age * 45})`,
        )
      })
      if (time < motion.duration) frame.current = requestAnimationFrame(tick)
      else {
        for (const n of Object.values(groups.current)) n?.removeAttribute('transform')
        setAction(null)
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [data, mood, reaction])
  if (!data)
    return (
      <img
        className="pet-art collection-pet-art"
        data-species={skin.species}
        data-pixel-art="true"
        src={collectionUrl(skin, 'portrait.png')}
        alt=""
        data-art-error={query.isError || undefined}
      />
    )
  const r = data.rig
  const ref = (name: string) => (node: SVGGElement | null) => {
    groups.current[name] = node
  }
  return (
    <svg
      className="pet-art collection-pet-art"
      viewBox="0 0 160 130"
      aria-hidden="true"
      data-collection-skin={id}
      data-species={skin.species}
      data-pixel-art="true"
      data-action={action ?? 'idle'}
    >
      <ellipse cx="80" cy="106" rx="19" ry="3" fill="#000" opacity=".15" />
      <g className="pet-art__body">
        <g ref={ref('mover')}>
          <g
            transform={`translate(80 104) scale(${r.displayScale}) translate(${-r.anchor[0]} ${-r.anchor[1]})`}
          >
            <g transform={`translate(${r.anchor.join(' ')})`}>
              <g ref={ref('squash')}>
                <g transform={`translate(${-r.anchor[0]} ${-r.anchor[1]})`}>
                  <g ref={ref('tail')}>
                    <Paths paths={r.layers.tail} />
                  </g>
                  <g ref={ref('leftWing')}>
                    <Paths paths={r.layers.leftWing} />
                  </g>
                  <g ref={ref('rightWing')}>
                    <Paths paths={r.layers.rightWing} />
                  </g>
                  <Paths paths={r.layers.body} />
                  <g ref={ref('head')}>
                    <g ref={eyesRef}>
                      <Paths paths={r.layers.head} />
                      <g ref={ref('leftEar')}>
                        <Paths paths={r.layers.leftEar} />
                      </g>
                      <g ref={ref('rightEar')}>
                        <Paths paths={r.layers.rightEar} />
                      </g>
                      {mood === 'pet' && <Paths paths={r.closedEyes} />}
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
      {action &&
        data.motion.actions[action].particles.map((p, i) => (
          <g
            key={p.id}
            ref={(n) => {
              fx.current[i] = n
            }}
            opacity="0"
          >
            <EffectShape p={p} motif={data.motion.actions[action].motif} />
          </g>
        ))}
    </svg>
  )
}
