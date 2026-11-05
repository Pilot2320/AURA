/* AURA desktop bridge. Один файл для macOS (WKWebView) и Windows (WebView2).
   Каноническая копия: desktop/bridge/aura-bridge.js
   Протокол: desktop/PROTOCOL.md */
(function () {
  'use strict'
  if (window.auraDesktop && window.auraDesktop.__installed) return

  var pending = new Map()
  var listeners = new Map()
  var seq = 1
  var tracks = new Set()
  var prefs = null
  var prefsWait = null
  var pttDown = false
  var unread = 0
  var seenMessages = new WeakSet()
  var messagesArmed = false
  var suppressUntil = 0
  var lastDeviceReport = 0

  function boot() {
    return window.__AURA_DESKTOP_BOOT || { platform: 'unknown', version: '' }
  }

  function post(message) {
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.aura) {
        window.webkit.messageHandlers.aura.postMessage(message)
        return
      }
    } catch (err) {
      /* WKWebView может бросить, если обработчик ещё не готов */
    }
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage(message)
    }
  }

  function callNative(method, params) {
    var id = String(++seq)
    return new Promise(function (resolve, reject) {
      pending.set(id, { resolve: resolve, reject: reject })
      post({ id: id, method: method, params: params == null ? {} : params })
      setTimeout(function () {
        if (!pending.has(id)) return
        pending.delete(id)
        reject(new Error('Мост AURA не ответил'))
      }, 15000)
    })
  }

  function decode(b64) {
    var bin = atob(b64)
    var bytes = new Uint8Array(bin.length)
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return JSON.parse(new TextDecoder().decode(bytes))
  }

  function emit(event, payload) {
    var list = listeners.get(event)
    if (!list) return
    list.slice().forEach(function (fn) {
      try {
        fn(payload)
      } catch (err) {
        /* слушатель страницы не должен ронять мост */
      }
    })
  }

  var api = {
    __installed: true,
    platform: boot().platform,
    appVersion: boot().version,
    invoke: callNative,
    on: function (event, fn) {
      var list = listeners.get(event) || []
      list.push(fn)
      listeners.set(event, list)
      return function () {
        var cur = listeners.get(event) || []
        listeners.set(event, cur.filter(function (item) { return item !== fn }))
      }
    },
    __resolve: function (id, b64) {
      var item = pending.get(String(id))
      if (!item) return
      pending.delete(String(id))
      item.resolve(b64 ? decode(b64) : null)
    },
    __reject: function (id, message) {
      var item = pending.get(String(id))
      if (!item) return
      pending.delete(String(id))
      item.reject(new Error(message || 'Ошибка моста'))
    },
    __emit: function (event, payload) {
      emit(event, payload || {})
    },
    __configure: function (info) {
      api.platform = info.platform || api.platform
      api.appVersion = info.version || api.appVersion
    },
  }
  window.auraDesktop = api
  window.__AURA_MEDIA = {
    transport: 'livekit',
    preferences: mediaSnapshot,
    reopen: function (constraints) {
      return navigator.mediaDevices.getUserMedia(constraints || { audio: true, video: false })
    },
    shareScreen: function () {
      return navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    },
    listCaptureTargets: function () {
      return callNative('listCaptureTargets')
    },
  }

  function loadPrefs() {
    if (prefs) return Promise.resolve(prefs)
    if (!prefsWait) {
      prefsWait = callNative('getSettings')
        .then(function (value) {
          prefs = value || {}
          return prefs
        })
        .catch(function () {
          prefs = {}
          return prefs
        })
        .finally(function () {
          prefsWait = null
        })
    }
    return prefsWait
  }

  function matchDevice(kind, name) {
    if (!name || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return Promise.resolve(null)
    }
    return navigator.mediaDevices.enumerateDevices().then(function (list) {
      var wanted = String(name).toLowerCase()
      var found = list.find(function (device) {
        if (device.kind !== kind || !device.label) return false
        var label = device.label.toLowerCase()
        return label === wanted || label.indexOf(wanted) !== -1 || wanted.indexOf(label) !== -1
      })
      return found ? found.deviceId : null
    }).catch(function () { return null })
  }

  function cloneConstraints(constraints) {
    try {
      return JSON.parse(JSON.stringify(constraints || {}))
    } catch (err) {
      return {}
    }
  }

  function applyDeviceConstraints(constraints) {
    return loadPrefs().then(function (p) {
      var next = cloneConstraints(constraints)
      var jobs = []
      if (next.audio) {
        var audio = next.audio === true ? {} : next.audio
        if (p.echoCancellation !== false && audio.echoCancellation == null) audio.echoCancellation = true
        if (p.noiseSuppression !== false && audio.noiseSuppression == null) audio.noiseSuppression = true
        if (p.autoGain !== false && audio.autoGainControl == null) audio.autoGainControl = true
        if (p.echoCancellation === false) audio.echoCancellation = false
        if (window.__AURA_STREAMING) audio.noiseSuppression = window.__AURA_STREAMING.current().noiseSuppression
        else if (p.noiseSuppression === false) audio.noiseSuppression = false
        if (p.autoGain === false) audio.autoGainControl = false
        window.__AURA_STREAMING?.constrainAudio?.(audio)
        next.audio = audio
        if (p.microphoneName && audio.deviceId == null) {
          jobs.push(matchDevice('audioinput', p.microphoneName).then(function (id) {
            if (!id) return
            next.audio.deviceId = { exact: id }
          }))
        }
      }
      if (next.video && window.__AURA_STREAMING) {
        const video = next.video === true ? {} : next.video
        window.__AURA_STREAMING.constrainVideo(video)
        next.video = video
      }
      if (next.video && p.cameraName && (next.video === true || next.video.deviceId == null)) {
        jobs.push(matchDevice('videoinput', p.cameraName).then(function (id) {
          if (!id) return
          var video = next.video === true ? {} : next.video
          video.deviceId = { exact: id }
          next.video = video
        }))
      }
      return Promise.all(jobs).then(function () { return next })
    })
  }

  function mediaSnapshot() {
    var p = prefs || {}
    return {
      transport: 'livekit',
      microphoneName: p.microphoneName || '',
      speakerName: p.speakerName || '',
      cameraName: p.cameraName || '',
      echoCancellation: p.echoCancellation !== false,
      noiseSuppression: p.noiseSuppression !== false,
      autoGain: p.autoGain !== false,
      captureSurface: p.captureSurface || '',
      captureTargetName: p.captureTargetName || '',
      inputMode: p.inputMode || 'voiceActivity',
    }
  }

  function rememberStream(stream) {
    tracks.forEach(function (track) { if (track.readyState === "ended") tracks.delete(track) })
    stream.getTracks().forEach(function (track) {
      tracks.add(track)
      track.addEventListener('ended', function () { tracks.delete(track) })
      if (track.kind === 'audio' && prefs && prefs.inputMode === 'pushToTalk' && !pttDown) {
        track.enabled = false
      }
    })
  }

  function pDevice(kind, constraints) {
    return constraints && constraints[kind] && constraints[kind].deviceId
  }

  function installMedia() {
    var media = navigator.mediaDevices
    if (!media || media.__auraPatched || !media.getUserMedia) return
    var original = media.getUserMedia.bind(media)
    media.getUserMedia = function (constraints, studioTest) {
      return applyDeviceConstraints(constraints).then(function (next) {
        return original(next).catch(function (err) {
          if (next === constraints || (window.__AURA_STREAMING && err.name !== 'OverconstrainedError')) throw err
          if (window.__AURA_STREAMING) {
            // Retry stale native device IDs without losing audio processing preferences.
            if (next.audio && pDevice('audio', constraints)) next.audio.deviceId = constraints.audio.deviceId
            else if (next.audio) delete next.audio.deviceId
            if (next.video && pDevice('video', constraints)) next.video.deviceId = constraints.video.deviceId
            else if (next.video) delete next.video.deviceId
            return original(next)
          }
          return original(constraints)
        })
      }).then(function (stream) {
        return window.__AURA_STREAMING ? window.__AURA_STREAMING.prepare(stream, studioTest) : stream
      }).then(function (stream) {
        if (!studioTest?.voiceTest) rememberStream(stream)
        return stream
      })
    }
    if (media.enumerateDevices) {
      var originalEnum = media.enumerateDevices.bind(media)
      media.enumerateDevices = function () {
        return originalEnum().then(function (list) {
          var now = Date.now()
          if (now - lastDeviceReport > 5000) {
            lastDeviceReport = now
            callNative('reportWebDevices', {
              devices: list.map(function (device) {
                return { kind: device.kind, label: device.label || '', deviceId: device.deviceId }
              }),
            }).catch(function () {})
          }
          return list
        })
      }
    }
    if (media.getDisplayMedia && !media.__auraDisplayPatched) {
      var originalDisplay = media.getDisplayMedia.bind(media)
      media.getDisplayMedia = function (constraints) {
        return loadPrefs().then(function (p) {
          var next = cloneConstraints(constraints || { video: true })
          if (next.video) {
            var video = next.video === true ? {} : next.video
            if (!video.displaySurface && p.captureSurface) video.displaySurface = p.captureSurface
            if (!video.cursor) video.cursor = 'always'
            next.video = video
          }
          return originalDisplay(next).then(function (stream) {
            if (window.__AURA_STREAMING) window.__AURA_STREAMING.trackDisplay(stream)
            rememberStream(stream)
            emit('capture', { active: true, name: (p && p.captureTargetName) || '' })
            stream.getVideoTracks().forEach(function (track) {
              track.addEventListener('ended', function () { emit('capture', { active: false }) })
            })
            return stream
          })
        })
      }
      media.__auraDisplayPatched = true
    }
    media.__auraPatched = true
    if (media.addEventListener) {
      media.addEventListener('devicechange', function () {
        callNative('devicesChanged').catch(function () {})
      })
    }
  }

  function applySinks() {
    if (!prefs || !prefs.speakerName) return
    matchDevice('audiooutput', prefs.speakerName).then(function (id) {
      if (!id) return
      document.querySelectorAll('audio, video').forEach(function (el) {
        if (!el.setSinkId || el.__auraSink === id) return
        el.setSinkId(id).then(function () { el.__auraSink = id }).catch(function () {})
      })
    })
  }

  function setOutputMuted(muted) {
    document.querySelectorAll('audio, video').forEach(function (el) {
      el.muted = !!muted
    })
  }

  function setAudioTracks(enabled) {
    tracks.forEach(function (track) {
      if (track.readyState === 'ended') tracks.delete(track)
      else if (track.kind === 'audio') track.enabled = enabled
    })
  }

  function voiceButton(label) {
    var names = [label, 'Включить ' + label.toLowerCase(), 'Выключить ' + label.toLowerCase()]
    if (label === 'Экран') names.push('Показать экран', 'Остановить показ экрана')
    return Array.from(document.querySelectorAll('.voice-controls button[aria-label], .hud-btn[aria-label]'))
      .find(function (button) {
        return !button.disabled && button.getClientRects().length && names.includes(button.getAttribute('aria-label'))
      })
  }

  function clickVoice(label) {
    var button = voiceButton(label)
    if (button) button.click()
  }
  function syncTracks() {
    var voice = window.__auraVoice
    if (voice && voice.snapshot) {
      var snap = voice.snapshot()
      setAudioTracks(!snap.micMuted && !snap.deafened)
      setOutputMuted(!!snap.deafened)
      return
    }
  }

  function applyVoice(action) {
    var voice = window.__auraVoice
    if (voice && voice.command) voice.command(action)
    else if (action === 'toggle-mute' || action === 'mute' || action === 'unmute' || action === 'ptt-down' || action === 'ptt-up') {
      var mic = voiceButton('Микрофон')
      var pressed = mic && mic.getAttribute('aria-pressed') === 'true'
      if (action === 'toggle-mute') clickVoice('Микрофон')
      if (mic && (action === 'mute' || action === 'ptt-up') && !pressed) clickVoice('Микрофон')
      if ((action === 'unmute' || action === 'ptt-down') && pressed) clickVoice('Микрофон')
    } else if (action === 'toggle-deafen') clickVoice('Звук')
    else if (action === 'toggle-screen') clickVoice('Экран')
    else if (action === 'leave') clickVoice('Выйти')

    if (action === 'ptt-down') pttDown = true
    if (action === 'ptt-up') pttDown = false
    syncTracks()
    if (!voice && action === 'ptt-down') setAudioTracks(true)
    if (!voice && action === 'ptt-up') setAudioTracks(false)
    if (action === 'toggle-deafen' || action === 'ptt-down' || action === 'ptt-up') applySinks()
  }

  function installNotifications() {
    function AuraNotification(title, options) {
      var opts = options || {}
      var data = opts.data || {}
      callNative('notify', {
        title: String(title || 'AURA'),
        body: opts.body || '',
        tag: opts.tag || '',
        url: data.url || '',
      }).catch(function () {})
    }
    AuraNotification.permission = 'granted'
    AuraNotification.requestPermission = function () { return Promise.resolve('granted') }
    window.Notification = AuraNotification
  }

  function markCurrentMessages() {
    document.querySelectorAll('article.msg').forEach(function (el) { seenMessages.add(el) })
  }

  function considerMessage(el) {
    if (!messagesArmed || seenMessages.has(el)) return
    seenMessages.add(el)
    if (window.__auraDesktopNotifications) return
    if (Date.now() < suppressUntil) return
    if (el.style && el.style.opacity === '0.6') return
    if (!document.hidden && document.hasFocus()) return
    var name = (el.querySelector('.msg__name') || {}).textContent || 'AURA'
    var text = (el.querySelector('.msg__body p') || {}).textContent || 'Новое сообщение'
    unread += 1
    callNative('setBadge', { count: unread, title: 'AURA' }).catch(function () {})
    callNative('notify', {
      title: name.trim() || 'AURA',
      body: text.trim() || 'Новое сообщение',
      tag: 'msg',
      url: location.pathname + location.search,
    }).catch(function () {})
  }

  function eachElement(node, selector, visit) {
    if (!node || node.nodeType !== 1) return
    if (node.matches && node.matches(selector)) visit(node)
    if (node.querySelectorAll) node.querySelectorAll(selector).forEach(visit)
  }

  function installMessageWatch() {
    if (window.__auraDesktopNotifications) return
    var queued = []
    var timer = 0
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes
        for (var j = 0; j < added.length; j++) {
          eachElement(added[j], 'article.msg', function (el) {
            if (!seenMessages.has(el)) queued.push(el)
          })
        }
      }
      if (!queued.length) return
      clearTimeout(timer)
      timer = setTimeout(function () {
        var batch = queued
        queued = []
        if (batch.length > 2) {
          batch.forEach(function (el) { seenMessages.add(el) })
          return
        }
        batch.forEach(considerMessage)
      }, 180)
    })
    observer.observe(document.documentElement, { childList: true, subtree: true })
    setTimeout(function () {
      markCurrentMessages()
      messagesArmed = true
    }, 1600)
  }

  var sinkTimer = 0
  function scheduleSinks() {
    clearTimeout(sinkTimer)
    sinkTimer = setTimeout(applySinks, 400)
  }

  function installSinkWatch() {
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes
        for (var j = 0; j < added.length; j++) {
          var node = added[j]
          if (!node || node.nodeType !== 1) continue
          if ((node.matches && node.matches('audio, video')) || (node.querySelector && node.querySelector('audio, video'))) {
            scheduleSinks()
            return
          }
        }
      }
    })
    observer.observe(document.documentElement, { childList: true, subtree: true })
  }

  var graphicsCss = {
    balanced: 'html[data-aura-graphics="balanced"] *,html[data-aura-graphics="balanced"] *::before,html[data-aura-graphics="balanced"] *::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important}',
    primitive: 'html[data-aura-graphics="primitive"] *,html[data-aura-graphics="primitive"] *::before,html[data-aura-graphics="primitive"] *::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important}html[data-aura-graphics="primitive"] .scene{display:none!important}',
  }

  function applyGraphics(mode) {
    var value = mode === 'balanced' || mode === 'primitive' ? mode : 'full'
    var root = document.documentElement
    root.dataset.auraGraphics = value
    var style = document.getElementById('aura-graphics-style')
    if (!style) {
      style = document.createElement('style')
      style.id = 'aura-graphics-style'
      ;(document.head || root).appendChild(style)
    }
    style.textContent = graphicsCss[value] || ''
  }

  function hookHistory() {
    function suppress() { suppressUntil = Date.now() + 1500 }
    var push = history.pushState
    var replace = history.replaceState
    history.pushState = function () {
      suppress()
      return push.apply(this, arguments)
    }
    history.replaceState = function () {
      suppress()
      return replace.apply(this, arguments)
    }
    window.addEventListener('popstate', suppress)
  }

  function installKeys() {
    window.addEventListener('keydown', function (event) {
      var primary = event.metaKey || event.ctrlKey
      if (!primary || event.defaultPrevented) return
      var key = event.key
      if (boot().platform === 'windows' && event.shiftKey && !event.altKey && key.toLowerCase() === 's') {
        event.preventDefault()
        window.__AURA_STUDIO?.toggle()
      } else if (boot().platform === 'windows' && !event.shiftKey && !event.altKey && key === ',') {
        event.preventDefault()
        callNative('openSettings').catch(function () {})
      } else if (key === 'f' || key === 'F') {
        if (event.shiftKey || event.altKey) return
        event.preventDefault()
        callNative('openFind').catch(function () {})
      } else if (key === '+' || key === '=' ) {
        event.preventDefault()
        callNative('setZoom', { delta: 0.1 }).catch(function () {})
      } else if (key === '-' || key === '_') {
        event.preventDefault()
        callNative('setZoom', { delta: -0.1 }).catch(function () {})
      } else if (key === '0') {
        event.preventDefault()
        callNative('setZoom', { value: 1 }).catch(function () {})
      }
    }, true)
  }

  function applyPrefs() {
    var on = !prefs || prefs.spellcheck !== false
    document.documentElement.spellcheck = on
    if (prefs && prefs.inputMode === 'pushToTalk' && !pttDown) {
      if (window.__auraVoice && window.__auraVoice.command) window.__auraVoice.command('mute')
      setAudioTracks(false)
    }
    applySinks()
  }

  function signalReady() {
    callNative('ready', { url: location.href, title: document.title || 'AURA' }).catch(function () {})
  }

  api.on('settings', function (payload) {
    prefs = payload || {}
    window.__AURA_STREAMING?.syncAudio(prefs)
    applyGraphics(prefs.graphics)
    applyPrefs()
  })
  api.on('hotkey', function (payload) {
    applyVoice((payload && payload.action) || '')
  })
  api.on('navigate', function (payload) {
    if (payload && payload.url) location.assign(payload.url)
  })
  api.on('notification-click', function (payload) {
    if (payload && payload.url && payload.url.charAt(0) === '/') location.assign(payload.url)
  })
  api.on('find', function (payload) {
    var query = payload && payload.query ? String(payload.query) : ''
    if (!query) return
    window.find(query, false, !(payload && payload.forward), true, false, true, false)
  })

  window.addEventListener('focus', function () {
    if (window.__auraDesktopNotifications) return
    unread = 0
    callNative('setBadge', { count: 0, title: 'AURA' }).catch(function () {})
  })

  installMedia()
  installNotifications()
  hookHistory()
  installKeys()

  function start() {
    document.documentElement.classList.add('aura-desktop')
    document.documentElement.dataset.auraPlatform = api.platform
    applyGraphics((boot() && boot().graphics) || (prefs && prefs.graphics))
    loadPrefs().then(applyPrefs)
    installMessageWatch()
    installSinkWatch()
    signalReady()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
})()
