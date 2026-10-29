import type { Attachment } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { noteFileName, noteKindOf } from './notes'

const video = (name: string): Attachment => ({
  kind: 'video',
  fileId: 'f',
  name,
  url: '/f',
  sizeBytes: 1,
  contentType: 'video/webm',
})

describe('noteKindOf', () => {
  it('узнаёт голосовое и кружок по имени файла', () => {
    expect(noteKindOf(video(noteFileName('voice', 'webm')))).toBe('voice')
    expect(noteKindOf(video(noteFileName('circle', 'mp4')))).toBe('circle')
  })
  it('обычное видео и картинка — не заметки', () => {
    expect(noteKindOf(video('clip.webm'))).toBeNull()
    expect(noteKindOf({ ...video('aura-voice-1.webm'), kind: 'image' } as Attachment)).toBeNull()
  })
})
