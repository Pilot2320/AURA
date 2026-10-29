import type { Participant, Room, Track } from 'livekit-client'
import { create } from 'zustand'
import { type LiveKit, loadLiveKit } from '../livekit'
import type { MicOptions } from '../voice/voiceEngine'

/** Что показывает ведущий */
export type StreamSource = 'camera' | 'screen'

interface StreamRuntime {
  /** Эфир, к комнате которого подключены; null — ни к какой */
  streamId: string | null
  role: 'host' | 'viewer' | null
  status: 'idle' | 'connecting' | 'connected' | 'reconnecting'
  source: StreamSource | null
  /** Меняется, когда появилась или сменилась картинка — видео перепривязывается */
  videoKey: number
  /** Браузер не дал включить звук без нажатия */
  audioBlocked: boolean
}

const initial: StreamRuntime = {
  streamId: null,
  role: null,
  status: 'idle',
  source: null,
  videoKey: 0,
  audioBlocked: false,
}

/** Состояние подключения к эфиру для интерфейса. Меняет его только streamEngine */
export const useStreamRuntime = create<StreamRuntime>(() => initial)
const set = useStreamRuntime.setState

/**
 * Эфиры через LiveKit: отдельная от голоса комната `stream-<id>`, можно одновременно сидеть в голосовом
 * канале и смотреть эфир. Ведущий публикует камеру или экран и микрофон; зритель только смотрит и слушает
 * (токен зрителя публиковать не даёт). Порядок с сервисом media — у фичи: disconnect(), потом POST /end.
 */
let room: Room | null = null
let video: Track | null = null
const audioEls = new Set<HTMLMediaElement>()
let onLost: (() => void) | undefined
/** Камера ведущего; '' — системная */
let cameraId = ''
let leaving = false

function cleanup() {
  for (const el of audioEls) el.remove()
  audioEls.clear()
  video = null
  room = null
  set(initial)
}

/**
 * Картинка эфира — заново из состояния комнаты: экран важнее камеры, ведущий видит своё, зритель — ведущего.
 * Выключенная камера в LiveKit не снимается с публикации, а глушится, и при повторном включении нет ни
 * «опубликован», ни «подписан» — только «включён». Раньше видео ловили по первым двум событиям, и после
 * «экран → камера» сцена оставалась чёрной: у ведущего и у зрителей
 */
function refreshVideo(r: Room, lk: LiveKit) {
  if (room !== r) return
  const people: Participant[] =
    useStreamRuntime.getState().role === 'host' ? [r.localParticipant] : [...r.remoteParticipants.values()]
  let next: Track | null = null
  let source: StreamSource | null = null
  for (const p of people) {
    for (const pub of p.videoTrackPublications.values()) {
      if (!pub.track || pub.isMuted) continue
      const isScreen = pub.source === lk.Track.Source.ScreenShare
      if (isScreen || !next) {
        next = pub.track
        source = isScreen ? 'screen' : 'camera'
      }
    }
  }
  if (next === video) return
  video = next
  set((s) => ({ videoKey: s.videoKey + 1, ...(source ? { source } : {}) }))
}

async function open(url: string, token: string, streamId: string, role: 'host' | 'viewer') {
  await streamEngine.leave()
  const lk = await loadLiveKit()
  const { Room, RoomEvent } = lk
  const r = new Room({ adaptiveStream: true, dynacast: true })
  const refresh = () => refreshVideo(r, lk)
  room = r
  leaving = false
  set({ ...initial, streamId, role, status: 'connecting' })

  r.on(RoomEvent.TrackSubscribed, (track) => {
    if (track.kind === 'audio') {
      const el = track.attach()
      audioEls.add(el)
      document.body.append(el)
    } else refresh()
  })
    .on(RoomEvent.TrackUnsubscribed, (track) => {
      for (const el of track.detach()) {
        el.remove()
        audioEls.delete(el)
      }
      refresh()
    })
    .on(RoomEvent.TrackMuted, refresh)
    .on(RoomEvent.TrackUnmuted, refresh)
    .on(RoomEvent.LocalTrackPublished, refresh)
    .on(RoomEvent.LocalTrackUnpublished, refresh)
    .on(RoomEvent.AudioPlaybackStatusChanged, () => set({ audioBlocked: !r.canPlaybackAudio }))
    .on(RoomEvent.Reconnecting, () => set({ status: 'reconnecting' }))
    .on(RoomEvent.Reconnected, () => set({ status: 'connected' }))
    .on(RoomEvent.Disconnected, () => {
      if (room !== r) return
      const lost = !leaving
      cleanup()
      if (lost) onLost?.()
    })

  try {
    await r.connect(url, token)
  } catch (err) {
    if (room === r) cleanup()
    throw err
  }
  set({ status: 'connected', audioBlocked: !r.canPlaybackAudio })
  refresh()
  return r
}

export const streamEngine = {
  /** Смотреть эфир (токен зрителя: POST /streams/:id/token) */
  async watch(url: string, token: string, streamId: string, hooks?: { onLost?: () => void }) {
    onLost = hooks?.onLost
    await open(url, token, streamId, 'viewer')
  },

  /**
   * Вести эфир (токен ведущего из POST /guilds/:id/streams): микрофон и камера или экран.
   * Не дали камеру/экран — исключение, фича завершит эфир на сервере
   */
  async host(
    url: string,
    token: string,
    streamId: string,
    opts: { source: StreamSource; mic: MicOptions; cameraId?: string; hooks?: { onLost?: () => void } },
  ) {
    onLost = opts.hooks?.onLost
    cameraId = opts.cameraId ?? ''
    const r = await open(url, token, streamId, 'host')
    await streamEngine.setSource(opts.source)
    // Микрофон — не обязателен: эфир без голоса лучше, чем никакого
    await r.localParticipant.setMicrophoneEnabled(true, opts.mic).catch(() => undefined)
  },

  /** Сменить, что показывает ведущий: камера или экран */
  async setSource(source: StreamSource) {
    const lp = room?.localParticipant
    if (!lp) return
    // Сначала включаем новое, потом выключаем старое: зрители не видят чёрный кадр между ними
    if (source === 'camera') {
      await lp.setCameraEnabled(true, cameraId ? { deviceId: { exact: cameraId } } : undefined)
      await lp.setScreenShareEnabled(false)
    } else {
      await lp.setScreenShareEnabled(true, { audio: true }).catch(() => lp.setScreenShareEnabled(true))
      await lp.setCameraEnabled(false)
    }
    set({ source })
    const r = room
    if (r) refreshVideo(r, await loadLiveKit())
  },

  /** Сменить камеру на лету (ведущий показывает камеру) — эфир не перезапускается */
  async switchCamera(deviceId: string) {
    cameraId = deviceId
    if (!room || useStreamRuntime.getState().source !== 'camera') return
    await room.switchActiveDevice('videoinput', deviceId || 'default', !!deviceId)
  },

  /** Отключиться от комнаты эфира (зрителю — уйти, ведущему — до POST /streams/:id/end) */
  async leave() {
    const r = room
    if (!r) return
    leaving = true
    await r.disconnect()
    if (room === r) cleanup()
  },

  async unlockAudio() {
    await room?.startAudio()
    set({ audioBlocked: !room?.canPlaybackAudio })
  },

  /** Показать картинку эфира в <video>; возвращает отвязку */
  attach(el: HTMLVideoElement) {
    const track = video
    if (!track) return () => undefined
    track.attach(el)
    return () => {
      track.detach(el)
    }
  },
}
