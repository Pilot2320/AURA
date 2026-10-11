import { create } from 'zustand'

export type VoiceStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting'

/** Чей экран показываем: трек LiveKit живёт в движке, здесь — только чей он и есть ли он */
export interface ScreenShare {
  userId: string
  /** Свой экран — показываем превью без звука */
  local: boolean
}

interface VoiceRuntime {
  status: VoiceStatus
  /** Кто говорит прямо сейчас — по LiveKit (ActiveSpeakersChanged), identity = userId */
  speakingIds: string[]
  /** Кто в комнате LiveKit, вы первым. Для звонка в личке это единственный источник (voice:changed нет) */
  participantIds: string[]
  /** Задержка до сервера LiveKit (сигнальный канал), мс; 0 — ещё не измерили */
  pingMs: number
  screen: ScreenShare | null
  /** Браузер не дал включить звук без жеста — нужна кнопка «Включить звук» */
  audioBlocked: boolean
}

/** Состояние голосового соединения для интерфейса. Меняет его только движок (voiceEngine). */
export const useVoiceRuntime = create<VoiceRuntime>(() => ({
  status: 'idle',
  speakingIds: [],
  participantIds: [],
  pingMs: 0,
  screen: null,
  audioBlocked: false,
}))

export const resetVoiceRuntime = () =>
  useVoiceRuntime.setState({
    status: 'idle',
    speakingIds: [],
    participantIds: [],
    pingMs: 0,
    screen: null,
    audioBlocked: false,
  })
