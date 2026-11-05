(() => {
  'use strict'
  const paths = new Map()
  function polygon(ctx, points, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.closePath()
    ctx.fill()
  }

  function scene(ctx, preset, width, height) {
    const [dark, middle, light] = preset.colors
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, dark)
    gradient.addColorStop(.57, middle)
    gradient.addColorStop(1, light)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    if (preset.pattern === 'glow' || preset.pattern === 'studio') {
      const glow = ctx.createRadialGradient(width * .72, height * .28, 0, width * .72, height * .28, height * .76)
      glow.addColorStop(0, light + '99')
      glow.addColorStop(1, light + '00')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)
      return
    }
    ctx.save()
    ctx.scale(width, height)
    if (preset.pattern === 'panels' || preset.pattern === 'grid') {
      const step = preset.pattern === 'grid' ? .075 : .16
      ctx.fillStyle = light + '35'
      for (let x = step / 2; x < 1; x += step) ctx.fillRect(x, 0, .0025, 1)
      if (preset.pattern === 'grid') for (let y = .1; y < 1; y += .11) ctx.fillRect(0, y, 1, .004)
    } else if (preset.pattern === 'mountains') {
      polygon(ctx, [[0,.79],[.24,.37],[.43,.68],[.58,.43],[.82,.65],[1,.31],[1,1],[0,1]], middle)
      polygon(ctx, [[0,.85],[.18,.66],[.44,.89],[.66,.61],[.86,.78],[1,.68],[1,1],[0,1]], dark + 'd9')
    } else if (preset.pattern === 'waves' || preset.pattern === 'dunes') {
      for (let i = 0; i < 3; i++) {
        const y = .49 + i * .15
        ctx.fillStyle = [light + '55', middle + 'b0', dark + 'bc'][i]
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.bezierCurveTo(.35, y - .26, .68, y + .22, 1, y - .06)
        ctx.lineTo(1, 1); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill()
      }
    } else if (preset.pattern === 'stars') {
      ctx.fillStyle = light
      for (let i = 1; i <= 75; i++) {
        const size = i % 7 === 0 ? .004 : .002
        ctx.fillRect((i * .618) % 1, (i * .417) % 1, size, size * 1.6)
      }
    } else if (preset.pattern === 'city') {
      for (let i = 0; i < 20; i++) {
        const height = .08 + (i * .173) % .27
        const x = i * .05
        ctx.fillStyle = dark + 'dd'
        ctx.fillRect(x, 1 - height, .047, height)
        ctx.fillStyle = light + '8c'
        for (let y = 1 - height + .028; y < .98; y += .035) ctx.fillRect(x + .01, y, .006, .008)
      }
    }
    ctx.restore()
  }

  function mask(ctx, preset) {
    for (const [color, geometry, mode] of preset.layers) {
      if (!paths.has(geometry)) paths.set(geometry, new Path2D(geometry))
      const path = paths.get(geometry)
      if (mode === 'stroke') {
        ctx.strokeStyle = color
        ctx.lineWidth = .09
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.stroke(path)
      } else {
        ctx.fillStyle = color
        ctx.fill(path, mode === 'cutout' ? 'evenodd' : 'nonzero')
      }
    }
  }
  function frame(ctx, image, width, height, settings) {
    const { brightness = 100, contrast = 100, saturation = 100, zoom = 100 } = settings
    const scale = zoom / 100
    const w = width * scale
    const h = height * scale
    if (brightness !== 100 || contrast !== 100 || saturation !== 100)
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
    ctx.filter = 'none'
  }
  globalThis.__AURA_EFFECTS = Object.freeze({ scene, mask, frame })
})();
