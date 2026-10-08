/** AudioContext с выбором устройства вывода (Chrome и Edge; в остальных браузерах — системный вывод) */
type SinkAudioContext = AudioContext & { setSinkId?: (id: string) => Promise<void> }

/**
 * Короткий двухтоновый сигнал: звук уведомления и проверка динамиков.
 * Синтезируется на лету — никаких файлов. sinkId — динамики из настроек ('' — системные).
 */
export async function playChime({ sinkId = '', volume = 0.18 }: { sinkId?: string; volume?: number } = {}) {
  const ctx: SinkAudioContext = new AudioContext()
  if (sinkId && ctx.setSinkId) await ctx.setSinkId(sinkId).catch(() => undefined)
  const gain = ctx.createGain()
  gain.connect(ctx.destination)
  const start = ctx.currentTime
  // Две ноты вверх (ми → си), каждая с быстрой атакой и мягким затуханием
  for (const [i, freq] of [659.25, 987.77].entries()) {
    const t = start + i * 0.11
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(volume, t + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    osc.connect(env).connect(gain)
    osc.start(t)
    osc.stop(t + 0.34)
  }
  setTimeout(() => void ctx.close(), 700)
}

/** Можно ли выбрать устройство вывода в этом браузере */
export const canPickOutput = () =>
  typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype
