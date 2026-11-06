(() => {
  'use strict'
  const stopTrack = MediaStreamTrack.prototype.stop
  const { frame: tuneFrame } = window.__AURA_EFFECTS

  function constrainVideo(constraints, capture) {
    const prefer = (key, ideal) => {
      const previous = constraints[key]
      constraints[key] = typeof previous === 'object' ? { ...previous, ideal } : { ideal }
    }
    prefer('height', capture.height)
    prefer('width', Math.round(capture.height * 16 / 9))
    prefer('frameRate', capture.fps)
  }

  // One outgoing track per capture. Reconfiguring effects never replaces the
  // published track and never briefly publishes the original background.
  function create(raw, initial, image, report) {
    const video = document.createElement('video')
    video.muted = video.playsInline = true
    video.srcObject = new MediaStream([raw])
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { alpha: false })
    const track = canvas.captureStream(0).getVideoTracks()[0]
    const consumers = new Set()
    const nativeFrame = window.__AURA_CAMERA_RENDERER ? document.createElement('canvas') : null
    const nativeContext = nativeFrame?.getContext('2d', { alpha: false })
    const bitmapFromVideo = (width, height) => {
      if (!nativeContext) return createImageBitmap(video, { resizeWidth: width, resizeHeight: height })
      if (nativeFrame.width !== width || nativeFrame.height !== height) {
        nativeFrame.width = width
        nativeFrame.height = height
      }
      nativeContext.drawImage(video, 0, 0, width, height)
      return createImageBitmap(nativeFrame)
    }
    let options
    let imageUrl
    let worker
    let ready = false
    let pending = false
    let failed = false
    let status = ''
    let closed = false
    let request
    let deadline
    let last = -Infinity

    function state(next) {
      if (status !== next) report(next)
      status = next
    }

    function stopWorker() {
      clearTimeout(deadline)
      worker?.terminate()
      worker = undefined
      ready = pending = false
    }

    function blank() {
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      track.requestFrame()
    }

    function failure() {
      stopWorker()
      if (closed) return
      failed = true
      blank()
      state('error')
    }

    function stop() {
      if (closed) return
      closed = true
      stopWorker()
      if (request != null) video.cancelVideoFrameCallback(request)
      video.pause()
      video.srcObject = null
      raw.stop()
      for (const output of consumers) stopTrack.call(output)
      consumers.clear()
      state('idle')
    }

    function bind(output) {
      window.__AURA_DIAGNOSTICS.track(output)
      consumers.add(output)
      const clone = output.clone.bind(output)
      output.clone = () => bind(clone())
      output.stop = () => {
        stopTrack.call(output)
        consumers.delete(output)
        if (!consumers.size) stop()
      }
      output.getSettings = () => ({
        ...raw.getSettings(), width: canvas.width, height: canvas.height,
        frameRate: Math.min(raw.getSettings().frameRate ?? options.capture.fps, options.capture.fps),
      })
      output.getConstraints = () => raw.getConstraints()
      output.getCapabilities = () => raw.getCapabilities()
      output.applyConstraints = constraints => raw.applyConstraints(constraints)
      return output
    }

    function draw(frame, width, height, tuning) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      if (tuning) tuneFrame(ctx, frame, width, height, tuning)
      else ctx.drawImage(frame, 0, 0, width, height)
      track.requestFrame()
    }

    function frame(now) {
      if (closed || raw.readyState !== 'live') return
      request = video.requestVideoFrameCallback(frame)
      const capture = options.capture
      const period = 1000 / capture.fps
      if (failed || pending || now - last < period - 1) return
      const width = video.videoWidth
      const height = video.videoHeight
      if (!width || !height) return
      last = now - last < period * 2 ? last + period : now
      const scale = Math.min(1, capture.height / height, capture.height * 16 / 9 / width)
      const w = Math.max(1, Math.round(width * scale))
      const h = Math.max(1, Math.round(height * scale))
      if (!worker) {
        draw(video, w, h, capture)
        state('original')
        return
      }
      if (!ready) return
      pending = true
      const current = worker
      bitmapFromVideo(w, h).then(bitmap => {
        if (worker !== current || closed) return bitmap.close()
        try {
          current.postMessage({ frame: bitmap, timestamp: now }, [bitmap])
          deadline = setTimeout(failure, 4500)
        } catch {
          bitmap.close()
          failure()
        }
      }).catch(() => { if (worker === current) failure() })
    }

    async function configure(next, nextImage) {
      if (closed) return
      const previous = options?.capture
      const rebuild = !options || options.background !== next.background || options.mask !== next.mask ||
        (next.background === 'image' && nextImage !== imageUrl)
      options = next
      imageUrl = nextImage
      if (previous && (previous.height !== next.capture.height || previous.fps !== next.capture.fps)) {
        const constraints = raw.getConstraints()
        constrainVideo(constraints, next.capture)
        void raw.applyConstraints(constraints).catch(() => {})
      }
      if (!rebuild) {
        if (ready && previous !== next.capture) worker?.postMessage({ capture: next.capture })
        return
      }
      stopWorker()
      failed = false
      if (next.background === 'off' && next.mask === 'off') {
        state('original')
        return
      }
      blank()
      state('loading')
      let current
      try {
        current = worker = window.__AURA_CAMERA_RENDERER?.() ??
          new Worker(new URL('/__aura_streaming_v2/worker.js', location.origin))
        current.onerror = () => { if (worker === current) failure() }
        current.onmessage = ({ data }) => {
          if (worker !== current || closed) return data.result?.close()
          clearTimeout(deadline)
          if (data.failed) return failure()
          if (data.skipped) { pending = false; return }
          if (data.ready) {
            current.postMessage({ capture: options.capture })
            ready = true
            return
          }
          const result = data.result
          if (!result) return failure()
          try {
            draw(result, result.width, result.height)
            state('active')
          } finally {
            result.close()
            pending = false
          }
        }
        deadline = setTimeout(failure, 20000)
        if (next.background === 'image') {
          const localImage = new Image()
          localImage.src = nextImage
          await localImage.decode()
          const bitmap = await createImageBitmap(localImage)
          if (worker !== current || closed) return bitmap.close()
          current.postMessage({ config: next, image: bitmap }, [bitmap])
        } else {
          current.postMessage({ config: next })
        }
      } catch {
        if (worker === current) failure()
      }
    }

    const initialSettings = raw.getSettings()
    canvas.width = initialSettings.width || 640
    canvas.height = initialSettings.height || 360
    blank()
    bind(track)
    raw.addEventListener('ended', () => {
      const listeners = [...consumers]
      stop()
      listeners.forEach(output => output.dispatchEvent(new Event('ended')))
    }, { once: true })
    void configure(initial, image)
    video.play().then(() => {
      if (!closed) request = video.requestVideoFrameCallback(frame)
    }).catch(failure)
    return { track, configure, stop, get closed() { return closed } }
  }
  window.__AURA_CAMERA = Object.freeze({ create, constrainVideo })
})();
