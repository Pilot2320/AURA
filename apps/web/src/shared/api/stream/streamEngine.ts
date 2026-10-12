import type { Room, Track } from 'livekit-client'
import { create } from 'zustand'
import { loadLiveKit } from '../livekit'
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

function bumpVideo(track: Track | null) {
  video = track
  set((s) => ({ videoKey: s.videoKey + 1 }))
}

async function open(url: string, token: string, streamId: string, role: 'host' | 'viewer') {
  await streamEngine.leave()
  const { Room, RoomEvent, Track } = await loadLiveKit()
  const r = new Room({ adaptiveStream: true, dynacast: true })
  room = r
  leaving = false
  set({ ...initial, streamId, role, status: 'connecting' })

  r.on(RoomEvent.TrackSubscribed, (track) => {
    if (track.kind === 'audio') {
      const el = track.attach()
      audioEls.add(el)
      document.body.append(el)
    } else if (track.source === Track.Source.ScreenShare || !video) {
      // Экран важнее камеры: если ведущий показывает и то и другое, на сцене — экран
      bumpVideo(track)
      set({ source: track.source === Track.Source.ScreenShare ? 'screen' : 'camera' })
    }
  })
    .on(RoomEvent.TrackUnsubscribed, (track) => {
      for (const el of track.detach()) {
        el.remove()
        audioEls.delete(el)
      }
      if (track === video) bumpVideo(null)
    })
    .on(RoomEvent.LocalTrackPublished, (pub) => {
      if (pub.kind === Track.Kind.Video && pub.track) bumpVideo(pub.track)
    })
    .on(RoomEvent.LocalTrackUnpublished, (pub) => {
      if (pub.track === video) bumpVideo(null)
    })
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
    if (source === 'camera') {
      await lp.setScreenShareEnabled(false)
      await lp.setCameraEnabled(true, cameraId ? { deviceId: cameraId } : undefined)
    } else {
      await lp.setScreenShareEnabled(true, { audio: true }).catch(() => lp.setScreenShareEnabled(true))
      await lp.setCameraEnabled(false)
    }
    set({ source })
  },

  /** Сменить камеру на лету (ведущий показывает камеру) — эфир не перезапускается */
  async switchCamera(deviceId: string) {
    cameraId = deviceId
    if (!room || useStreamRuntime.getState().source !== 'camera') return
    await room.switchActiveDevice('videoinput', deviceId || 'default')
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
