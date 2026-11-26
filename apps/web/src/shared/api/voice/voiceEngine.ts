import type {
  AudioCaptureOptions,
  Participant,
  Room,
  ScreenShareCaptureOptions,
  Track,
  TrackPublishOptions,
} from 'livekit-client'
import { mirrorLocalCamera } from '@/shared/lib/cameraPreview'
import { type LiveKit, livekitUserId, loadLiveKit } from '../livekit'
import { resetVoiceRuntime, useVoiceRuntime, type VideoFeed } from './voiceStore'

/**
 * Голос, камера, демонстрация экрана и звук через LiveKit. Один экземпляр на вкладку: человек одновременно только
 * в одном голосовом канале. Библиотека загружается при первом входе — в основной бандл она не попадает.
 *
 * Движок знает только LiveKit: адрес и токен ему даёт фича (POST /voice/join), о выходе сервису media
 * сообщает тоже фича — порядок обязателен: сначала disconnect(), потом POST /voice/leave.
 */

/** Обработка микрофона из настроек (getUserMedia) */
export type MicOptions = Pick<
  AudioCaptureOptions,
  'deviceId' | 'echoCancellation' | 'noiseSuppression' | 'autoGainControl'
>

/** Что и как показывать: подсказка окну выбора браузера, качество под игру или под текст, звук системы */
export interface ScreenShareOptions {
  /** monitor — весь экран, window — окно, browser — вкладка */
  surface: 'monitor' | 'window' | 'browser'
  /** motion — плавно (игры, видео), detail — чётко (текст, код) */
  quality: 'motion' | 'detail'
  audio: boolean
}

export interface VoiceHooks {
  /** Свой показ экрана остановили из браузера («Прекратить показ») — надо сказать сервису */
  onLocalScreenEnded?: () => void
  /** Соединение потеряно не по нашей воле (сервер выгнал, сеть не вернулась) */
  onLost?: () => void
}

/** Сколько ждать, пока LiveKit попрощается с сервером при выходе: дольше — интерфейс не ждёт */
const DISCONNECT_WAIT_MS = 2000

let room: Room | null = null
let hooks: VoiceHooks = {}
/** Выходим сами — событие Disconnected не считать потерей связи */
let leaving = false
/** Сами выключаем экран — LocalTrackUnpublished не считать «остановили из браузера» */
let stoppingScreen = false
let deafened = false
/** Треки видео по VideoFeed.key — сами треки в стор не кладём */
const videoTracks = new Map<string, Track>()
/** Очередь включений и выключений микрофона — см. setMic */
let micQueue: Promise<unknown> = Promise.resolve()
const audioEls = new Set<HTMLMediaElement>()
let levelFrame = 0
let pingTimer: ReturnType<typeof setInterval> | undefined

const set = useVoiceRuntime.setState

/** Громкость каждого участника — в CSS-переменную --level у элементов с data-voice-level="<userId>", без React */
function levelLoop() {
  if (!room) return
  if (document.visibilityState === 'visible') {
    const people: Participant[] = [room.localParticipant, ...room.remoteParticipants.values()]
    for (const p of people) {
      const level = p.audioLevel.toFixed(3)
      for (const el of document.querySelectorAll<HTMLElement>(
        `[data-voice-level="${CSS.escape(livekitUserId(p.identity))}"]`,
      )) {
        el.style.setProperty('--level', level)
      }
    }
  }
  levelFrame = requestAnimationFrame(levelLoop)
}

/**
 * Камеры и экраны — заново из состояния комнаты, а не по отдельным событиям. Выключенная камера в LiveKit
 * не снимается с публикации, а глушится: при повторном включении нет ни «опубликован», ни «подписан» — только
 * «включён». Собирая список из комнаты, видео не теряется ни при каком порядке событий.
 */
function refreshVideos(r: Room, lk: LiveKit) {
  if (room !== r) return
  const feeds: VideoFeed[] = []
  videoTracks.clear()
  const collect = (p: Participant, local: boolean) => {
    for (const pub of p.videoTrackPublications.values()) {
      const source =
        pub.source === lk.Track.Source.ScreenShare
          ? 'screen'
          : pub.source === lk.Track.Source.Camera
            ? 'camera'
            : null
      if (!source || !pub.track || pub.isMuted) continue
      const key = `${p.identity}:${source}`
      videoTracks.set(key, pub.track)
      const mirrored = local && source === 'camera' && mirrorLocalCamera(pub.track.mediaStreamTrack)
      feeds.push({ key, userId: livekitUserId(p.identity), source, local, mirrored, trackSid: pub.trackSid })
    }
  }
  collect(r.localParticipant, true)
  for (const p of r.remoteParticipants.values()) collect(p, false)
  const screen =
    feeds.find((f) => f.source === 'screen' && !f.local) ?? feeds.find((f) => f.source === 'screen')
  set({ videos: feeds, screen: screen ? { userId: screen.userId, local: screen.local } : null })
}

function cleanup() {
  cancelAnimationFrame(levelFrame)
  clearInterval(pingTimer)
  for (const el of audioEls) el.remove()
  audioEls.clear()
  videoTracks.clear()
  room = null
  resetVoiceRuntime()
}

export const voiceEngine = {
  get connected() {
    return room !== null
  },

  /**
   * Подключиться к комнате. Предыдущая комната закрывается первой (иначе в LiveKit висел бы старый участник).
   * Сбой подключения — исключение; не дали микрофон — в канале остаёмся, ошибка в micError
   */
  async connect(
    url: string,
    token: string,
    opts: { micOn: boolean; mic: MicOptions; hooks?: VoiceHooks },
  ): Promise<{ micError?: unknown }> {
    await voiceEngine.disconnect()
    const lk = await loadLiveKit()
    const { Room, RoomEvent, Track } = lk
    const r = new Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: opts.mic })
    room = r
    hooks = opts.hooks ?? {}
    leaving = false
    set({ status: 'connecting' })

    const roster = () =>
      set({
        participantIds: [
          livekitUserId(r.localParticipant.identity),
          ...[...r.remoteParticipants.values()].map((p) => livekitUserId(p.identity)),
        ],
      })
    const videos = () => refreshVideos(r, lk)
    r.on(RoomEvent.ParticipantConnected, roster)
      .on(RoomEvent.ParticipantDisconnected, () => {
        roster()
        videos()
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) =>
        set({ speakingIds: speakers.map((p) => livekitUserId(p.identity)) }),
      )
      .on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === 'audio') {
          // Голос и звук чужого экрана: свой <audio> на каждый трек, «Звук» выключает их все
          const el = track.attach()
          el.muted = deafened
          audioEls.add(el)
          document.body.append(el)
        } else videos()
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        for (const el of track.detach()) {
          el.remove()
          audioEls.delete(el)
        }
        videos()
      })
      .on(RoomEvent.TrackMuted, videos)
      .on(RoomEvent.TrackUnmuted, videos)
      .on(RoomEvent.LocalTrackPublished, videos)
      .on(RoomEvent.LocalTrackUnpublished, (pub) => {
        if (room !== r) return
        videos()
        if (pub.source === Track.Source.ScreenShare && !stoppingScreen) hooks.onLocalScreenEnded?.()
      })
      .on(RoomEvent.AudioPlaybackStatusChanged, () => set({ audioBlocked: !r.canPlaybackAudio }))
      .on(RoomEvent.Reconnecting, () => set({ status: 'reconnecting' }))
      .on(RoomEvent.Reconnected, () => set({ status: 'connected' }))
      .on(RoomEvent.Disconnected, () => {
        if (room !== r) return
        const lost = !leaving
        cleanup()
        if (lost) hooks.onLost?.()
      })

    try {
      await r.connect(url, token)
    } catch (err) {
      if (room === r) cleanup()
      throw err
    }
    set({ status: 'connected', audioBlocked: !r.canPlaybackAudio })
    roster()
    videos()
    levelFrame = requestAnimationFrame(levelLoop)
    // Пинг — задержка сигнального канала LiveKit; сервер его не знает
    pingTimer = setInterval(() => {
      const rtt = r.engine.client.rtt
      if (rtt > 0) set({ pingMs: Math.round(rtt) })
    }, 2000)
    if (!opts.micOn) return {}
    try {
      await voiceEngine.setMic(true, opts.mic)
      return {}
    } catch (micError) {
      return { micError }
    }
  },

  /**
   * Выйти из комнаты. Вызывать до POST /voice/leave. Интерфейс и звук гаснут сразу; LiveKit прощается
   * с сервером не дольше DISCONNECT_WAIT_MS — при плохой связи disconnect() мог висеть, и вместе с ним звонок
   */
  async disconnect() {
    const r = room
    if (!r) return
    leaving = true
    // Обработчики этой комнаты дальше ничего не делают: room уже не она (см. refreshVideos, Disconnected)
    cleanup()
    await Promise.race([
      r.disconnect().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, DISCONNECT_WAIT_MS)),
    ])
  },

  /**
   * Микрофон. Ошибку (нет разрешения, нет устройства) отдаёт наверх — фича покажет понятный текст.
   * Вызовы идут строго по очереди: рация выключает микрофон, пока он ещё публикуется после входа, — без очереди
   * LiveKit оставался в полувключённом состоянии и следующее «включить» не срабатывало
   */
  setMic(on: boolean, mic?: MicOptions) {
    const run = micQueue.then(() => room?.localParticipant.setMicrophoneEnabled(on, mic))
    micQueue = run.then(
      () => undefined,
      () => undefined,
    )
    return run.then(() => undefined)
  },

  /** Микрофон сейчас публикуется и не заглушён */
  get micOn() {
    return room?.localParticipant.isMicrophoneEnabled ?? false
  },

  /** «Не слышу канал»: глушим воспроизведение у себя, остальные об этом узнают через POST /voice/state */
  setDeafened(on: boolean) {
    deafened = on
    for (const el of audioEls) el.muted = on
  },

  /** Камера в звонке. Ошибку (нет разрешения, камера занята) отдаёт наверх; deviceId '' — системная */
  async setCamera(on: boolean, deviceId = '') {
    if (!room) return
    // exact: выбранная камера — требование, а не пожелание (иначе браузер вправе взять другую)
    await room.localParticipant.setCameraEnabled(
      on,
      on && deviceId ? { deviceId: { exact: deviceId } } : undefined,
    )
  },

  /** Камера сейчас включена */
  get cameraOn() {
    return room?.localParticipant.isCameraEnabled ?? false
  },

  /** Сменить камеру на лету (настройки звука и видео) — если она включена */
  async switchCamera(deviceId: string) {
    const activeRoom = room
    if (!activeRoom?.localParticipant.isCameraEnabled) return
    await activeRoom.switchActiveDevice('videoinput', deviceId || 'default', !!deviceId)
    if (room === activeRoom) refreshVideos(activeRoom, await loadLiveKit())
  },

  /**
   * Показ экрана. false — человек закрыл окно выбора экрана или браузер не дал доступ.
   * opts подсказывают окну выбора браузера, что предложить первым, и задают качество
   */
  async setScreenShare(on: boolean, opts?: ScreenShareOptions): Promise<boolean> {
    if (!room) return false
    stoppingScreen = !on
    const { ScreenSharePresets } = await loadLiveKit()
    // Игра — 30 к/с, текст — 15 к/с, но без мыла в мелких буквах; оба 1080p
    const preset = opts?.quality === 'detail' ? ScreenSharePresets.h1080fps15 : ScreenSharePresets.h1080fps30
    const capture = (audio: boolean): ScreenShareCaptureOptions => ({
      audio,
      systemAudio: audio ? 'include' : 'exclude',
      video: opts ? { displaySurface: opts.surface } : true,
      resolution: preset.resolution,
      contentHint: opts?.quality ?? 'motion',
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
    })
    const publish: TrackPublishOptions = { screenShareEncoding: preset.encoding }
    const wantAudio = opts?.audio ?? true
    try {
      await room.localParticipant.setScreenShareEnabled(on, on ? capture(wantAudio) : undefined, publish)
      return true
    } catch (err) {
      // Отказ или закрытое окно выбора — не повторяем; иначе (нет звука системы, старый браузер) — без звука
      const name = err instanceof DOMException ? err.name : ''
      if (!on || !wantAudio || name === 'NotAllowedError' || name === 'AbortError') return false
      if (import.meta.env.DEV) console.warn('Показ экрана со звуком не удался, пробуем без звука', err)
      try {
        await room.localParticipant.setScreenShareEnabled(true, capture(false), publish)
        return true
      } catch {
        return false
      }
    } finally {
      stoppingScreen = false
    }
  },

  /** Браузер заблокировал автозапуск звука — включить по нажатию */
  async unlockAudio() {
    await room?.startAudio()
    set({ audioBlocked: !room?.canPlaybackAudio })
  },

  /** Сменить микрофон или динамики на лету (настройки звука) */
  async switchDevice(kind: 'audioinput' | 'audiooutput', deviceId: string) {
    await room?.switchActiveDevice(kind, deviceId || 'default', !!deviceId)
  },

  /** Показать камеру или экран участника (VideoFeed.key) в <video>; возвращает функцию, которая отвязывает его */
  attachVideo(key: string, el: HTMLVideoElement) {
    const track = videoTracks.get(key)
    if (!track) return () => undefined
    track.attach(el)
    return () => {
      track.detach(el)
    }
  },
}

// Для отладки и e2e в dev: тот же экземпляр, что у приложения (import() из консоли после HMR дал бы другой)
if (import.meta.env.DEV && typeof window !== 'undefined')
  (window as unknown as { __auraVoice?: typeof voiceEngine }).__auraVoice = voiceEngine
