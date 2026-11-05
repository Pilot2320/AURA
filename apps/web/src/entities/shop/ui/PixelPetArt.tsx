import type { ItemDefinition } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useAppearance } from '@/features/appearance-settings/model'
import { validateProject } from '@/shared/lib/petProject'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { useElementVisible, usePageVisible } from '@/shared/lib/useVisibility'
import { pixelResources } from '../lib/pixelResources'
import type { PetMood } from './PetArt'

export function PixelPetArt({
  definition,
  animate,
  mood,
  grounded = false,
}: {
  definition: ItemDefinition
  animate: boolean
  mood: PetMood
  grounded?: boolean
}) {
  const resource = pixelResources(definition)
  const mode = useAppearance((s) => s.motion)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const visible = usePageVisible()
  const element = useRef<HTMLSpanElement>(null)
  const allowed = animate && mode !== 'reduced' && !(mode === 'system' && reduced)
  const inView = useElementVisible(element, allowed || grounded)
  const playing = allowed && visible && inView
  const canvas = useRef<HTMLCanvasElement>(null)
  const [painted, setPainted] = useState(false)
  const project = useQuery({
    queryKey: ['pet-publication', resource?.project],
    enabled: !!resource && visible && inView && (allowed || grounded),
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!resource) throw new Error('Рисунок недоступен.')
      const response = await fetch(resource.project, { signal, credentials: 'omit' })
      if (!response.ok) throw new Error('Не удалось загрузить рисунок.')
      const text = await response.text()
      if (text.length > 1_500_000) throw new Error('Рисунок слишком большой.')
      return validateProject(JSON.parse(text))
    },
  })
  const groundRow =
    project.data?.animations.idle[0]?.grid.findLastIndex((row) => row.some((color) => color !== null)) ?? 35
  const groundOffset = grounded && groundRow >= 0 ? ((35 - groundRow) / 36) * 100 : 0
  useEffect(() => {
    setPainted(false)
    const p = project.data,
      ctx = canvas.current?.getContext('2d')
    if (!playing || !p || !ctx) return
    const state =
      mood === 'voice' || mood === 'pet' ? 'voice' : mood === 'jump' || mood === 'land' ? 'walk' : 'idle'
    const frames = p.animations[state]
    let index = 0
    const draw = () => {
      const frame = frames[index++ % frames.length]
      if (!frame) return
      ctx.clearRect(0, 0, 32, 36)
      frame.grid.forEach((row, y) => {
        row.forEach((color, x) => {
          if (color) {
            ctx.fillStyle = color
            ctx.fillRect(x, y, 1, 1)
          }
        })
      })
      setPainted(true)
    }
    draw()
    if (frames.length === 1) return
    const timer = setInterval(draw, 1000 / p.fps)
    return () => clearInterval(timer)
  }, [project.data, playing, mood])
  if (!resource) return <span role="status">Рисунок недоступен</span>
  return (
    <span
      ref={element}
      className="pixel-pet-art"
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        height: '100%',
        translate: `0 ${groundOffset}%`,
        visibility: grounded && !project.data && !project.isError ? 'hidden' : undefined,
      }}
    >
      <img
        className="pet-art"
        src={resource.poster}
        alt=""
        loading="lazy"
        style={{ imageRendering: 'pixelated', opacity: playing && painted ? 0 : 1 }}
      />
      <canvas
        ref={canvas}
        className="pet-art"
        width={32}
        height={36}
        tabIndex={-1}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          imageRendering: 'pixelated',
          opacity: playing && painted ? 1 : 0,
        }}
      />
    </span>
  )
}
