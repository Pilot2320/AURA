import type { Attachment } from '@aura/contracts'

/** Тип записи хранится в note; старые сообщения распознаются по имени файла. */
export type NoteKind = 'voice' | 'circle'

const PREFIX: Record<NoteKind, string> = { voice: 'aura-voice-', circle: 'aura-circle-' }

/**
 * Обратная совместимость с голосовыми, ранее загруженными как video/*.
 */
export function noteKindOf(a: Attachment): NoteKind | null {
  if (a.kind !== 'video' && a.kind !== 'audio') return null
  if (a.note) return a.note
  if (a.kind === 'audio') return 'voice'
  if (a.name.startsWith(PREFIX.voice)) return 'voice'
  if (a.name.startsWith(PREFIX.circle)) return 'circle'
  return null
}

export const noteFileName = (kind: NoteKind, ext: 'webm' | 'mp4') => `${PREFIX[kind]}${Date.now()}.${ext}`
