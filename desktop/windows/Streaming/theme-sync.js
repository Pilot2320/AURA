(() => {
  'use strict'
  let timer
  let previous
  let lastActivity = -Infinity
  const send = (method, params) => {
    if (window.__AURA_DESKTOP_BOOT?.platform === 'mac')
      window.auraDesktop?.invoke(method, params).catch(() => {})
    else window.chrome.webview.postMessage({ method, params })
  }
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const pixel = document.createElement('canvas')
  pixel.width = pixel.height = 1
  const ctx = pixel.getContext('2d', { willReadFrequently: true })
  const hex = bytes => '#' + [...bytes].slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join('')
  function sample(css, base) {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 1, 1)
    if (CSS.supports('color', css)) {
      ctx.fillStyle = css
      ctx.fillRect(0, 0, 1, 1)
    }
    return hex(ctx.getImageData(0, 0, 1, 1).data)
  }
  function update() {
    if (!document.body) return
    const style = getComputedStyle(document.body)
    const token = name => style.getPropertyValue(name).trim()
    const bg = sample(token('--bg') || style.backgroundColor, system.matches ? '#101316' : '#f4f6f8')
    const text = sample(token('--text') || style.color, '#edf1f3')
    const blend = (a, b, percent) => 'color-mix(in srgb, ' + a + ' ' + percent + '%, ' + b + ')'
    const surface = sample(token('--theme-dense') || blend(bg, text, 94), bg)
    const field = sample(token('--theme-surface') || blend(bg, text, 91), surface)
    const accent = sample(token('--accent') || '#53c9bd', bg)
    const palette = {
      bg, text, surface, field, accent,
      muted: sample(token('--text-muted') || blend(text, bg, 65), bg),
      line: sample(token('--surface-soft-border') || blend(text, bg, 18), surface),
      onAccent: sample(token('--accent-contrast') || '#122623', accent),
    }
    const stamp = JSON.stringify(palette)
    if (stamp === previous) return
    previous = stamp
    send('desktopPalette', palette)
  }
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(update, 70)
  }
  function start() {
    const observer = new MutationObserver(schedule)
    observer.observe(document.documentElement, { attributes: true })
    observer.observe(document.body, { attributes: true })
    observer.observe(document.head, { childList: true, subtree: true, attributes: true })
    document.head.addEventListener('load', schedule, true)
    system.addEventListener('change', schedule)
    update()
  }
  function noteActivity(event) {
    const now = performance.now()
    if (!event.isTrusted || now - lastActivity < 1500) return
    lastActivity = now
    send('desktopActivity')
  }
  for (const event of ['pointerdown', 'keydown', 'wheel'])
    window.addEventListener(event, noteActivity, { capture: true, passive: true })
  if (root && document.body) start()
  else window.addEventListener('DOMContentLoaded', start, { once: true })
})();
