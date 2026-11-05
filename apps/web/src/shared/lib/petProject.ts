import type { ShopRarity } from '@aura/contracts'
import { shopRarities } from '@aura/contracts'

export const GRID_WIDTH = 32
export const GRID_HEIGHT = 36

export type Grid = (string | null)[][]

export const ANIMATION_STATES = ['idle', 'walk', 'voice', 'sleep'] as const
export type PetAnimationState = (typeof ANIMATION_STATES)[number]

export const stateMeta: Record<PetAnimationState, { label: string; icon: string; desc: string }> = {
  idle: { label: 'Покой', icon: '🐾', desc: 'Базовое состояние ожидания' },
  walk: { label: 'Движение', icon: '🏃', desc: 'Анимация ходьбы или парения' },
  voice: { label: 'Голос / Радость', icon: '💖', desc: 'Реакция на клик или разговор' },
  sleep: { label: 'Сон', icon: '💤', desc: 'Отдых при долгом бездействии' },
}

export interface AnimationFrame {
  id: string
  grid: Grid
}

export type PetAnimationData = Record<PetAnimationState, AnimationFrame[]>

export type DrawingTool = 'pencil' | 'eraser' | 'picker'

export interface PetMetadata {
  name: string
  description: string
  rarity: ShopRarity
  price: number
  sound_key?: string
}

export const MAX_FRAMES = 24
export interface PetProject {
  format: 'aura-pet-pixel-v1'
  fps: number
  animations: PetAnimationData
  metadata: PetMetadata
}
export interface PetDraft extends PetProject {
  activeState: PetAnimationState
  activeFrameIndex: number
}
export function validateProject(value: unknown): PetProject {
  const v = value as PetProject
  if (
    v?.format !== 'aura-pet-pixel-v1' ||
    !Number.isInteger(v.fps) ||
    v.fps < 1 ||
    v.fps > 12 ||
    !v.metadata ||
    typeof v.metadata.name !== 'string' ||
    v.metadata.name.length > 100 ||
    typeof v.metadata.description !== 'string' ||
    v.metadata.description.length > 500 ||
    !shopRarities.includes(v.metadata.rarity) ||
    !Number.isSafeInteger(v.metadata.price) ||
    v.metadata.price < 1 ||
    v.metadata.price > 1_000_000 ||
    !v.animations
  )
    throw new Error('Файл не похож на проект питомца AURA.')
  for (const state of ANIMATION_STATES) {
    const frames = v.animations[state]
    if (
      !Array.isArray(frames) ||
      !frames.length ||
      frames.length > MAX_FRAMES ||
      new Set(frames.map((f) => f?.id)).size !== frames.length ||
      frames.some(
        (f) =>
          !f ||
          typeof f.id !== 'string' ||
          !f.id.length ||
          f.id.length > 100 ||
          !Array.isArray(f.grid) ||
          f.grid.length !== 36 ||
          f.grid.some(
            (row) =>
              !Array.isArray(row) ||
              row.length !== 32 ||
              row.some((c) => c !== null && (typeof c !== 'string' || !/^#[a-f\d]{6}$/i.test(c))),
          ),
      )
    )
      throw new Error(`Некорректные кадры «${state}». Нужна сетка 32 × 36 и до ${MAX_FRAMES} кадров.`)
  }
  return v
}

/** Strip editor-only properties before sending the strict server schema. */
export function canonicalProject(value: unknown): PetProject {
  const p = validateProject(value)
  const project: PetProject = {
    format: 'aura-pet-pixel-v1',
    fps: p.fps,
    metadata: {
      name: p.metadata.name.trim(),
      description: p.metadata.description,
      rarity: p.metadata.rarity,
      price: p.metadata.price,
    },
    animations: Object.fromEntries(
      ANIMATION_STATES.map((state) => [
        state,
        p.animations[state].map((f) => ({ id: f.id, grid: f.grid.map((row) => [...row]) })),
      ]),
    ) as PetAnimationData,
  }
  if (!project.metadata.name || new TextEncoder().encode(JSON.stringify(project)).length > 1_500_000)
    throw new Error('Нужно имя питомца. Максимальный размер проекта — 1,5 МБ.')
  return project
}
