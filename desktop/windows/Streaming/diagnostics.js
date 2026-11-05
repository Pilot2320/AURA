(() => {
  'use strict'
  const peers = new Set()
  const cameraTracks = new WeakSet()
  let counters = new Map()
  let interval, pingTimer, probe, epoch = 0, sampling = false

  async function read() {
    const connected = [...peers].filter(peer => peer.connectionState === 'connected')
    const previous = counters
    const next = new Map()
    let kbps = 0, streams = 0, bitrateReady = false, best, rtt
    const reports = await Promise.allSettled(connected.map(async peer => {
      const media = peer.getSenders().filter(sender => sender.track?.readyState === 'live' &&
        sender.track.enabled && cameraTracks.has(sender.track))
      return Promise.all([peer.getStats(), Promise.allSettled(media.map(async sender =>
        ({ track: sender.track, stats: await sender.getStats() })))])
    }))
    for (const report of reports) {
      if (report.status !== 'fulfilled') continue
      const [stats, senders] = report.value
      for (const transport of stats.values()) {
        if (transport.type !== 'transport') continue
        const pair = stats.get(transport.selectedCandidatePairId)
        if (Number.isFinite(pair?.currentRoundTripTime))
          rtt = Math.max(rtt ?? 0, Math.round(pair.currentRoundTripTime * 1000))
      }
      for (const sender of senders) {
        if (sender.status !== 'fulfilled') continue
        const { track, stats: report } = sender.value
        for (const stat of report.values()) {
          if (stat.type !== 'outbound-rtp' || (stat.kind ?? stat.mediaType) !== 'video' || stat.active === false) continue
          const codec = report.get(stat.codecId)?.mimeType
          if (codec?.endsWith('/rtx') || codec?.endsWith('/flexfec') || codec?.endsWith('/red')) continue
          if (!Number.isFinite(stat.bytesSent)) continue
          const key = track.id + ':' + stat.id
          const last = previous.get(key)
          next.set(key, { bytes: stat.bytesSent, timestamp: stat.timestamp })
          if (last && stat.timestamp > last.timestamp && stat.bytesSent >= last.bytes) {
            kbps += 8 * (stat.bytesSent - last.bytes) / (stat.timestamp - last.timestamp)
            bitrateReady = true
          }
          streams++
          const area = (stat.frameWidth ?? 0) * (stat.frameHeight ?? 0)
          if (!best || area > best.area)
            best = { area, width: stat.frameWidth, height: stat.frameHeight, fps: stat.framesPerSecond, codec, reason: stat.qualityLimitationReason }
        }
      }
    }
    return { counters: next, value: { kbps: bitrateReady ? Math.round(kbps) : null, streams, rtt, best } }
  }

  function start(onStats, onPing) {
    stop()
    const current = epoch
    async function sample() {
      if (sampling || current !== epoch) return
      sampling = true
      try {
        const result = await read()
        if (current !== epoch) return
        counters = result.counters
        onStats(result.value)
      } finally {
        sampling = false
      }
    }
    async function ping() {
      const request = new AbortController()
      probe = request
      const started = performance.now()
      const timeout = setTimeout(() => request.abort(), 5000)
      try {
        const response = await fetch('/desktop/downloads', {
          cache: 'no-store', credentials: 'omit', redirect: 'error', signal: request.signal,
        })
        void response.body?.cancel().catch(() => {})
        const json = response.headers.get('content-type')?.includes('application/json')
        if (current === epoch) onPing(response.ok && json ? Math.round(performance.now() - started) : null)
      } catch {
        if (current === epoch) onPing(null)
      } finally {
        clearTimeout(timeout)
        if (current === epoch) pingTimer = setTimeout(ping, 5000)
      }
    }
    interval = setInterval(() => void sample(), 1000)
    void sample()
    void ping()
  }

  function stop() {
    epoch++
    clearInterval(interval)
    clearTimeout(pingTimer)
    probe?.abort()
    probe = undefined
    counters = new Map()
  }

  window.__AURA_DIAGNOSTICS = Object.freeze({
    track: track => cameraTracks.add(track),
    add: peer => peers.add(peer),
    remove: peer => peers.delete(peer),
    start, stop,
  })
})();
