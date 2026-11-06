class AuraNoiseGate extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'threshold', defaultValue: -60, minValue: -60, maxValue: -25, automationRate: 'k-rate' }]
  }

  envelope = 0
  gain = 1
  hold = 0
  constructor(rate = sampleRate) {
    super()
    this.rate = Number.isFinite(rate) ? rate : sampleRate
    this.release = Math.exp(-1 / (this.rate * .06))
    this.opening = 1 - Math.exp(-1 / (this.rate * .007))
    this.closing = 1 - Math.exp(-1 / (this.rate * .12))
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0]
    const output = outputs[0]
    if (!input?.length) return true
    const db = parameters.threshold[0]
    const threshold = 10 ** (db / 20)
    for (let i = 0; i < output[0].length; i++) {
      let peak = 0
      for (const channel of input) peak = Math.max(peak, Math.abs(channel[i]))
      this.envelope = Math.max(peak, this.envelope * this.release)
      if (this.envelope >= threshold) this.hold = .09 * this.rate
      else this.hold = Math.max(0, this.hold - 1)
      const open = db <= -60 || this.hold > 0
      this.gain += ((open ? 1 : .035) - this.gain) * (open ? this.opening : this.closing)
      for (let channel = 0; channel < output.length; channel++)
        output[channel][i] = (input[channel]?.[i] ?? input[0][i]) * this.gain
    }
    return true
  }
}

registerProcessor('aura-noise-gate', AuraNoiseGate)

class AuraNoiseReducer extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'amount', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'focus', defaultValue: 0, minValue: -1, maxValue: 1, automationRate: 'k-rate' },
    ]
  }

  constructor(rate = sampleRate) {
    super()
    const hz = Number.isFinite(rate) ? rate : sampleRate
    this.lowStep = 1 - Math.exp(-2 * Math.PI * 170 / hz)
    this.highStep = 1 - Math.exp(-2 * Math.PI * 3400 / hz)
  }
  floor = new Float64Array(3)
  gains = [1, 1, 1]
  power = new Float64Array(3)
  targets = new Float64Array(3)
  states = []

  process(inputs, outputs, parameters) {
    const input = inputs[0]
    const output = outputs[0]
    if (!input?.length || !output?.length) return true
    const amount = parameters.amount[0]
    if (amount < .001) {
      for (let ch = 0; ch < output.length; ch++) output[ch].set(input[ch] ?? input[0])
      return true
    }

    const focus = parameters.focus[0]
    const size = output[0].length
    this.power.fill(0)
    for (let ch = 0; ch < output.length; ch++) {
      let state = this.states[ch]
      if (!state || state.low.length !== size) {
        state = { lowPass: 0, highPass: 0, low: new Float32Array(size), mid: new Float32Array(size), high: new Float32Array(size) }
        this.states[ch] = state
      }
      const source = input[ch] ?? input[0]
      for (let i = 0; i < size; i++) {
        const sample = source[i]
        state.lowPass += (sample - state.lowPass) * this.lowStep
        state.highPass += (sample - state.highPass) * this.highStep
        const low = state.lowPass
        const mid = state.highPass - low
        const high = sample - state.highPass
        state.low[i] = low
        state.mid[i] = mid
        state.high[i] = high
        this.power[0] += low * low
        this.power[1] += mid * mid
        this.power[2] += high * high
      }
    }

    const frames = size * output.length
    const midRatio = Math.sqrt(this.power[1] / frames / Math.max(this.floor[1], 1e-9))
    for (let band = 0; band < 3; band++) {
      const power = Math.max(1e-12, this.power[band] / frames)
      const floor = this.floor[band] || Math.min(power, .00008)
      // Follow quieter floors quickly and rising floors slowly so speech does not train the filter.
      const follow = power < floor ? .055 : power < floor * 3 ? .009 : .00018
      this.floor[band] = Math.min(.002, floor + (power - floor) * follow)
      const ratio = Math.sqrt(power / Math.max(this.floor[band], 1e-12))
      let speech = Math.max(0, Math.min(1, (ratio - 1.2) / 2.8))
      if (band === 2 && focus > .4 && midRatio < 2) speech *= 1 - focus * .7
      const weight = band === 1 ? .62 : .92 + (band === 0 ? -focus : focus) * .65
      this.targets[band] = 1 - Math.min(.88, amount * weight) * (1 - speech)
    }

    const [a, b, c] = this.gains
    const fade = (from, target) => from + (target - from) * (target > from ? .52 : .13)
    const endLow = fade(a, this.targets[0])
    const endMid = fade(b, this.targets[1])
    const endHigh = fade(c, this.targets[2])
    for (let ch = 0; ch < output.length; ch++) {
      const state = this.states[ch]
      for (let i = 0; i < size; i++) {
        const t = (i + 1) / size
        output[ch][i] = state.low[i] * (a + (endLow - a) * t) +
          state.mid[i] * (b + (endMid - b) * t) + state.high[i] * (c + (endHigh - c) * t)
      }
    }
    this.gains[0] = endLow
    this.gains[1] = endMid
    this.gains[2] = endHigh
    return true
  }
}

registerProcessor('aura-noise-reducer', AuraNoiseReducer)
