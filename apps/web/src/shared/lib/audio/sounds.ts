/**
 * Звуки интерфейса в стиле Liquid Glass — синтез в браузере, без файлов.
 * Каждая нота — «стеклянное касание»: основной тон и негармонические обертоны (как у бокала или колокольчика),
 * мгновенная атака, мягкое экспоненциальное затухание и короткий хвост реверберации.
 */

import { type InterfacePack, soundPresets } from '../interfacePacks'

export type SoundKind = 'message' | 'mention' | 'dm' | 'send' | 'join' | 'leave' | 'ring'

interface Note {
  /** Частота основного тона, Гц */
  freq: number
  /** Когда начать от начала звука, с */
  at: number
  /** Длина затухания, с */
  dur: number
  /** Громкость ноты 0..1 (до общей громкости) */
  gain: number
}

/** Обертоны стекла: множитель частоты и громкость относительно основного тона */
const PARTIALS: ReadonlyArray<[number, number]> = [
  [1, 1],
  [2.76, 0.32],
  [5.4, 0.14],
  [8.93, 0.06],
]

const SOUNDS: Record<SoundKind, Note[]> = {
  // Одно мягкое касание — сообщение в открытом клане
  message: [{ freq: 1046.5, at: 0, dur: 0.42, gain: 0.7 }],
  // Два ярких касания вверх — вас упомянули или ответили вам
  mention: [
    { freq: 1318.5, at: 0, dur: 0.38, gain: 0.8 },
    { freq: 1975.5, at: 0.09, dur: 0.6, gain: 0.7 },
  ],
  // Короткий аккорд — личное сообщение
  dm: [
    { freq: 880, at: 0, dur: 0.5, gain: 0.6 },
    { freq: 1108.7, at: 0.06, dur: 0.5, gain: 0.55 },
    { freq: 1318.5, at: 0.12, dur: 0.7, gain: 0.55 },
  ],
  // Входящий звонок: два касания туда-обратно, повторяется, пока не ответили
  ring: [
    { freq: 1318.5, at: 0, dur: 0.3, gain: 0.7 },
    { freq: 1046.5, at: 0.16, dur: 0.3, gain: 0.65 },
    { freq: 1318.5, at: 0.32, dur: 0.3, gain: 0.7 },
    { freq: 1046.5, at: 0.48, dur: 0.45, gain: 0.65 },
  ],
  // Едва слышный щелчок — своё сообщение ушло
  send: [{ freq: 2093, at: 0, dur: 0.12, gain: 0.25 }],
  // Вход в голос — пара вверх, выход — вниз
  join: [
    { freq: 783.99, at: 0, dur: 0.3, gain: 0.6 },
    { freq: 1174.7, at: 0.1, dur: 0.5, gain: 0.6 },
  ],
  leave: [
    { freq: 1174.7, at: 0, dur: 0.3, gain: 0.55 },
    { freq: 783.99, at: 0.1, dur: 0.5, gain: 0.5 },
  ],
}

/** AudioContext с выбором устройства вывода (Chrome и Edge; в остальных браузерах — системный вывод) */
type SinkAudioContext = AudioContext & { setSinkId?: (id: string) => Promise<void> }

let ctx: SinkAudioContext | null = null
let ctxSink = ''
let reverb: ConvolverNode | null = null

/** Короткий «зал» для хвоста: шум с экспоненциальным спадом за 0,7 с */
function makeReverb(c: AudioContext) {
  const seconds = 0.7
  const length = Math.floor(c.sampleRate * seconds)
  const impulse = c.createBuffer(2, length, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  }
  const node = c.createConvolver()
  node.buffer = impulse
  return node
}

/** Один контекст на всё приложение (браузер ограничивает их число); новый — только при смене динамиков */
async function getContext(sinkId: string) {
  if (!ctx || ctx.state === 'closed') {
    ctx = new AudioContext()
    reverb = makeReverb(ctx)
    const wet = ctx.createGain()
    wet.gain.value = 0.18
    reverb.connect(wet).connect(ctx.destination)
    ctxSink = ''
  }
  if (sinkId !== ctxSink && ctx.setSinkId) {
    await ctx.setSinkId(sinkId).catch(() => undefined)
    ctxSink = sinkId
  }
  if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined)
  return ctx
}

let currentSoundPack: InterfacePack | null = null
let interfaceSoundsEnabled = true
let soundEpoch = 0
const activeSounds = new Set<() => void>()
/** Transient equipment/settings only; no ownership or balances are stored here. */
export function configureInterfaceSounds(pack: InterfacePack | null, enabled: boolean) {
  currentSoundPack = pack
  interfaceSoundsEnabled = enabled
  soundEpoch++
  for (const stop of [...activeSounds]) stop()
}
/** Packs affect message signals. Preview overrides only this invocation and never equips an item. */
export async function playSound(
  kind: SoundKind,
  {
    sinkId = '',
    volume = 0.16,
    pack,
    signal,
    diagnostic = false,
  }: {
    sinkId?: string
    volume?: number
    pack?: InterfacePack | null
    signal?: AbortSignal
    /** Explicit output-device check, independent of notification mute. */
    diagnostic?: boolean
  } = {},
) {
  if (
    typeof AudioContext === 'undefined' ||
    signal?.aborted ||
    (!interfaceSoundsEnabled && !diagnostic) ||
    activeSounds.size >= 4
  )
    return false
  const epoch = soundEpoch
  const selected = pack === undefined ? currentSoundPack : pack
  const preset =
    selected && ['message', 'mention', 'dm', 'send'].includes(kind) ? soundPresets[selected] : null
  const c = await getContext(sinkId)
  if (
    signal?.aborted ||
    epoch !== soundEpoch ||
    (!interfaceSoundsEnabled && !diagnostic) ||
    c.state !== 'running' ||
    activeSounds.size >= 4
  )
    return false
  const start = c.currentTime + 0.01
  const out = c.createGain()
  out.gain.value = Math.max(0, Math.min(0.2, volume))
  out.connect(c.destination)
  if (reverb) out.connect(reverb)

  const voices = new Map<OscillatorNode, GainNode>()
  let finished = false
  const cleanup = () => {
    if (finished) return
    finished = true
    out.disconnect()
    signal?.removeEventListener('abort', stop)
    activeSounds.delete(stop)
  }
  const stop = () => {
    for (const [osc, gain] of voices) {
      osc.stop()
      osc.disconnect()
      gain.disconnect()
    }
    voices.clear()
    cleanup()
  }
  signal?.addEventListener('abort', stop, { once: true })
  activeSounds.add(stop)
  for (const note of SOUNDS[kind]) {
    for (const [mult = 1, level = 1] of preset?.partials ?? PARTIALS) {
      const freq = note.freq * mult * (preset?.pitch ?? 1)
      if (freq > 16000) continue
      const t = start + note.at
      const osc = c.createOscillator()
      const env = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      // Высокие обертоны гаснут быстрее — так звучит стекло
      const decay = (note.dur * (preset?.duration ?? 1)) / Math.sqrt(mult)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(note.gain * level, t + 0.004)
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
      osc.connect(env).connect(out)
      voices.set(osc, env)
      osc.onended = () => {
        osc.disconnect()
        env.disconnect()
        voices.delete(osc)
        if (!voices.size) cleanup()
      }
      osc.start(t)
      osc.stop(t + decay + 0.05)
    }
  }
  if (!voices.size) cleanup()
  return true
}

/** Можно ли выбрать устройство вывода в этом браузере */
export const canPickOutput = () =>
  typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype

// Stylized local voices; they share the interface output and never publish an audio track.
const PET_VOICES = {
  kitten: [620, 980, 500, 0.42],
  puppy: [190, 330, 155, 0.26],
  hamster: [1400, 2000, 1200, 0.16],
  fox: [440, 920, 310, 0.35],
  piglet: [260, 500, 180, 0.32],
  bunny: [900, 1300, 820, 0.2],
  hippo: [110, 155, 85, 0.5],
  dragon: [150, 430, 110, 0.55],
} as const
export type PetVoice = keyof typeof PET_VOICES
let petGeneration = 0
let petLastAt = -Infinity
let stopPetVoice = () => {}

/** One short voice at a time, only on an explicit gesture. Abort also cancels a pending resume. */
export async function playPetVoice(voice: PetVoice, pitch: number, signal: AbortSignal) {
  if (signal.aborted || typeof AudioContext === 'undefined' || Date.now() - petLastAt < 700) return false
  const generation = ++petGeneration
  petLastAt = Date.now()
  stopPetVoice()
  // Reuse the current output without changing the user's selected device.
  const c = await getContext(ctxSink)
  if (signal.aborted || generation !== petGeneration || c.state !== 'running') return false
  const [base, peak, end, duration] = PET_VOICES[voice]
  const factor = Math.max(0.8, Math.min(1.2, pitch))
  const oscillator = c.createOscillator()
  const gain = c.createGain()
  const start = c.currentTime + 0.01
  oscillator.type = voice === 'hippo' || voice === 'hamster' || voice === 'bunny' ? 'sine' : 'triangle'
  oscillator.frequency.setValueAtTime(base * factor, start)
  oscillator.frequency.exponentialRampToValueAtTime(peak * factor, start + duration * 0.35)
  oscillator.frequency.exponentialRampToValueAtTime(end * factor, start + duration)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(0.065, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain).connect(c.destination)
  let stopped = false
  const cleanup = () => {
    signal.removeEventListener('abort', stop)
    oscillator.disconnect()
    gain.disconnect()
    if (generation === petGeneration) stopPetVoice = () => {}
  }
  const stop = () => {
    if (stopped) return
    stopped = true
    oscillator.stop()
    cleanup()
  }
  signal.addEventListener('abort', stop, { once: true })
  oscillator.onended = cleanup
  stopPetVoice = stop
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
  return true
}
