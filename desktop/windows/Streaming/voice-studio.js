(() => {
  'use strict'

  const chains = new Map()
  const nativeStop = MediaStreamTrack.prototype.stop
  const dbToGain = (db) => 10 ** (db / 20)

  async function process(track, options, meter, monitor = false) {
    const context = new AudioContext({ latencyHint: 'interactive' })
    const consumers = new Set()
    let closed = false
    let timer
    const stop = () => {
      if (closed) return
      closed = true
      clearInterval(timer)
      for (const node of [gate, reducer]) {
        if (node && 'onaudioprocess' in node) node.onaudioprocess = null
      }
      chains.delete(update)
      for (const consumer of consumers) nativeStop.call(consumer)
      consumers.clear()
      track.stop()
      void context.close()
    }
    const source = context.createMediaStreamSource(new MediaStream([track]))
    const clean = context.createGain()
    const trim = context.createGain()
    let gate
    let reducer
    let gateThreshold = options.gate ?? -60
    let reduction = 0
    let focus = 0
    const highPass = context.createBiquadFilter()
    const bass = context.createBiquadFilter()
    const mid = context.createBiquadFilter()
    const treble = context.createBiquadFilter()
    const compressor = context.createDynamicsCompressor()
    const gain = context.createGain()
    const safety = context.createDynamicsCompressor()
    const wet = context.createGain()
    const dry = context.createGain()
    const ceiling = context.createWaveShaper()
    const analyser = context.createAnalyser()
    const destination = context.createMediaStreamDestination()
    destination.channelCount = 1
    highPass.type = 'highpass'
    highPass.Q.value = Math.SQRT1_2
    bass.type = 'lowshelf'
    bass.frequency.value = 140
    mid.type = 'peaking'
    mid.Q.value = 1.1
    treble.type = 'highshelf'
    treble.frequency.value = 4200
    compressor.knee.value = 9
    safety.threshold.value = -2
    safety.knee.value = 0
    safety.ratio.value = 20
    safety.attack.value = .001
    safety.release.value = .06
    ceiling.curve = Float32Array.from({ length: 513 }, (_, i) => Math.max(-.98, Math.min(.98, (i - 256) / 256)))
    analyser.fftSize = 1024
    source.connect(clean)
    clean.connect(trim).connect(highPass).connect(bass).connect(mid).connect(treble)
      .connect(compressor).connect(gain).connect(safety).connect(ceiling).connect(wet).connect(analyser)
    clean.connect(dry).connect(analyser)
    analyser.connect(destination)
    const initiallyEnabled = options.enabled !== false
    wet.gain.value = initiallyEnabled ? 1 : 0
    dry.gain.value = initiallyEnabled ? 0 : 1
    if (monitor) analyser.connect(context.destination)

    function update(config) {
      const set = (param, value) => param.setTargetAtTime(value, context.currentTime, .025)
      set(wet.gain, config.enabled === false ? 0 : 1)
      set(dry.gain, config.enabled === false ? 1 : 0)
      set(trim.gain, dbToGain(config.inputGain ?? 0))
      gateThreshold = config.gate ?? -60
      if (gate) set(gate.parameters.get('threshold'), gateThreshold)
      reduction = config.noiseEnabled ? (config.noiseReduction ?? 0) / 100 : 0
      focus = (config.noiseFocus ?? 0) / 100
      if (reducer) {
        set(reducer.parameters.get('amount'), reduction)
        set(reducer.parameters.get('focus'), focus)
      }
      set(highPass.frequency, config.highPass || 1)
      set(bass.gain, config.bass)
      set(mid.frequency, config.midFrequency)
      set(mid.gain, config.mid)
      set(treble.gain, config.treble)
      set(compressor.threshold, config.threshold)
      set(compressor.ratio, config.compressor ? config.ratio : 1)
      set(compressor.attack, config.attack / 1000)
      set(compressor.release, config.release / 1000)
      set(gain.gain, dbToGain(config.gain))
    }

    function bind(output) {
      consumers.add(output)
      const clone = output.clone.bind(output)
      output.clone = () => bind(clone())
      output.stop = () => {
        nativeStop.call(output)
        consumers.delete(output)
        if (!consumers.size) stop()
      }
      output.getSettings = () => ({ ...track.getSettings(), channelCount: 1, sampleRate: context.sampleRate })
      output.getConstraints = () => track.getConstraints()
      output.getCapabilities = () => track.getCapabilities()
      output.applyConstraints = (constraints) => track.applyConstraints(constraints)
      return output
    }

    try {
      update(options)
      if (window.__AURA_AUDIO_NODE) {
        reducer = window.__AURA_AUDIO_NODE(context, 'aura-noise-reducer', { amount: reduction, focus })
        gate = window.__AURA_AUDIO_NODE(context, 'aura-noise-gate', { threshold: gateThreshold })
        source.disconnect(clean)
        source.connect(reducer).connect(clean)
        trim.disconnect(highPass)
        trim.connect(gate).connect(highPass)
      } else if (context.audioWorklet) {
        // Let the signal flow while the local DSP module is loading.
        void context.audioWorklet.addModule('/__aura_streaming_v2/audio-gate.js').then(() => {
          if (closed) return
          reducer = new AudioWorkletNode(context, 'aura-noise-reducer')
          reducer.parameters.get('amount').value = reduction
          reducer.parameters.get('focus').value = focus
          gate = new AudioWorkletNode(context, 'aura-noise-gate')
          gate.parameters.get('threshold').value = gateThreshold
          source.disconnect(clean)
          source.connect(reducer).connect(clean)
          trim.disconnect(highPass)
          trim.connect(gate).connect(highPass)
        }).catch(() => {})
      }
      chains.set(update, stop)
      const output = bind(destination.stream.getAudioTracks()[0])
      track.addEventListener('ended', () => {
        const listeners = [...consumers]
        stop()
        listeners.forEach(consumer => consumer.dispatchEvent(new Event('ended')))
      }, { once: true })
      let timeout
      try {
        await Promise.race([context.resume(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Audio processing could not start')), 2500)
        })])
      } finally {
        clearTimeout(timeout)
      }
      if (closed || track.readyState !== 'live') throw new Error('Microphone stopped')
      if (meter) {
        const samples = new Float32Array(analyser.fftSize)
        timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples)
          let peak = 0
          for (const value of samples) peak = Math.max(peak, Math.abs(value))
          meter(Math.max(-60, Math.min(0, Math.round(20 * Math.log10(peak)))), Math.round(compressor.reduction))
        }, 90)
      }
      return output
    } catch (error) {
      stop()
      throw error
    }
  }

  window.__AURA_VOICE_STUDIO = Object.freeze({
    process,
    stopAll() { for (const stop of chains.values()) stop() },
    configure(config) {
      for (const update of chains.keys()) update(config)
    },
  })
})();
