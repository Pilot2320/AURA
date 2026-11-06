(() => {
  const media = navigator.mediaDevices
  if (!media) return
  const send = body => window.webkit.messageHandlers.auraDisplay.postMessage(body)
  const stopTrack = MediaStreamTrack.prototype.stop
  let active, starting

  function ended(notify = true) {
    const session = active
    if (!session) return
    active = undefined
    for (const track of session.stream.getTracks()) {
      stopTrack.call(track)
      if (notify) track.dispatchEvent(new Event('ended'))
    }
    void session.audio?.close().catch(() => {})
  }

  async function share(constraints = {}) {
    if (constraints.video === false) throw new TypeError('Display capture requires video')
    if (active || starting) throw new DOMException('Демонстрация уже запущена', 'InvalidStateError')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { alpha: false })
    const audio = constraints.audio ? new AudioContext() : null
    if (audio) void audio.resume().catch(() => {})
    starting = true
    let started = false
    try {
      const frameRate = constraints.video?.frameRate
      const fps = typeof frameRate === 'number' ? frameRate : (frameRate?.ideal ?? frameRate?.max)
      const info = await send({
        action: 'start', surface: constraints.video?.displaySurface ?? '', audio: !!audio,
        fps: Number.isFinite(fps) ? Math.round(fps) : 24,
      })
      started = true
      canvas.width = info.width
      canvas.height = info.height
      const stream = canvas.captureStream(info.fps)
      const track = stream.getVideoTracks()[0]
      const originalSettings = track.getSettings.bind(track)
      track.getSettings = () => ({ ...originalSettings(), width: info.width, height: info.height, frameRate: info.fps, displaySurface: info.surface })
      const destination = audio?.createMediaStreamDestination()
      if (destination) stream.addTrack(destination.stream.getAudioTracks()[0])
      active = { canvas, context, stream, audio, destination, playAt: 0 }
      const stop = () => {
        if (active?.stream !== stream) return
        ended(false)
        void send({ action: 'stop' }).catch(() => {})
      }
      track.addEventListener('ended', stop, { once: true })
      track.__auraStopDisplay = stop
      return stream
    } catch (error) {
      if (started) void send({ action: 'stop' }).catch(() => {})
      void audio?.close().catch(() => {})
      throw new DOMException(error.message, started ? 'NotReadableError' : 'NotAllowedError')
    } finally {
      starting = false
    }
  }

  media.getDisplayMedia = share
  window.__AURA_MAC_DISPLAY = Object.freeze({
    ended,
    async frame({ jpeg }) {
      const session = active
      if (!session) return
      const image = new Image()
      image.src = 'data:image/jpeg;base64,' + jpeg
      await image.decode()
      if (active === session) session.context.drawImage(image, 0, 0)
    },
    audio({ channels, rate, count }) {
      const session = active
      if (!session?.audio || session.audio.state !== 'running' || !count) return
      const decode = chunk => new Float32Array(Uint8Array.from(atob(chunk), char => char.charCodeAt(0)).buffer)
      const planes = channels.map(decode)
      const interleaved = planes.length === 1 && count > 1
      const length = planes[0].length / (interleaved ? count : 1)
      if (!length) return
      const buffer = session.audio.createBuffer(count, length, rate)
      for (let ch = 0; ch < count; ch++) {
        if (interleaved) {
          const output = buffer.getChannelData(ch)
          for (let i = 0; i < length; i++) output[i] = planes[0][i * count + ch]
        } else if (planes[ch]) {
          buffer.copyToChannel(planes[ch], ch)
        }
      }
      const now = session.audio.currentTime
      if (session.playAt < now || session.playAt > now + .25) session.playAt = now + .035
      const source = session.audio.createBufferSource()
      source.buffer = buffer
      source.connect(session.destination)
      source.start(session.playAt)
      session.playAt += buffer.duration
    },
  })
})()
