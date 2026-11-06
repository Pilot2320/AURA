(() => {
  'use strict'
  const media = window.__AURA_STREAMING
  const diagnostics = window.__AURA_DIAGNOSTICS
  const effects = window.__AURA_EFFECTS
  const html = window.__AURA_STUDIO_MARKUP
  delete window.__AURA_STUDIO_MARKUP
  const notify = (method, params = {}) => {
    if (window.__AURA_DESKTOP_BOOT?.platform === 'mac')
      window.auraDesktop?.invoke(method, params).catch(() => {})
    else window.chrome.webview.postMessage({ method, params })
  }
  const local = window.__AURA_STUDIO_ASSETS
  delete window.__AURA_STUDIO_ASSETS
  const defaults = { compressor: true, highPass: 80, bass: 0, mid: 0, midFrequency: 1500, treble: 0,
    threshold: -22, ratio: 3, attack: 12, release: 180, gain: 0, inputGain: 0, gate: -60, noiseReduction: 0, noiseFocus: 0 }
  const noiseProfiles = {
    standard: { noiseReduction: 0, noiseFocus: 0 },
    fan: { noiseReduction: 55, noiseFocus: -70 },
    keys: { noiseReduction: 45, noiseFocus: 75 },
    room: { noiseReduction: 65, noiseFocus: 0 },
  }
  const states = {
    idle: 'Предпросмотр выключен', original: 'Исходное видео', active: 'Эффекты применены',
    loading: 'Подготавливаем эффект…', error: 'Не удалось применить эффект',
  }
  let host, root, dialog, preview, pending, saveTimer, focusBefore, cameraState = 'idle'
  let imageAvailable = !!window.__AURA_STUDIO_HAS_IMAGE
  delete window.__AURA_STUDIO_HAS_IMAGE
  let generation = 0
  let tab = 'audio'
  let catalog, loadingCatalog
  let history = []
  const $ = selector => root.querySelector(selector)

  function flush() {
    clearTimeout(saveTimer)
    saveTimer = undefined
    const { background, mask, capture, noiseSuppression, voice } = media.current()
    notify('studioSave', { background, mask, capture, noiseSuppression, voice })
  }

  function patch(fields, voice, capture) {
    const current = media.current()
    media.configure({ ...current, ...fields, voice: { ...current.voice, ...voice },
      capture: capture ? { ...current.capture, ...capture } : current.capture })
    clearTimeout(saveTimer)
    saveTimer = setTimeout(flush, 220)
    sync()
  }

  function numeric(group, key, label, min, max, step, unit, kind = 'voice', knob = false) {
    const row = document.createElement('label')
    row.className = knob ? 'knob' : 'parameter'
    const caption = document.createElement('span')
    caption.textContent = label
    const input = document.createElement('input')
    input.type = 'range'
    Object.assign(input, { min, max, step })
    input.dataset[kind] = key
    input.setAttribute('aria-label', label)
    const value = document.createElement('output')
    if (knob) {
      const ns = 'http://www.w3.org/2000/svg'
      const dial = document.createElementNS(ns, 'svg')
      dial.setAttribute('viewBox', '0 0 56 56')
      dial.setAttribute('aria-hidden', 'true')
      const arc = document.createElementNS(ns, 'path')
      arc.setAttribute('d', 'M11 45 A24 24 0 1 1 45 45')
      arc.setAttribute('stroke', 'currentColor')
      arc.setAttribute('stroke-opacity', '.28')
      arc.setAttribute('stroke-width', '2')
      arc.setAttribute('fill', 'none')
      const needle = document.createElementNS(ns, 'line')
      for (const [attr, val] of Object.entries({ x1: 28, y1: 17, x2: 28, y2: 7, stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }))
        needle.setAttribute(attr, val)
      dial.append(arc, needle)
      row.append(dial, caption, value, input)
      let drag
      input.addEventListener('pointerdown', event => {
        if (event.button !== 0) return
        event.preventDefault()
        input.focus({ preventScroll: true })
        input.setPointerCapture(event.pointerId)
        drag = { y: event.clientY, x: event.clientX, start: input.valueAsNumber }
      })
      input.addEventListener('pointermove', event => {
        if (!drag) return
        const offset = drag.y - event.clientY + (event.clientX - drag.x) * .5
        input.value = String(Math.max(min, Math.min(max, min + step * Math.round((drag.start - min + offset * (max - min) / 115) / step))))
        input.dispatchEvent(new Event('input'))
      })
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) input.addEventListener(name, () => { drag = undefined })
      input.addEventListener('dblclick', () => patch({}, { [key]: defaults[key] }))
    } else row.append(caption, input, value)
    const update = () => {
      const number = input.valueAsNumber
      value.textContent = key === 'noiseFocus' ? (number === 0 ? 'Баланс' : (number < 0 ? 'Гул ' : 'Щелчки ') + Math.abs(number) + '%') :
        (key === 'highPass' && number === 0) || (key === 'gate' && number === -60) ? 'Выкл.' :
        unit === ':1' ? number + ':1' : (unit === 'дБ' && number > 0 ? '+' : '') + number + ' ' + unit
      input.setAttribute('aria-valuetext', value.textContent)
      row.querySelector('line')?.setAttribute('transform', 'rotate(' + (-135 + (number - min) * 270 / (max - min)) + ' 28 28)')
    }
    input.addEventListener('input', () => {
      const value = { [key]: input.valueAsNumber }
      if (kind === 'capture') patch({}, undefined, value)
      else patch({}, value)
    })
    row.refresh = update
    group.append(row)
  }

  function sync() {
    if (!root) return
    const options = media.current()
    for (const input of root.querySelectorAll('[data-voice]')) {
      const value = options.voice[input.dataset.voice]
      if (input.type === 'checkbox') input.checked = value
      else {
        input.value = value
        input.closest('label').refresh()
      }
    }
    $('[data-field="noiseSuppression"]').checked = options.noiseSuppression
    $('[data-noise-state]').textContent = options.noiseSuppression ? 'Включено' : 'Выключено'
    $('[data-noise-profile]').value = Object.entries(noiseProfiles).find(([, values]) =>
      values.noiseReduction === options.voice.noiseReduction && values.noiseFocus === options.voice.noiseFocus)?.[0] ?? 'custom'
    for (const input of root.querySelectorAll('[data-capture]')) {
      const value = options.capture[input.dataset.capture]
      if (input.type === 'checkbox') input.checked = value
      else {
        input.value = value
        input.closest('label').refresh?.()
      }
    }
    $('video').toggleAttribute('data-mirror', options.capture.mirrorPreview)
    for (const button of root.querySelectorAll('[data-bg]')) button.setAttribute('aria-pressed', button.dataset.bg === options.background)
    for (const button of root.querySelectorAll('[data-mask]')) button.setAttribute('aria-pressed', button.dataset.mask === options.mask)
    $('[data-mask-title]').textContent = catalog?.masks.find(mask => mask.id === options.mask)?.title ?? ''
  }

  function addEffect(group, kind, preset) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset[kind] = preset.id
    const swatch = document.createElement('span')
    swatch.className = 'swatch'
    const canvas = document.createElement('canvas')
    canvas.width = 100
    canvas.height = 62
    const ctx = canvas.getContext('2d')
    if (kind === 'bg') effects.scene(ctx, preset, 100, 62)
    else {
      ctx.fillStyle = '#303645'
      ctx.fillRect(0, 0, 100, 62)
      ctx.translate(50, 44)
      ctx.scale(17, 17)
      effects.mask(ctx, preset)
    }
    swatch.append(canvas)
    button.append(swatch, preset.title)
    group.append(button)
  }

  async function loadCatalog() {
    if (catalog || loadingCatalog) return
    loadingCatalog = true
    try {
      if (local) catalog = local.catalog
      else {
        const response = await fetch('/__aura_streaming_v2/catalog.json')
        if (!response.ok) throw Error('Catalog unavailable')
        catalog = await response.json()
      }
      $('[data-scenes]').replaceChildren()
      for (const preset of catalog.backgrounds) addEffect($('[data-scenes]'), 'bg', preset)
      for (const preset of catalog.masks) addEffect($('[data-masks]'), 'mask', preset)
      sync()
    } catch {
      $('[data-scenes]').textContent = 'Каталог не загрузился. Откройте студию заново.'
    } finally {
      loadingCatalog = false
    }
  }

  function status(next) {
    if (next.startsWith('mic-')) {
      if (!root) return
      $('[data-mic]').textContent = next === 'mic-test' ? 'Остановить тест' : 'Начать тест'
      $('[data-mic]').disabled = next === 'mic-loading'
      $('[data-monitor]').disabled = next === 'mic-test' || next === 'mic-loading'
      $('[data-mic-device]').disabled = next === 'mic-test' || next === 'mic-loading'
      $('[data-mic-state]').textContent = ({
        'mic-test': 'Микрофон работает · тест локальный',
        'mic-loading': 'Подключаем микрофон…',
        'mic-error': 'Микрофон недоступен. Проверьте устройство и разрешения.',
        'mic-idle': 'Проверьте сигнал перед звонком или эфиром.',
      })[next]
      if (next === 'mic-idle' || next === 'mic-error') meter(-60, 0)
      if (next === 'mic-test') void devices('audioinput')
      return
    }
    cameraState = next
    if (!root || !(preview || pending)) return
    $('[data-camera-state]').textContent = states[next] || states.idle
    $('[data-camera-note]').textContent = next === 'error' ?
      'Вместо исходного видео показывается чёрный кадр. Выберите другой эффект или проверьте камеру и настройки графики.' :
      'Эффекты меняются и в предпросмотре, и на открытой видеодорожке.'
  }

  function meter(level, reduction) {
    if (!root || !dialog.open) return
    $('meter').value = level
    $('[data-level]').textContent = level + ' dBFS'
    $('[data-reduction]').textContent = 'Сжатие · ' + reduction + ' дБ'
  }

  async function devices(kind = 'videoinput') {
    try {
      const audio = kind === 'audioinput'
      const list = (await navigator.mediaDevices.enumerateDevices()).filter(item => item.kind === kind && item.deviceId)
      const select = $(audio ? '[data-mic-device]' : '[data-device]')
      const saved = select.value
      select.replaceChildren(new Option(audio ? 'Системный микрофон' : 'Системная камера', ''))
      list.forEach((device, i) => select.add(new Option(device.label || (audio ? 'Микрофон ' : 'Камера ') + (i + 1), device.deviceId)))
      if ([...select.options].some(option => option.value === saved)) select.value = saved
    } catch { /* The default device is still usable. */ }
  }

  function stopPreview() {
    generation++
    pending = false
    preview?.getTracks().forEach(track => track.stop())
    preview = undefined
    $('video').srcObject = null
    $('[data-preview-empty]').hidden = false
    $('[data-preview]').textContent = 'Включить предпросмотр'
    $('[data-preview]').disabled = false
    $('[data-camera-state]').textContent = states.idle
  }

  async function startPreview() {
    if (pending || !dialog.open) return
    const ticket = ++generation
    pending = true
    $('[data-preview]').disabled = true
    $('[data-camera-state]').textContent = 'Подключаем камеру…'
    try {
      const stream = await media.openPreview($('[data-device]').value)
      if (ticket !== generation || !dialog.open) return stream.getTracks().forEach(track => track.stop())
      preview = stream
      $('video').srcObject = stream
      $('[data-preview-empty]').hidden = true
      $('[data-preview]').textContent = 'Выключить предпросмотр'
      status(cameraState)
      stream.getVideoTracks()[0].addEventListener('ended', stopPreview, { once: true })
      void devices()
    } catch (error) {
      if (ticket !== generation) return
      $('[data-camera-state]').textContent = error.name === 'NotAllowedError' ? 'Доступ к камере отклонён' : 'Камера недоступна'
    } finally {
      if (ticket === generation) {
        pending = false
        $('[data-preview]').disabled = false
      }
    }
  }

  function selectTab(value) {
    tab = value
    for (const button of root.querySelectorAll('[data-tab]')) button.setAttribute('aria-pressed', button.dataset.tab === value)
    for (const page of root.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== value
    if (value !== 'video') stopPreview()
    if (value !== 'audio') {
      media.stopMicrophoneTest()
      status('mic-idle')
    }
    if (value === 'audio') void devices('audioinput')
    if (value === 'video') void devices()
    if (value === 'network') {
      history = []
      $('[data-ping]').textContent = 'Измеряем…'
      renderStats({})
      diagnostics.start(renderStats, latency => {
        $('[data-ping]').textContent = latency == null ? 'Нет ответа' : latency + ' мс'
      })
    } else diagnostics.stop()
  }

  function renderStats({ kbps, streams, rtt, best }) {
    $('[data-rtt]').textContent = rtt == null ? '—' : rtt + ' мс'
    $('[data-bitrate]').textContent = kbps == null ? '—' : kbps.toLocaleString('ru-RU') + ' кбит/с'
    $('[data-streams]').textContent = streams ? 'Активных RTP-слоёв: ' + streams : 'Начните звонок или эфир с камерой.'
    $('[data-encoder]').textContent = best?.width && best.height ?
      best.width + ' × ' + best.height + (best.fps ? ' · ' + Math.round(best.fps) + ' кадр/с' : '') : '—'
    const reason = { none: 'без ограничения', cpu: 'нагрузка на процессор', bandwidth: 'пропускная способность', other: 'ограничение кодировщика' }
    $('[data-limitation]').textContent = best ?
      [best.codec?.split('/')[1], reason[best.reason]].filter(Boolean).join(' · ') || 'Видеодорожка отправляется.' :
      'Данные появляются при публикации камеры.'
    if (!streams) history = []
    if (kbps != null) {
      history.push(kbps)
      if (history.length > 30) history.shift()
    }
    const chart = $('[data-history]')
    const peak = Math.max(1, ...history)
    chart.replaceChildren(...history.map((value, index) => {
      const bar = document.createElement('span')
      bar.style.gridColumn = String(31 - history.length + index)
      bar.style.height = Math.max(2, value / peak * 100) + '%'
      bar.title = value + ' кбит/с'
      return bar
    }))
    $('[data-history-note]').textContent = history.length ? 'Пик: ' + peak.toLocaleString('ru-RU') + ' кбит/с' :
      'График появится после начала отправки видео.'
  }

  function mount() {
    host = document.createElement('aura-desktop-studio')
    root = host.attachShadow({ mode: 'open' })
    const stylesheet = document.createElement(local ? 'style' : 'link')
    if (local) stylesheet.textContent = local.css
    else {
      stylesheet.rel = 'stylesheet'
      stylesheet.href = '/__aura_streaming_v2/studio.css'
    }
    const markup = document.createElement('template')
    markup.innerHTML = html
    root.append(stylesheet, markup.content)
    document.body.append(host)
    dialog = $('dialog')
    numeric($('[data-eq]'), 'highPass', 'Срез низких', 0, 220, 5, 'Гц')
    numeric($('[data-eq]'), 'bass', 'Низкие · 140 Гц', -12, 12, 1, 'дБ')
    numeric($('[data-eq]'), 'mid', 'Средние', -12, 12, 1, 'дБ')
    numeric($('[data-eq]'), 'midFrequency', 'Частота средних', 200, 4500, 50, 'Гц')
    numeric($('[data-eq]'), 'treble', 'Высокие · 4,2 кГц', -12, 12, 1, 'дБ')
    numeric($('[data-compressor]'), 'threshold', 'Порог', -48, 0, 1, 'дБ', 'voice', true)
    numeric($('[data-compressor]'), 'ratio', 'Степень', 1, 12, 1, ':1', 'voice', true)
    numeric($('[data-compressor]'), 'attack', 'Атака', 1, 100, 1, 'мс', 'voice', true)
    numeric($('[data-compressor]'), 'release', 'Восст.', 30, 750, 10, 'мс', 'voice', true)
    numeric($('[data-gain]'), 'gain', 'Выход', -18, 12, 1, 'дБ')
    numeric($('[data-input]'), 'inputGain', 'Усиление входа', -18, 12, 1, 'дБ')
    numeric($('[data-input]'), 'gate', 'Порог гейта', -60, -25, 1, 'дБ')
    numeric($('[data-noise-controls]'), 'noiseReduction', 'Сила обработки', 0, 100, 1, '%')
    numeric($('[data-noise-controls]'), 'noiseFocus', 'Акцент фильтра', -100, 100, 5, '%')
    const camera = $('[data-camera-controls]')
    numeric(camera, 'brightness', 'Яркость', 65, 145, 1, '%', 'capture')
    numeric(camera, 'contrast', 'Контраст', 70, 150, 1, '%', 'capture')
    numeric(camera, 'saturation', 'Насыщенность', 0, 150, 1, '%', 'capture')
    numeric(camera, 'zoom', 'Кадрирование', 100, 180, 1, '%', 'capture')
    numeric(camera, 'blur', 'Сила размытия', 15, 100, 1, '%', 'capture')
    root.addEventListener('change', ({ target }) => {
      if (target.matches('input[type=checkbox][data-voice]')) patch({}, { [target.dataset.voice]: target.checked })
      if (target.dataset.field === 'noiseSuppression') patch({ noiseSuppression: target.checked })
      if (target.matches('[data-noise-profile]') && Object.hasOwn(noiseProfiles, target.value))
        patch({ noiseSuppression: true }, noiseProfiles[target.value])
      if (target.matches('select[data-capture], input[type=checkbox][data-capture]')) {
        const key = target.dataset.capture
        const value = target.type === 'checkbox' ? target.checked :
          typeof media.current().capture[key] === 'number' ? Number(target.value) : target.value
        patch({}, undefined, { [key]: value })
      }
      if (target.matches('[data-device]') && preview) { stopPreview(); void startPreview() }
    })
    for (const button of root.querySelectorAll('[data-tab]')) button.onclick = () => selectTab(button.dataset.tab)
    root.addEventListener('click', event => {
      const button = event.target.closest('button[data-bg], button[data-mask]')
      if (!button) return
      if (button.dataset.mask) { patch({ mask: button.dataset.mask }); return }
      if (button.dataset.bg === 'image' && !imageAvailable) {
        if (event.isTrusted) notify('studioBackground')
        return
      }
      patch({ background: button.dataset.bg })
    })
    $('[data-image]').onclick = event => { if (event.isTrusted) notify('studioBackground') }
    $('[data-reset]').onclick = () => patch({}, defaults)
    $('[data-preview]').onclick = () => { if (preview) stopPreview(); else void startPreview() }
    $('[data-mic]').onclick = () => {
      void media.toggleMicrophoneTest($('[data-monitor]').checked, $('[data-mic-device]').value)
    }
    $('[data-close]').onclick = () => dialog.close()
    dialog.addEventListener('close', () => {
      if (saveTimer != null) flush()
      stopPreview()
      diagnostics.stop()
      media.stopMicrophoneTest()
      status('mic-idle')
      notify('studioOpen', { open: false })
      focusBefore?.focus({ preventScroll: true })
    })
  }

  window.__AURA_STUDIO = Object.freeze({
    toggle() {
      if (dialog?.open) dialog.close()
      else this.show(tab)
    },
    show(nextTab = tab) {
      if (!dialog) mount()
      if (dialog.open) { selectTab(nextTab); return }
      focusBefore = document.activeElement
      const data = document.documentElement.dataset
      host.toggleAttribute('data-solid', data.solid === 'true')
      host.toggleAttribute('data-reduce-motion', ['off', 'none', 'reduce'].includes(data.motion))
      sync()
      dialog.showModal()
      selectTab(nextTab)
      void loadCatalog()
      notify('studioOpen', { open: true })
    },
    status, meter, sync,
    close() { if (dialog?.open) dialog.close() },
    flush() { if (saveTimer != null) flush() },
    setImageAvailable(value) { imageAvailable = value },
    background(image) {
      imageAvailable = true
      media.setBackgroundImage(image)
      patch({ background: 'image' })
    },
    imageError() {
      if (root) $('[data-camera-note]').textContent = 'Не удалось открыть изображение. Выберите PNG или JPEG до 12 МБ.'
    },
  })
})();
