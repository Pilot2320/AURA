import { type NoteKind, noteFileName } from '@/entities/message/lib/notes'

/** MP4/H.264 совместим со старыми iPhone; VP8 легче для телефона, чем VP9. */
const FORMATS: Record<NoteKind, string[]> = {
  voice: ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'],
  circle: ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'],
}

export const pickRecordingFormat = (kind: NoteKind, supports: (type: string) => boolean) =>
  FORMATS[kind].find(supports)

/** Тип и расширение берём у настоящей записи, а не переименовываем неизвестный контейнер в WebM. */
export function recordingFile(kind: NoteKind, chunks: Blob[], fallbackType: string): File {
  const type = (chunks.find((chunk) => chunk.size > 0 && chunk.type)?.type || fallbackType)
    .split(';')[0]
    ?.trim()
    .toLowerCase()
  if (!type || !/^(audio|video)\/(mp4|webm)$/.test(type)) {
    throw new Error('Браузер не смог выбрать совместимый формат записи.')
  }
  if (kind === 'circle' && !type.startsWith('video/')) {
    throw new Error('Камера не записала видео. Можно повторить попытку.')
  }
  const file = new File(chunks, noteFileName(kind, type.endsWith('/mp4') ? 'mp4' : 'webm'), { type })
  if (!file.size) throw new Error('Запись получилась пустой. Можно повторить попытку.')
  return file
}

/** Safari должен начать показывать кадры до старта MediaRecorder. */
export async function preparePreview(video: HTMLVideoElement, stream: MediaStream, signal: AbortSignal) {
  video.muted = true
  video.playsInline = true
  video.setAttribute('muted', '')
  video.srcObject = stream
  await video.play()
  if (signal.aborted) throw new DOMException('Запись отменена', 'AbortError')
  if (video.readyState >= 2 && video.videoWidth > 0) return
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('loadeddata', ready)
      signal.removeEventListener('abort', abort)
    }
    const ready = () => {
      if (video.readyState < 2 || !video.videoWidth) return
      cleanup()
      resolve()
    }
    const abort = () => {
      cleanup()
      reject(new DOMException('Запись отменена', 'AbortError'))
    }
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error('Камера не передаёт изображение. Можно повторить попытку.'))
    }, 10_000)
    video.addEventListener('loadeddata', ready)
    signal.addEventListener('abort', abort, { once: true })
    ready()
  })
}
