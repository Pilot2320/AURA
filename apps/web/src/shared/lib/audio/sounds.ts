/**
 * Звуки интерфейса в стиле Liquid Glass — синтез в браузере, без файлов.
 * Каждая нота — «стеклянное касание»: основной тон и негармонические обертоны (как у бокала или колокольчика),
 * мгновенная атака, мягкое экспоненциальное затухание и короткий хвост реверберации.
 */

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

/** Проиграть звук интерфейса. sinkId — динамики из настроек ('' — системные), volume — общая громкость */
export async function playSound(kind: SoundKind, { sinkId = '', volume = 0.16 } = {}) {
  if (typeof AudioContext === 'undefined') return
  const c = await getContext(sinkId)
  const start = c.currentTime + 0.01
  const out = c.createGain()
  out.gain.value = volume
  out.connect(c.destination)
  if (reverb) out.connect(reverb)

  for (const note of SOUNDS[kind]) {
    for (const [mult, level] of PARTIALS) {
      const freq = note.freq * mult
      if (freq > 16000) continue
      const t = start + note.at
      const osc = c.createOscillator()
      const env = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      // Высокие обертоны гаснут быстрее — так звучит стекло
      const decay = note.dur / Math.sqrt(mult)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(note.gain * level, t + 0.004)
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
      osc.connect(env).connect(out)
      osc.start(t)
      osc.stop(t + decay + 0.05)
    }
  }
}

/** Можно ли выбрать устройство вывода в этом браузере */
export const canPickOutput = () =>
  typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype
