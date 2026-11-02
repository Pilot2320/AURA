import { ANIMATION_STATES, type PetDraft, type PetProject, validateProject } from '@/shared/lib/petProject'

export type { PetDraft, PetProject } from '@/shared/lib/petProject'
export { MAX_FRAMES, validateProject } from '@/shared/lib/petProject'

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
