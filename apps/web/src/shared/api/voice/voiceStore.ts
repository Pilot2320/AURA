import { create } from 'zustand'

export type VoiceStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting'

/** Чей экран показываем: трек LiveKit живёт в движке, здесь — только чей он и есть ли он */
export interface ScreenShare {
  userId: string
  /** Свой экран — показываем превью без звука */
  local: boolean
}

/** Откуда видео участника */
export type VideoSource = 'camera' | 'screen'

/** Видео в комнате: камера или экран участника. Трек живёт в движке, его выдаёт voiceEngine.attachVideo(key) */
export interface VideoFeed {
  /** `${userId}:${source}` — у человека одна камера и один экран */
  key: string
  userId: string
  source: VideoSource
  /** Своё видео — превью без звука */
  local: boolean
  mirrored?: boolean
  /** Меняется, когда под тем же key оказался другой трек LiveKit — элемент надо перепривязать */
  trackSid: string
}

interface VoiceRuntime {
  status: VoiceStatus
  /** Кто говорит прямо сейчас — по LiveKit (ActiveSpeakersChanged), identity = userId */
  speakingIds: string[]
  /** Кто в комнате LiveKit, вы первым. Для звонка в личке это единственный источник (voice:changed нет) */
  participantIds: string[]
  /** Задержка до сервера LiveKit (сигнальный канал), мс; 0 — ещё не измерили */
  pingMs: number
  /** Главный экран комнаты: чужой важнее своего */
  screen: ScreenShare | null
  /** Все включённые камеры и экраны, свои первыми */
  videos: VideoFeed[]
  /** Браузер не дал включить звук без жеста — нужна кнопка «Включить звук» */
  audioBlocked: boolean
}

const initial: VoiceRuntime = {
  status: 'idle',
  speakingIds: [],
  participantIds: [],
  pingMs: 0,
  screen: null,
  videos: [],
  audioBlocked: false,
}

/** Состояние голосового соединения для интерфейса. Меняет его только движок (voiceEngine). */
export const useVoiceRuntime = create<VoiceRuntime>(() => initial)

export const resetVoiceRuntime = () => useVoiceRuntime.setState(initial)
