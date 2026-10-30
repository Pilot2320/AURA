import type { Attachment } from '@aura/contracts'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { Icon } from '@/shared/ui'
import './Notes.css'

/** Файл голосового или кружка. */
type MediaFile = Extract<Attachment, { fileId: string }>
type Media = HTMLAudioElement | HTMLVideoElement
const BARS = 36

/** Включили одну заметку — остальные замолкают, как в Telegram */
const PLAY_EVENT = 'aura:note-play'

/**
 * Время и ход проигрывания. У записи из MediaRecorder (webm) браузер не знает длительность (Infinity),
 * пока не дочитает файл: просим перемотать в самый конец — он досчитает и вернём на начало
 */
function usePlayback(ref: RefObject<Media | null>) {
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let probing = false
    let probed = false
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) return setDuration(el.duration)
      if (el.duration !== Infinity || probed) return
      probed = true
      try {
        probing = true
        el.currentTime = 1e6
      } catch {
        probing = false
      }
    }
    const onTime = () => {
      if (probing) {
        probing = false
        if (Number.isFinite(el.duration)) setDuration(el.duration)
        el.currentTime = 0
        return
      }
      setTime(el.currentTime)
    }
    const onPlay = () => {
      setFailed(false)
      setPlaying(true)
      window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: el }))
    }
    const onPause = () => setPlaying(false)
    const onEnded = () => {
      setPlaying(false)
      setTime(0)
      el.currentTime = 0
    }
    const onOther = (e: Event) => (e as CustomEvent).detail !== el && el.pause()
    const onError = () => setFailed(true)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('durationchange', onMeta)
    el.addEventListener('error', onError)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onEnded)
    window.addEventListener(PLAY_EVENT, onOther)
    return () => {
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('durationchange', onMeta)
      el.removeEventListener('error', onError)
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onEnded)
      window.removeEventListener(PLAY_EVENT, onOther)
      el.pause()
    }
  }, [ref])

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (el.paused) void el.play().catch(() => setFailed(true))
    else el.pause()
  }
  const progress = duration > 0 ? Math.min(time / duration, 1) : 0
  return { playing, time, duration, progress, toggle, failed }
}

/** Псевдо-волна: высоты столбиков из id файла — у каждого голосового своя и не меняется */
function bars(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return Array.from({ length: BARS }, (_, i) => {
    h = Math.imul(h ^ (i + 1), 16777619)
    return 0.25 + ((h >>> 0) % 1000) / 1333
  })
}

/** «0:07», «1:23» */
export const clock = (sec: number) => {
  const s = Number.isFinite(sec) ? Math.max(0, Math.round(sec)) : 0
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function VoiceNote({ file }: { file: MediaFile }) {
  const ref = useRef<HTMLAudioElement>(null)
  const p = usePlayback(ref)
  const heights = bars(file.fileId)
  const seek = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (!el || !p.duration) return
    const r = e.currentTarget.getBoundingClientRect()
    el.currentTime = ((e.clientX - r.left) / r.width) * p.duration
    if (el.paused) void el.play().catch(() => undefined)
  }
  return (
    <div className="vnote" data-playing={p.playing || undefined}>
      {/* biome-ignore lint/a11y/useMediaCaption: голосовое записано в чате, дорожки субтитров у него нет */}
      <audio ref={ref} src={file.url} preload="metadata" />
      <button
        type="button"
        className="vnote__play"
        aria-label={p.playing ? 'Пауза' : 'Слушать голосовое'}
        onClick={p.toggle}
      >
        <Icon name={p.playing ? 'pause' : 'play'} size={16} />
      </button>
      <button type="button" className="vnote__wave" aria-label="Перемотать" onClick={seek}>
        {heights.map((h, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: столбики волны не переставляются
            key={i}
            style={{ height: `${h * 100}%` }}
            data-done={i / BARS < p.progress || undefined}
          />
        ))}
      </button>
      <span className="vnote__time">
        {p.failed ? 'Ошибка' : clock(p.playing || p.time ? p.time : p.duration)}
      </span>
    </div>
  )
}

const RING = 2 * Math.PI * 48

/** Кружок: не играет сам — бесконечное видео перерисовывало бы стекло чата каждый кадр. Нажатие — со звуком */
function CircleNote({ file }: { file: MediaFile }) {
  const ref = useRef<HTMLVideoElement>(null)
  const p = usePlayback(ref)
  return (
    <button
      type="button"
      className="cnote"
      data-playing={p.playing || undefined}
      aria-label={p.playing ? 'Пауза' : 'Смотреть кружок'}
      onClick={p.toggle}
    >
      {/* #t=0.1 — Safari показывает первый кадр вместо чёрного круга */}
      {/* biome-ignore lint/a11y/useMediaCaption: кружок записан в чате, дорожки субтитров у него нет */}
      <video ref={ref} className="cnote__video" src={`${file.url}#t=0.1`} playsInline preload="metadata" />
      <svg className="cnote__ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48" strokeDasharray={RING} strokeDashoffset={RING * (1 - p.progress)} />
      </svg>
      {!p.playing && (
        <span className="cnote__badge">
          <Icon name="play" size={12} />
          {p.failed ? 'Не удалось открыть видео' : clock(p.time || p.duration)}
        </span>
      )}
    </button>
  )
}

export function NoteView({ file, kind }: { file: MediaFile; kind: 'voice' | 'circle' }) {
  return kind === 'voice' ? <VoiceNote file={file} /> : <CircleNote file={file} />
}
