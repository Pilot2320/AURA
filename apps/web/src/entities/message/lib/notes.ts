import type { Attachment } from '@aura/contracts'

/** Голосовое и кружок: обычное видео-вложение, отличие — в имени файла (media сохраняет его как есть) */
export type NoteKind = 'voice' | 'circle'

const PREFIX: Record<NoteKind, string> = { voice: 'aura-voice-', circle: 'aura-circle-' }

/**
 * Пока media не принимает audio/* (задача бэкенду), голосовое — webm/mp4 только со звуком под типом video/*:
 * это законный контейнер, браузер играет его как звук. Тип сообщения тоже не хранится — его несёт имя файла
 */
export function noteKindOf(a: Attachment): NoteKind | null {
  if (a.kind !== 'video') return null
  if (a.name.startsWith(PREFIX.voice)) return 'voice'
  if (a.name.startsWith(PREFIX.circle)) return 'circle'
  return null
}

export const noteFileName = (kind: NoteKind, ext: 'webm' | 'mp4') => `${PREFIX[kind]}${Date.now()}.${ext}`
