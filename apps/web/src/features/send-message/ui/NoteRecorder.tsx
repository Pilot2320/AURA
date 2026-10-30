import { useEffect, useRef, useState } from 'react'
import { clock, type NoteKind, noteFileName } from '@/entities/message'
import { Button, toast } from '@/shared/ui'
import './NoteRecorder.css'

/** Голосовое — до 5 минут, кружок — до минуты (как в Telegram); на пределе отправляется само */
const LIMIT_SEC: Record<NoteKind, number> = { voice: 300, circle: 60 }

const FORMATS: Record<NoteKind, string[]> = {
  voice: ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'],
  circle: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
}

const pickFormat = (kind: NoteKind) =>
  FORMATS[kind].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ?? ''

const stopAll = (s: MediaStream | null) => {
  for (const t of s?.getTracks() ?? []) t.stop()
}

/**
 * Запись голосового или кружка вместо строки ввода: идёт сразу, «Отправить» — готово, корзина — передумали.
 * Голосовые загружаются как audio/*, кружки — как video/*.
 */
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
  const recorder = useRef<MediaRecorder | null>(null)
  const sendOnStop = useRef(false)
  const [sec, setSec] = useState(0)
  const [ready, setReady] = useState(false)
  // Колбэки — через ref: перерисовка композера не должна перезапускать запись
  const done = useRef({ onSend, onCancel })
  done.current = { onSend, onCancel }

  useEffect(() => {
    let stream: MediaStream | null = null
    let alive = true
    let timer = 0
    const chunks: Blob[] = []
    const audio = { echoCancellation: true, noiseSuppression: true }
    const video =
      kind === 'circle'
        ? { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 }, aspectRatio: 1 }
        : false

    // Камеру просим на следующем тике: эффект, отменённый сразу (двойной запуск в dev, быстрое «Отмена»), её не
    // трогает — иначе остановка первого потока гасит общий источник камеры и второй пишет пустоту
    const begin = window.setTimeout(() =>
      navigator.mediaDevices
        ?.getUserMedia({ audio, video })
        .then((s) => {
          if (!alive) return stopAll(s)
          stream = s
          if (preview.current) preview.current.srcObject = s
          const mimeType = pickFormat(kind)
          const rec = new MediaRecorder(s, {
            mimeType: mimeType || undefined,
            audioBitsPerSecond: 64_000,
            videoBitsPerSecond: kind === 'circle' ? 1_000_000 : undefined,
          })
          rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
          rec.onstop = () => {
            stopAll(stream)
            if (!sendOnStop.current) return
            // Камеру или микрофон отобрали посреди записи (отключили, заняла другая программа) — данных нет
            if (chunks.length === 0) {
              toast({
                tone: 'error',
                title: 'Запись не получилась',
                description: 'Попробуйте записать ещё раз.',
              })
              return done.current.onCancel()
            }
            const ext = (rec.mimeType || mimeType).includes('mp4') ? 'mp4' : 'webm'
            done.current.onSend(
              new File(chunks, noteFileName(kind, ext), {
                type: `${kind === 'voice' ? 'audio' : 'video'}/${ext}`,
              }),
            )
          }
          recorder.current = rec
          rec.start(1000)
          setReady(true)
          const started = Date.now()
          timer = window.setInterval(() => {
            const s = (Date.now() - started) / 1000
            setSec(s)
            if (s >= LIMIT_SEC[kind]) {
              sendOnStop.current = true
              rec.state !== 'inactive' && rec.stop()
            }
          }, 250)
        })
        .catch((err: unknown) => {
          const name = err instanceof DOMException ? err.name : ''
          toast({
            tone: 'error',
            title: kind === 'voice' ? 'Нет доступа к микрофону' : 'Нет доступа к камере',
            description:
              name === 'NotReadableError'
                ? 'Устройство занято другой программой.'
                : 'Разрешите его для сайта в настройках браузера.',
          })
          done.current.onCancel()
        }),
    )

    return () => {
      alive = false
      window.clearTimeout(begin)
      window.clearInterval(timer)
      const rec = recorder.current
      if (rec && rec.state !== 'inactive') rec.stop()
      else stopAll(stream)
    }
  }, [kind])

  const finish = (send: boolean) => {
    sendOnStop.current = send
    const rec = recorder.current
    if (rec && rec.state !== 'inactive') rec.stop()
    if (!send) onCancel()
  }

  return (
    <div className="noterec" data-kind={kind}>
      {kind === 'circle' && <video ref={preview} className="noterec__preview" autoPlay muted playsInline />}
      <Button
        size="sm"
        variant="ghost"
        icon="trash"
        aria-label="Отменить запись"
        onClick={() => finish(false)}
      />
      <span className="noterec__status" aria-live="polite">
        <i className="noterec__dot" aria-hidden="true" />
        {kind === 'voice' ? 'Голосовое' : 'Кружок'} · {clock(sec)}
        <small> / {clock(LIMIT_SEC[kind])}</small>
      </span>
      <Button
        size="sm"
        variant="primary"
        icon="send"
        aria-label="Отправить"
        disabled={!ready}
        onClick={() => finish(true)}
      />
    </div>
  )
}
