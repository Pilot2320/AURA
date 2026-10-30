import { describe, expect, it } from 'vitest'
import { pickRecordingFormat, recordingFile } from './recording'

describe('формат голосовых и кружков', () => {
  it('предпочитает MP4, а без него выбирает VP8 вместо VP9', () => {
    expect(pickRecordingFormat('circle', () => true)).toBe('video/mp4')
    expect(pickRecordingFormat('circle', (type) => type.includes('webm'))).toBe('video/webm;codecs=vp8,opus')
    expect(pickRecordingFormat('voice', (type) => type.includes('webm'))).toBe('audio/webm;codecs=opus')
    expect(pickRecordingFormat('circle', () => false)).toBeUndefined()
  })

  it('сохраняет настоящий MP4 от Safari, включая тип из последнего непустого чанка', () => {
    const file = recordingFile(
      'circle',
      [new Blob([]), new Blob(['video'], { type: 'video/mp4;codecs=avc1.42E01E' })],
      'video/webm',
    )
    expect(file.type).toBe('video/mp4')
    expect(file.name).toMatch(/^aura-circle-.*\.mp4$/)
    expect(file.size).toBe(5)
  })

  it('не подменяет контейнер, если браузер выбрал формат сам', () => {
    expect(recordingFile('voice', [new Blob(['audio'])], 'audio/mp4').type).toBe('audio/mp4')
    expect(() => recordingFile('circle', [new Blob(['unknown'])], '')).toThrow('формат')
  })

  it('не отправляет пустую запись и аудио вместо кружка', () => {
    expect(() => recordingFile('circle', [], 'video/mp4')).toThrow('пустой')
    expect(() => recordingFile('circle', [new Blob(['audio'])], 'audio/mp4')).toThrow('видео')
  })
})
