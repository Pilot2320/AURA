const cycle = 48
const crossingStart = 3
const crossingEnd = 17
const tinselStart = 20
const tinselEnd = 24
const trainRatio = 209 / 960

const bulbs = [
  [0.1, 0.103],
  [0.146, 0.089],
  [0.203, 0.072],
  [0.269, 0.028],
  [0.315, 0.02],
  [0.395, 0.072],
  [0.435, 0.089],
  [0.505, 0.101],
  [0.56, 0.091],
  [0.621, 0.061],
  [0.676, 0.015],
  [0.732, 0.045],
  [0.821, 0.09],
  [0.877, 0.079],
  [0.946, 0.113],
]

const makeParticles = (count) =>
  Array.from({ length: count }, (_, index) => ({
    x: ((index * 347 + 307) % 997) / 997,
    y: ((index * 619 + 181) % 991) / 991,
    size: 2.6 + (index % 6) * 0.85,
    speed: 14 + (index % 5) * 6,
    phase: index * 2.399,
  }))

function sprite(width, height, draw) {
  const node = document.createElement('canvas')
  node.width = width
  node.height = height
  const ctx = node.getContext('2d')
  if (ctx) draw(ctx)
  return node
}

function glow(color, inner, edge) {
  return sprite(48, 48, (ctx) => {
    const gradient = ctx.createRadialGradient(24, 24, 1, 24, 24, 24)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.22, inner)
    gradient.addColorStop(1, edge)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 48, 48)
  })
}

function paintFlake(ctx) {
  ctx.translate(12, 12)
  ctx.beginPath()
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -11)
    ctx.moveTo(-3.5, -7)
    ctx.lineTo(0, -4.3)
    ctx.lineTo(3.5, -7)
    ctx.rotate(Math.PI / 3)
  }
  ctx.lineWidth = 1.35
  ctx.strokeStyle = '#dfedff'
  ctx.stroke()
}

export function mountWinterScene(parent, shade, track, { motion, quality, onWinterTrain, onWinterPause }) {
  const html = document.documentElement
  const compact = matchMedia('(max-width: 820px)')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.className = 'aura-theme-scene__motion'
  canvas.dataset.winterMotion = ''
  let ctx, sprites
  let width = 0
  let height = 0
  let railTop = 0
  let low = false
  let running = false
  let timer = 0
  let frame = 0
  let previous = 0
  let time = 0
  let lastPassage = -1
  const snow = makeParticles(44)
  const tinsel = makeParticles(24)

  function readSprites() {
    if (sprites) return sprites
    const train = new Image()
    train.decoding = 'async'
    train.src = new URL('./express-locomotive.webp', import.meta.url).href
    sprites = {
      train,
      snow: sprite(24, 24, paintFlake),
      amber: glow('#fff2bb', '#f5b86599', '#f5b86500'),
      mint: glow('#ddf9dc', '#70d5af88', '#70d5af00'),
      red: glow('#ffe0c0', '#f4747288', '#f4747200'),
      steam: glow('#d4e0ef90', '#b3c5df44', '#b3c5df00'),
    }
    return sprites
  }

  function resize() {
    if (!running) return
    width = parent.clientWidth
    height = parent.clientHeight
    if (!width || !height) return
    railTop = track.offsetTop
    low = compact.matches || quality === 'low'
    const scale = Math.min(devicePixelRatio || 1, low ? 1 : 1.25, Math.sqrt(1_650_000 / (width * height)))
    canvas.width = Math.max(1, Math.floor(width * scale))
    canvas.height = Math.max(1, Math.floor(height * scale))
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    paint()
  }

  function paint() {
    if (!width || !height) return
    ctx.clearRect(0, 0, width, height)
    const assets = readSprites()
    const phase = time % cycle
    const artWidth = Math.max(width, height * 1.5)
    const artHeight = artWidth / 1.5
    const artX = (width - artWidth) * (compact.matches ? 0.82 : 0.5)
    const artY = (height - artHeight) * 0.5
    const lights = [assets.amber, assets.red, assets.amber, assets.mint]

    for (const [index, [nx, ny]] of bulbs.entries()) {
      const x = artX + artWidth * nx
      const y = artY + artHeight * ny
      if (x < -18 || x > width + 18 || y < -18 || y > height) continue
      const radius = 16 + (index % 3) * 3
      ctx.globalAlpha = 0.19 + 0.13 * Math.sin(time * 1.35 + index * 0.68)
      ctx.drawImage(lights[index % lights.length], x - radius, y - radius, radius * 2, radius * 2)
    }

    for (let i = 0; i < (low ? 18 : snow.length); i++) {
      const flake = snow[i]
      const x = flake.x * width + Math.sin(time * 0.65 + flake.phase) * 15
      const y = ((flake.y * height + time * flake.speed) % (height + 14)) - 7
      ctx.globalAlpha = 0.24 + (i % 4) * 0.11
      ctx.drawImage(assets.snow, x, y, flake.size, flake.size)
    }

    if (phase >= crossingStart && phase < crossingEnd && assets.train.naturalWidth) {
      const span = Math.max(184, Math.min(low ? 280 : 550, width * (low ? 0.57 : 0.38)))
      const trainHeight = span * trainRatio
      const y = railTop + 2 - trainHeight
      const progress = (phase - crossingStart) / (crossingEnd - crossingStart)
      const x = -span + (width + span) * progress
      const lanternX = x + span * 0.956
      const lanternY = y + trainHeight * 0.335
      for (let i = 0; i < (low ? 4 : 7); i++) {
        const age = (time * 0.76 + i * 0.15) % 1
        const radius = 5 + age * trainHeight * 0.27
        ctx.globalAlpha = (1 - age) * 0.57
        ctx.drawImage(
          assets.steam,
          x + span * 0.9 - age * span * 0.19 - radius,
          y - age * trainHeight * 0.92 - radius * 0.7,
          radius * 2,
          radius * 2,
        )
      }
      ctx.globalAlpha = 0.32
      ctx.fillStyle = '#0a162b'
      ctx.fillRect(x + 4, railTop, span - 8, 3)
      ctx.globalAlpha = 0.24
      ctx.drawImage(assets.amber, lanternX + 2, lanternY - 13, trainHeight * 0.8, 26)
      ctx.globalAlpha = 1
      ctx.drawImage(assets.train, x, y, span, trainHeight)
      ctx.globalAlpha = 0.56
      ctx.drawImage(assets.amber, lanternX - 12, lanternY - 12, 24, 24)
    }

    if (phase >= tinselStart && phase < tinselEnd) {
      const age = (phase - tinselStart) / (tinselEnd - tinselStart)
      const fade = Math.sin(Math.PI * age)
      for (let index = 0; index < (low ? 10 : tinsel.length); index++) {
        const strand = tinsel[index]
        const x = width * (index % 2 ? 0.73 + strand.x * 0.25 : 0.02 + strand.x * 0.26)
        const y = age * (height * 0.74 + strand.y * 120) - strand.y * height * 0.23
        const size = 7 + strand.size * 1.4
        ctx.globalAlpha = fade * (0.26 + 0.31 * Math.sin(strand.phase + age * 13) ** 2)
        ctx.strokeStyle = index % 3 ? '#ffdb94' : '#dfe9fb'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + Math.sin(age * 8 + index) * 5, y + size * 0.5, x + 2, y + size)
        ctx.stroke()
        ctx.drawImage(assets.amber, x - 5, y + size - 5, 10, 10)
      }
    }
    ctx.globalAlpha = 1
  }

  function tick(now) {
    if (!running) return
    time += Math.min((now - previous) / 1000, 0.09)
    previous = now
    const passage = Math.floor(time / cycle)
    if (
      time % cycle >= crossingStart &&
      time % cycle < crossingEnd &&
      passage !== lastPassage &&
      sprites?.train.naturalWidth
    ) {
      lastPassage = passage
      onWinterTrain?.()
    }
    paint()
    schedule()
  }

  function schedule() {
    // Wake only for the next frame, even on 120 Hz screens.
    const interval = low ? 50 : 1000 / 30
    timer = window.setTimeout(
      () => {
        frame = requestAnimationFrame(tick)
      },
      Math.max(0, interval - (performance.now() - previous)),
    )
  }

  function pause() {
    if (!running) return
    running = false
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    onWinterPause?.()
  }

  function sync() {
    const still =
      motion === 'off' ||
      html.dataset.motion === 'reduced' ||
      html.dataset.sceneMotion === 'off' ||
      (motion !== 'on' && html.dataset.motion !== 'full' && reducedMotion.matches)
    if (still || document.hidden || html.hasAttribute('data-overlay') || html.dataset.auraPaused === 'true') {
      pause()
      if (still) {
        canvas.remove()
        canvas.width = 1
        canvas.height = 1
      }
      return
    }
    if (running) return
    ctx ??= canvas.getContext('2d')
    if (!ctx) return
    running = true
    if (!canvas.isConnected) parent.insertBefore(canvas, shade)
    resize()
    previous = performance.now()
    schedule()
  }

  const observer = new MutationObserver(sync)
  observer.observe(html, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-scene-motion', 'data-overlay', 'data-aura-paused'],
  })
  addEventListener('resize', resize)
  document.addEventListener('visibilitychange', sync)
  reducedMotion.addEventListener('change', sync)
  sync()

  return () => {
    pause()
    canvas.remove()
    observer.disconnect()
    removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', sync)
    reducedMotion.removeEventListener('change', sync)
  }
}
