(() => {
  'use strict'
  if (window.top !== window || !window.__AURA_STREAMING_BOOT) return
  let config = Object.freeze(window.__AURA_STREAMING_BOOT)
  let backgroundImage = window.__AURA_STREAMING_IMAGE
  delete window.__AURA_STREAMING_IMAGE
  delete window.__AURA_STREAMING_BOOT
  const stopTrack = MediaStreamTrack.prototype.stop
  const pipelines = new Set()
  const activeTracks = new Set()
  const voiceOptions = () => ({ ...config.voice, noiseEnabled: config.noiseSuppression })
  let microphoneTest
  let microphoneTestPending = false
  let microphoneTestGeneration = 0
  let pageActive = true

  function report(state) {
    window.__AURA_STUDIO?.status(state)
  }

  function stopAll() {
    pageActive = false
    stopMicrophoneTest()
    for (const pipeline of pipelines) pipeline.stop()
    window.__AURA_VOICE_STUDIO.stopAll()
    for (const track of activeTracks) stopTrack.call(track)
    activeTracks.clear()
  }

  function postMeter(level, reduction) {
    window.__AURA_STUDIO?.meter(level, reduction)
  }

  function stopMicrophoneTest() {
    microphoneTestGeneration++
    if (!microphoneTest) return
    microphoneTest.getTracks().forEach(track => track.stop())
    microphoneTest = undefined
    postMeter(-60, 0)
  }

  async function toggleMicrophoneTest(monitor, deviceId) {
    if (microphoneTest) {
      stopMicrophoneTest()
      report('mic-idle')
      return
    }
    if (microphoneTestPending || !pageActive) return
    microphoneTestPending = true
    report('mic-loading')
    const generation = ++microphoneTestGeneration
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true, video: false,
      }, {
        voiceTest: true, monitor: !!monitor,
      })
      if (!pageActive || generation !== microphoneTestGeneration) return stream.getTracks().forEach(track => track.stop())
      microphoneTest = stream
      for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => {
        stopMicrophoneTest()
        report('mic-idle')
      }, { once: true })
      report('mic-test')
    } catch {
      if (generation === microphoneTestGeneration) report('mic-error')
    } finally {
      microphoneTestPending = false
    }
  }

  function watchRaw(track) {
    activeTracks.add(track)
    const forget = () => activeTracks.delete(track)
    track.addEventListener('ended', forget, { once: true })
    track.stop = function () {
      forget()
      stopTrack.call(this)
      this.__auraStopDisplay?.()
    }
  }

  function transform(stream) {
    const raw = stream.getVideoTracks()[0]
    if (!raw) return stream
    const pipeline = window.__AURA_CAMERA.create(raw, config, backgroundImage, state => {
      if (state === 'idle') {
        for (const item of pipelines) if (item.closed) pipelines.delete(item)
      }
      report(state)
    })
    pipelines.add(pipeline)
    stream.removeTrack(raw)
    stream.addTrack(pipeline.track)
    return stream
  }
  async function prepare(stream, test) {
    for (const track of stream.getTracks()) watchRaw(track)
    if (!pageActive) {
      stream.getTracks().forEach(track => track.stop())
      throw new DOMException('Capture stopped', 'AbortError')
    }
    try {
      const audio = stream.getAudioTracks()[0]
      if (audio && (config.voice?.enabled || test?.voiceTest || (config.noiseSuppression && config.voice?.noiseReduction > 0))) {
        const output = await window.__AURA_VOICE_STUDIO.process(audio, voiceOptions(),
          test?.voiceTest ? postMeter : undefined, test?.monitor)
        stream.removeTrack(audio)
        stream.addTrack(output)
      }
      return await transform(stream, config)
    } catch (error) {
      stream.getTracks().forEach(track => track.stop())
      throw error
    }
  }

  async function openPreview(deviceId) {
    const existing = [...pipelines].find(p => !p.closed && p.track.readyState === 'live' &&
      (!deviceId || p.track.getSettings().deviceId === deviceId))
    if (existing) return new MediaStream([existing.track.clone()])
    return navigator.mediaDevices.getUserMedia({
      audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : true,
    })
  }
  // Avoid SDK/browser fallback to a public STUN/TURN provider. AURA's RTC
  // service remains responsible for supplying usable candidates and relays.
  const RTC = window.RTCPeerConnection
  if (RTC) {
    const hosts = new Set([location.hostname, 'lk.' + location.hostname, 'turn.' + location.hostname])
    const allowedIceUrl = url => {
      const match = /^(?:stuns?|turns?):([^:/?@#]+)(?::[0-9]+)?(?:\?transport=(?:tcp|udp))?$/i.exec(url)
      return match && hosts.has(match[1].toLowerCase())
    }
    const restrictIce = (options) => {
      if (!options?.iceServers) return options
      const iceServers = options.iceServers.flatMap(server => {
        const urls = [server.urls].flat().filter(url => typeof url === 'string' && allowedIceUrl(url))
        return urls.length ? [{ ...server, urls }] : []
      })
      return { ...options, iceServers }
    }
    const setConfiguration = RTC.prototype.setConfiguration
    RTC.prototype.setConfiguration = function (options) { return setConfiguration.call(this, restrictIce(options)) }
    window.RTCPeerConnection = class extends RTC {
      constructor(options) {
        super(restrictIce(options))
        window.__AURA_DIAGNOSTICS.add(this)
      }
      close() {
        window.__AURA_DIAGNOSTICS.remove(this)
        return super.close()
      }
    }
    if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = window.RTCPeerConnection
  }

  window.addEventListener('pagehide', stopAll, { once: true })
  window.__AURA_STREAMING = Object.freeze({
    prepare, stopAll, openPreview, toggleMicrophoneTest, stopMicrophoneTest,
    current: () => config,
    syncAudio(prefs) {
      const noiseSuppression = prefs.noiseSuppression !== false
      const echoCancellation = prefs.echoCancellation !== false
      const autoGainControl = prefs.autoGain !== false
      const capture = config.capture
      if (noiseSuppression === config.noiseSuppression && echoCancellation === capture.echoCancellation &&
          autoGainControl === capture.autoGainControl) return
      this.configure({ ...config, noiseSuppression, capture: { ...capture, echoCancellation, autoGainControl } })
      window.__AURA_STUDIO?.sync()
    },
    trackDisplay(stream) {
      for (const track of stream.getTracks()) {
        track.__auraDisplay = true
        watchRaw(track)
      }
      if (!pageActive) {
        stream.getTracks().forEach(track => track.stop())
        throw new DOMException('Capture stopped', 'AbortError')
      }
    },
    setBackgroundImage(image) { backgroundImage = image },
    configure(next) {
      const previous = config.capture
      const changedAudio = config.noiseSuppression !== next.noiseSuppression ||
        previous.echoCancellation !== next.capture.echoCancellation || previous.autoGainControl !== next.capture.autoGainControl ||
        previous.mono !== next.capture.mono
      config = Object.freeze(next)
      if (changedAudio) {
        for (const track of activeTracks) {
          if (track.kind === 'audio' && track.readyState === 'live' && !track.__auraDisplay) {
            const constraints = track.getConstraints()
            if (previous.mono && !config.capture.mono) delete constraints.channelCount
            this.constrainAudio(constraints)
            void track.applyConstraints(constraints).catch(() => {})
          }
        }
      }
      for (const pipeline of pipelines) void pipeline.configure(config, backgroundImage)
      if (config.voice) window.__AURA_VOICE_STUDIO.configure(voiceOptions())
    },
    constrainAudio(audio) {
      const { echoCancellation, autoGainControl, mono } = config.capture
      Object.assign(audio, { noiseSuppression: config.noiseSuppression, echoCancellation, autoGainControl })
      if (mono) audio.channelCount = { ideal: 1 }
    },
    constrainVideo(video) {
      window.__AURA_CAMERA.constrainVideo(video, config.capture)
    },
  })
})();
