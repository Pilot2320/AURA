(() => {
  const catalog = window.__AURA_STUDIO_ASSETS.catalog
  const { scene, mask: paintMask, frame: tune } = window.__AURA_EFFECTS
  const canvas = () => document.createElement('canvas').getContext('2d')

  // The camera retains the published track when an effect changes. This adapter
  // supplies frames to that pipeline using Vision for inference and Canvas for composition.
  window.__AURA_CAMERA_RENDERER = () => {
    const input = canvas(), output = canvas(), preview = canvas(), mask = canvas(), alpha = canvas(), plate = canvas()
    const inference = canvas(), blur = canvas()
    let options, capture, image, preset, faceMask, stopped = false, previous, face
    const api = {
      onmessage: null,
      onerror: null,
      terminate() { stopped = true; image?.close() },
      postMessage(data) { void process(data) },
    }
    const size = (ctx, width, height) => {
      if (ctx.canvas.width === width && ctx.canvas.height === height) return false
      ctx.canvas.width = width
      ctx.canvas.height = height
      return true
    }
    const reply = data => {
      if (!stopped) api.onmessage?.({ data })
      else data.result?.close()
    }

    async function process(data) {
      if (stopped) { data.frame?.close(); data.image?.close(); return }
      try {
        if (data.config) {
          options = data.config
          capture = options.capture
          image = data.image
          preset = catalog.backgrounds.find(item => item.id === options.background)
          faceMask = catalog.masks.find(item => item.id === options.mask)
          reply({ ready: true })
        } else if (data.capture) {
          if (data.capture.matte !== capture.matte) previous = undefined
          capture = data.capture
        } else {
          const result = await render(data.frame, capture)
          if (result) reply({ result })
          else reply({ skipped: true })
        }
      } catch {
        reply({ failed: true })
      } finally {
        data.frame?.close()
      }
    }

    async function render(frame, tuning) {
      const { width, height } = frame
      size(input, width, height)
      size(output, width, height)
      tune(input, frame, width, height, tuning)
      const maxSide = tuning.matte === 'detail' ? 448 : 320
      const scale = Math.min(1, maxSide / Math.max(width, height))
      const w = Math.max(1, Math.round(width * scale))
      const h = Math.max(1, Math.round(height * scale))
      size(inference, w, h)
      inference.drawImage(input.canvas, 0, 0, w, h)
      const segment = options.background !== 'off'
      const result = await window.webkit.messageHandlers.auraVision.postMessage({
        jpeg: inference.canvas.toDataURL('image/jpeg', .73).split(',')[1],
        matte: tuning.matte, segment, face: !!faceMask,
      })
      if (stopped || result.skipped) return
      output.clearRect(0, 0, width, height)
      if (segment) {
        if (!result.alpha) throw Error('Person mask unavailable')
        drawBackground(width, height, tuning)
        drawForeground(result, width, height, tuning.matte)
        output.drawImage(preview.canvas, 0, 0)
      } else {
        output.drawImage(input.canvas, 0, 0)
      }
      if (faceMask) drawMask(result.eyes, width, height)
      return createImageBitmap(output.canvas)
    }

    function drawBackground(width, height, tuning) {
      if (options.background === 'blur') {
        const reduction = 7 + tuning.blur / 4
        size(blur, Math.max(2, Math.round(width / reduction)), Math.max(2, Math.round(height / reduction)))
        blur.drawImage(input.canvas, 0, 0, blur.canvas.width, blur.canvas.height)
        output.drawImage(blur.canvas, 0, 0, width, height)
        return
      }
      if (size(plate, width, height) || !plate.ready) {
        if (image) {
          const scale = Math.max(width / image.width, height / image.height)
          const w = image.width * scale, h = image.height * scale
          plate.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
        } else if (preset) scene(plate, preset, width, height)
        plate.ready = true
      }
      output.drawImage(plate.canvas, 0, 0)
    }

    function drawForeground(result, width, height, matte) {
      const { width: w, height: h } = result
      if (size(mask, w, h) || !previous) previous = new Float32Array(w * h)
      const bytes = atob(result.alpha)
      const imageData = mask.createImageData(w, h)
      const low = matte === 'privacy' ? .57 : matte === 'detail' ? .25 : .36
      const high = matte === 'privacy' ? .85 : matte === 'detail' ? .69 : .74
      for (let i = 0; i < bytes.length; i++) {
        const value = bytes.charCodeAt(i) / 255
        const last = previous[i]
        const stable = Math.max(0, .45 * (1 - Math.abs(last - value) / .2))
        const refined = value + (last - value) * stable
        previous[i] = refined
        const t = Math.max(0, Math.min(1, (refined - low) / (high - low)))
        imageData.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t)
      }
      mask.putImageData(imageData, 0, 0)
      size(alpha, width, height)
      alpha.clearRect(0, 0, width, height)
      if (matte === 'detail' && 'filter' in alpha) alpha.filter = 'blur(1.5px)'
      alpha.drawImage(mask.canvas, 0, 0, width, height)
      if ('filter' in alpha) alpha.filter = 'none'
      size(preview, width, height)
      preview.clearRect(0, 0, width, height)
      preview.drawImage(input.canvas, 0, 0)
      preview.globalCompositeOperation = 'destination-in'
      preview.drawImage(alpha.canvas, 0, 0)
      preview.globalCompositeOperation = 'source-over'
    }

    function drawMask(eyes, width, height) {
      if (!eyes || eyes.length < 2) { face = undefined; return }
      const [left, right] = [...eyes].sort((a, b) => a[0] - b[0])
      const dx = (right[0] - left[0]) * width, dy = (right[1] - left[1]) * height
      const distance = Math.hypot(dx, dy)
      if (distance < 8) return
      const next = [(left[0] + right[0]) * width / 2, (left[1] + right[1]) * height / 2, Math.atan2(dy, dx), distance]
      const nearby = face && Math.hypot(next[0] - face[0], next[1] - face[1]) < distance * .45
      face = nearby ? next.map((value, i) => value * .72 + face[i] * .28) : next
      output.save()
      output.translate(face[0], face[1])
      output.rotate(face[2])
      output.scale(face[3], face[3])
      paintMask(output, faceMask)
      output.restore()
    }
    return api
  }
})()
