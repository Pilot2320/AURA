import { useEffect, useRef, useState } from 'react'
import { clock, type NoteKind } from '@/entities/message'
import { mirrorLocalCamera } from '@/shared/lib/cameraPreview'
import { Button, toast } from '@/shared/ui'
import { pickRecordingFormat, preparePreview, recordingFile } from '../model/recording'
import './NoteRecorder.css'

const LIMIT_SEC: Record<NoteKind, number> = { voice: 300, circle: 60 }
const stopAll = (stream: MediaStream | null) => {
  for (const track of stream?.getTracks() ?? []) track.stop()
}

/** Запись отправляется только после финального чанка и только один раз. */
export function NoteRecorder({
  kind,
  onSend,
  onCancel,
}: {
  kind: NoteKind
  onSend: (file: File) => void
  onCancel: () => void
}) {
  const preview = useRef<HTMLVideoElement>(null)
  const stop = useRef<(send: boolean) => void>(() => undefined)
  const [sec, setSec] = useState(0)
  const [mirrored, setMirrored] = useState(false)
  const [phase, setPhase] = useState<'starting' | 'recording' | 'stopping'>('starting')
  const done = useRef({ onSend, onCancel })
  done.current = { onSend, onCancel }

  useEffect(() => {
    let stream: MediaStream | null = null
    let recorder: MediaRecorder | null = null
    let alive = true
    let stopping = false
    let sendRequested = false
    let delivered = false
    let timer = 0
    const abort = new AbortController()
    const chunks: Blob[] = []
    const clearTimer = () => window.clearInterval(timer)
    const fail = (description: string) => {
      if (!alive || delivered) return
      delivered = true
      sendRequested = false
      clearTimer()
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      stopAll(stream)
      toast({ tone: 'error', title: 'Запись не получилась', description })
      done.current.onCancel()
    }
    stop.current = (send) => {
      if (!alive || stopping || delivered) return
      if (send && recorder?.state !== 'recording') return
      stopping = true
      sendRequested = send
      clearTimer()
      if (send) setPhase('stopping')
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      if (!send) done.current.onCancel()
    }
    const interrupted = () => fail('Камера или микрофон отключились. Нужна новая запись.')
    const onHidden = () => {
      if (document.hidden && recorder?.state === 'recording') {
        fail('Запись прервана при сворачивании приложения. Нужна новая запись.')
      }
    }
    const begin = window.setTimeout(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          throw new Error('Запись недоступна в этом браузере. Поддерживаются Safari и Chrome.')
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video:
            kind === 'circle'
              ? {
                  facingMode: 'user',
                  width: { ideal: 480 },
                  height: { ideal: 480 },
                  aspectRatio: { ideal: 1 },
                  frameRate: { ideal: 24, max: 30 },
                }
              : false,
        })
        if (!alive) return stopAll(stream)
        if (kind === 'circle') {
          const video = preview.current
          const track = stream.getVideoTracks().find((item) => item.readyState === 'live')
          if (!video || !track) {
            throw new Error('Камера не передаёт изображение. Можно повторить попытку.')
          }
          setMirrored(mirrorLocalCamera(track))
          await preparePreview(video, stream, abort.signal)
        }
        if (!alive) return stopAll(stream)
        const mimeType = pickRecordingFormat(kind, (type) => MediaRecorder.isTypeSupported(type))
        const rec = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          audioBitsPerSecond: 64_000,
          ...(kind === 'circle' ? { videoBitsPerSecond: 1_000_000 } : {}),
        })
        recorder = rec
        rec.ondataavailable = (event) => {
          if (event.data.size) chunks.push(event.data)
        }
        rec.onerror = () => fail('Браузер прервал запись. Нужна новая запись.')
        rec.onstop = () => {
          clearTimer()
          stopAll(stream)
          if (!alive || !sendRequested || delivered) return
          try {
            const file = recordingFile(kind, chunks, rec.mimeType || mimeType || '')
            delivered = true
            done.current.onSend(file)
          } catch (error) {
            fail(error instanceof Error ? error.message : 'Нужна новая запись.')
          }
        }
        for (const track of stream.getTracks()) track.addEventListener('ended', interrupted)
        document.addEventListener('visibilitychange', onHidden)
        rec.start(1000)
        setPhase('recording')
        const started = Date.now()
        timer = window.setInterval(() => {
          const seconds = (Date.now() - started) / 1000
          setSec(seconds)
          if (seconds >= LIMIT_SEC[kind]) stop.current(true)
        }, 250)
      } catch (error) {
        if (!alive) return
        const permission = error instanceof DOMException && error.name === 'NotAllowedError'
        const occupied = error instanceof DOMException && error.name === 'NotReadableError'
        fail(
          permission
            ? 'Для записи нужен доступ к камере и микрофону в настройках браузера.'
            : occupied
              ? 'Камера или микрофон заняты другим приложением. Запись доступна после их освобождения.'
              : error instanceof Error
                ? error.message
                : 'Не удалось подключить камеру или микрофон.',
        )
      }
    })
    return () => {
      alive = false
      sendRequested = false
      abort.abort()
      window.clearTimeout(begin)
      clearTimer()
      document.removeEventListener('visibilitychange', onHidden)
      for (const track of stream?.getTracks() ?? []) track.removeEventListener('ended', interrupted)
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      stopAll(stream)
    }
  }, [kind])

  return (
    <div className="noterec" data-kind={kind} aria-busy={phase !== 'recording'}>
      {kind === 'circle' && (
        <video
          ref={preview}
          className="noterec__preview"
          data-mirrored={mirrored || undefined}
          autoPlay
          muted
          playsInline
        />
      )}
      <Button
        size="sm"
        variant="ghost"
        icon="trash"
        aria-label="Отменить запись"
        disabled={phase === 'stopping'}
        onClick={() => stop.current(false)}
      />
      <span className="noterec__status" role="status">
        {phase === 'recording' && <i className="noterec__dot" aria-hidden="true" />}
        <span className="noterec__label">
          {phase === 'starting' ? 'Подключаем…' : kind === 'voice' ? 'Голосовое' : 'Кружок'}
        </span>
        <span>{clock(sec)}</span>
        <small> / {clock(LIMIT_SEC[kind])}</small>
      </span>
      <Button
        size="sm"
        variant="primary"
        icon="send"
        aria-label="Отправить запись"
        disabled={phase !== 'recording' || sec < 1}
        title={sec < 1 ? 'Минимальная длительность — 1 секунда' : undefined}
        loading={phase === 'stopping'}
        onClick={() => stop.current(true)}
      />
    </div>
  )
}
