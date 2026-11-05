'use strict'

self.exports = {}
importScripts('./vision.js', './effects.js')
const { FilesetResolver, ImageSegmenter, FaceDetector } = self.exports
const assets = new URL('.', self.location.href).href.replace(/\/$/, '')
const { scene, mask: paintMask, frame: tuneFrame } = self.__AURA_EFFECTS
let segmenter, detector, options, tuning, backgroundImage, scenePreset, maskPreset
let output, foreground, maskCanvas, inference, blurBuffer, adjusted, plate
let maskImage, previousMask, face
let plateReady = false

function canvas() {
  return new OffscreenCanvas(1, 1).getContext('2d')
}

async function initialize(config, image) {
  options = config
  tuning = config.capture
  backgroundImage = image
  const [files, catalog] = await Promise.all([
    FilesetResolver.forVisionTasks(assets),
    fetch(assets + '/catalog.json').then(response => {
      if (!response.ok) throw new Error('Effect catalog unavailable')
      return response.json()
    }),
  ])
  scenePreset = catalog.backgrounds.find(item => item.id === options.background)
  maskPreset = catalog.masks.find(item => item.id === options.mask)
  if (options.background !== 'off') {
    segmenter = await ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: assets + '/selfie_segmenter.tflite' },
      runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
    })
  }
  if (maskPreset) {
    detector = await FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: assets + '/blaze_face_short_range.tflite' },
      runningMode: 'VIDEO', minDetectionConfidence: 0.65,
    })
  }
  output = canvas()
  foreground = canvas()
  maskCanvas = canvas()
  inference = canvas()
  blurBuffer = canvas()
  adjusted = canvas()
  plate = canvas()
}

function resize(context, width, height) {
  if (context.canvas.width === width && context.canvas.height === height) return false
  context.canvas.width = width
  context.canvas.height = height
  return true
}

function cutout(frame, input, timestamp, width, height) {
  foreground.clearRect(0, 0, width, height)
  segmenter.segmentForVideo(input, timestamp, ({ confidenceMasks }) => {
    const mask = confidenceMasks?.at(-1)
    if (!mask) throw new Error('Foreground mask missing')
    const values = mask.getAsFloat32Array()
    if (resize(maskCanvas, mask.width, mask.height) || !maskImage) {
      maskImage = maskCanvas.createImageData(mask.width, mask.height)
      previousMask = new Float32Array(values.length)
    }
    const mode = tuning?.matte
    const low = mode === 'privacy' ? .56 : mode === 'detail' ? .28 : .36
    const high = mode === 'privacy' ? .82 : mode === 'detail' ? .68 : .74
    const stride = mask.width
    for (let i = 0; i < values.length; i++) {
      let value = values[i]
      // Refine only uncertain edge pixels. Keep solid foreground intact.
      if (value > .15 && value < .9 && i >= stride && i < values.length - stride && i % stride > 0 && i % stride < stride - 1)
        value = .68 * value + .08 * (values[i - 1] + values[i + 1] + values[i - stride] + values[i + stride])
      const last = previousMask[i]
      // Follow movement immediately, damp small fluctuations in a stable contour.
      const delta = Math.abs(last - value)
      const history = Math.max(0, .52 * (1 - delta / .2))
      const refined = value + (last - value) * history
      previousMask[i] = refined
      const t = Math.max(0, Math.min(1, (refined - low) / (high - low)))
      maskImage.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t)
    }
    maskCanvas.putImageData(maskImage, 0, 0)
    foreground.imageSmoothingQuality = 'high'
    foreground.drawImage(maskCanvas.canvas, 0, 0, width, height)
    foreground.globalCompositeOperation = 'source-in'
    foreground.drawImage(frame, 0, 0)
    foreground.globalCompositeOperation = 'source-over'
  })
}

function drawBackground(frame, width, height) {
  if (options.background === 'blur') {
    const strength = tuning?.blur ?? 55
    const reduction = 6 + strength / 5
    resize(blurBuffer, Math.max(2, Math.round(width / reduction)), Math.max(2, Math.round(height / reduction)))
    blurBuffer.imageSmoothingQuality = 'high'
    blurBuffer.drawImage(frame, 0, 0, blurBuffer.canvas.width, blurBuffer.canvas.height)
    const radius = Math.max(3, Math.round(height * strength / 1550))
    output.filter = 'blur(' + radius + 'px)'
    const edge = radius * 2
    output.drawImage(blurBuffer.canvas, -edge, -edge, width + 2 * edge, height + 2 * edge)
    output.filter = 'none'
    return
  }
  if (resize(plate, width, height) || !plateReady) {
    if (backgroundImage) {
      const scale = Math.max(width / backgroundImage.width, height / backgroundImage.height)
      const w = backgroundImage.width * scale
      const h = backgroundImage.height * scale
      plate.drawImage(backgroundImage, (width - w) / 2, (height - h) / 2, w, h)
    } else if (scenePreset) {
      scene(plate, scenePreset, width, height)
    }
    plateReady = true
  }
  output.drawImage(plate.canvas, 0, 0)
}

function drawMask(input, timestamp, width, height) {
  const eyes = detector.detectForVideo(input, timestamp).detections[0]?.keypoints
  if (!eyes || eyes.length < 2) { face = undefined; return }
  const [left, right] = eyes[0].x <= eyes[1].x ? eyes : [eyes[1], eyes[0]]
  const dx = (right.x - left.x) * width
  const dy = (right.y - left.y) * height
  const size = Math.hypot(dx, dy)
  if (size < 8) return
  const next = [(left.x + right.x) * width / 2, (left.y + right.y) * height / 2, Math.atan2(dy, dx), size]
  const nearby = face && Math.hypot(next[0] - face[0], next[1] - face[1]) < size * .45
  face = nearby ? next.map((value, i) => value * .72 + face[i] * .28) : next
  output.save()
  output.translate(face[0], face[1])
  output.rotate(face[2])
  output.scale(face[3], face[3])
  paintMask(output, maskPreset)
  output.restore()
}

function process(frame, timestamp) {
  const { width, height } = frame
  resize(output, width, height)
  if (resize(foreground, width, height)) { previousMask?.fill(0); face = undefined }
  const detail = tuning?.matte === 'detail'
  const scale = Math.min(1, (detail ? 448 : 320) / Math.max(width, height))
  resize(inference, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
  let image = frame
  if (tuning && [tuning.zoom, tuning.brightness, tuning.contrast, tuning.saturation].some(value => value !== 100)) {
    resize(adjusted, width, height)
    tuneFrame(adjusted, frame, width, height, tuning)
    image = adjusted.canvas
  }
  inference.drawImage(image, 0, 0, inference.canvas.width, inference.canvas.height)
  output.clearRect(0, 0, width, height)
  if (segmenter) {
    drawBackground(image, width, height)
    cutout(image, inference.canvas, timestamp, width, height)
    output.drawImage(foreground.canvas, 0, 0)
  } else {
    output.drawImage(image, 0, 0)
  }
  if (detector) drawMask(inference.canvas, timestamp, width, height)
  return output.canvas.transferToImageBitmap()
}

self.onmessage = async ({ data }) => {
  const { frame, timestamp, config, image, capture } = data
  try {
    if (config) {
      await initialize(config, image)
      self.postMessage({ ready: true })
    } else if (capture) {
      tuning = capture
    } else {
      const result = process(frame, timestamp)
      self.postMessage({ result }, [result])
    }
  } catch {
    self.postMessage({ failed: true })
  } finally {
    frame?.close()
  }
}
