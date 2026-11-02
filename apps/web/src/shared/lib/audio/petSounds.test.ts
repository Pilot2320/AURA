import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.resetModules()
})
function mockAudio() {
  const stats = { starts: 0, stops: 0, disconnects: 0, contexts: 0, sinks: 0 }
  const parameter = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }
  const node = () => ({
    connect() {
      return this
    },
    disconnect() {
      stats.disconnects++
    },
  })
  let resume: (() => void) | undefined
  const sources: { onended: (() => void) | null }[] = []
  class Audio {
    state = 'running'
    currentTime = 0
    sampleRate = 100
    destination = node()
    constructor() {
      stats.contexts++
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(70) }
    }
    createConvolver() {
      return node()
    }
    createGain() {
      return { ...node(), gain: parameter }
    }
    decodeAudioData() {
      return Promise.resolve({ duration: 0.5, length: 12000 })
    }
    createBufferSource() {
      const source = {
        ...node(),
        playbackRate: { value: 1 },
        buffer: null,
        onended: null as (() => void) | null,
        start() {
          stats.starts++
        },
        stop() {
          stats.stops++
        },
      }
      sources.push(source)
      return source
    }
    setSinkId() {
      stats.sinks++
      return Promise.resolve()
    }
    resume() {
      return new Promise<void>((resolve) => {
        resume = () => {
          this.state = 'running'
          resolve()
        }
      })
    }
  }
  const fetch = vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(128) })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('AudioContext', Audio)
  return { stats, Audio, fetch, sources, resume: () => resume?.() }
}
describe('recorded pet voice lifecycle', () => {
  it('reuses the output and decoded clip, throttles gestures, disconnects on abort and natural end', async () => {
    const m = mockAudio()
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    const { playPetVoice } = await import('./sounds')
    const first = new AbortController()
    expect(await playPetVoice('kitten', 1, first.signal)).toBe(true)
    expect(await playPetVoice('puppy', 1, new AbortController().signal)).toBe(false)
    expect(m.stats.starts).toBe(1)
    expect(m.fetch).toHaveBeenCalledTimes(1)
    first.abort()
    expect(m.stats.stops).toBe(2)
    expect(m.stats.disconnects).toBe(2)
    vi.advanceTimersByTime(701)
    expect(await playPetVoice('kitten', 1, new AbortController().signal)).toBe(true)
    expect(m.fetch).toHaveBeenCalledTimes(1)
    m.sources[1]?.onended?.()
    expect(m.stats.disconnects).toBe(4)
    vi.advanceTimersByTime(701)
    expect(await playPetVoice('dragon', 1, new AbortController().signal)).toBe(true)
    expect(m.fetch).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(701)
    expect(await playPetVoice('whale', 1, new AbortController().signal)).toBe(true)
    expect(m.fetch).toHaveBeenCalledTimes(3)
    expect(m.stats.contexts).toBe(1)
    expect(m.stats.sinks).toBe(0)
  })
  it('never fetches or creates a context for a cancelled gesture', async () => {
    const m = mockAudio()
    const { playPetVoice } = await import('./sounds')
    const controller = new AbortController()
    controller.abort()
    expect(await playPetVoice('bunny', 1, controller.signal)).toBe(false)
    expect(m.fetch).not.toHaveBeenCalled()
    expect(m.stats.contexts).toBe(0)
  })
  it('cancels while the browser resumes audio, before downloading or starting a source', async () => {
    const m = mockAudio()
    class SuspendedAudio extends m.Audio {
      state = 'suspended'
    }
    vi.stubGlobal('AudioContext', SuspendedAudio)
    const { playPetVoice } = await import('./sounds')
    const controller = new AbortController()
    const pending = playPetVoice('kitten', 1, controller.signal)
    controller.abort()
    m.resume()
    expect(await pending).toBe(false)
    expect(m.fetch).not.toHaveBeenCalled()
    expect(m.stats.starts).toBe(0)
  })
  it('does not play a clip whose download completed after abort', async () => {
    const m = mockAudio()
    let resolve: ((v: unknown) => void) | undefined
    m.fetch.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    const { playPetVoice } = await import('./sounds')
    const controller = new AbortController()
    const pending = playPetVoice('fox', 1, controller.signal)
    await vi.waitFor(() => expect(m.fetch).toHaveBeenCalledOnce())
    controller.abort()
    resolve?.({ ok: true, arrayBuffer: async () => new ArrayBuffer(128) })
    expect(await pending).toBe(false)
    expect(m.stats.starts).toBe(0)
  })
})
