import { shopRarities } from '@aura/contracts'
import { ANIMATION_STATES, type PetAnimationData, type PetAnimationState, type PetMetadata } from './types'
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
const key = (uid: string) => `aura-pet-editor-v2:${uid}`
export function readDraft(uid: string): { data: PetDraft | null; error: string } {
  try {
    const raw = localStorage.getItem(key(uid))
    if (!raw) return { data: null, error: '' }
    const v = JSON.parse(raw) as PetDraft
    validateProject(v)
    if (
      !ANIMATION_STATES.includes(v.activeState) ||
      !Number.isInteger(v.activeFrameIndex) ||
      v.activeFrameIndex < 0 ||
      v.activeFrameIndex >= v.animations[v.activeState].length
    )
      throw new Error()
    return { data: v, error: '' }
  } catch {
    return {
      data: null,
      error: 'Не удалось прочитать черновик. Он сохранён в браузере; загрузи файл проекта или начни новый.',
    }
  }
}
export function writeDraft(uid: string, draft: PetDraft) {
  try {
    validateProject(draft)
    localStorage.setItem(key(uid), JSON.stringify(draft))
    return ''
  } catch {
    return 'Не удалось сохранить черновик в браузере. Скачай проект, чтобы не потерять рисунок.'
  }
}
export function downloadProject(project: PetProject) {
  validateProject(project)
  const url = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${
    project.metadata.name
      .trim()
      .replace(/[\\/:*?"<>|]/g, '-')
      .slice(0, 80) || 'aura-pet'
  }.aura-pet.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function strokeLine(from: { x: number; y: number }, to: { x: number; y: number }) {
  const count = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)),
    cells = []
  for (let i = 0; i <= count; i++) {
    const u = count ? i / count : 0
    cells.push({ x: Math.round(from.x + (to.x - from.x) * u), y: Math.round(from.y + (to.y - from.y) * u) })
  }
  return cells
}
