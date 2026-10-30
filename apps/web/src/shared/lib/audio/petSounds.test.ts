import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.resetModules()
})
describe('pet voice lifecycle', () => {
  it('reuses the output, limits rapid gestures and stops/disconnects on abort', async () => {
    let starts = 0,
      stops = 0,
      disconnects = 0,
      contexts = 0,
      sinks = 0
    const parameter = {
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    }
    const node = () => ({
      connect() {
        return this
      },
      disconnect() {
        disconnects++
      },
    })
    class Audio {
      state = 'running'
      currentTime = 0
      sampleRate = 100
      destination = node()
      constructor() {
        contexts++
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
      createOscillator() {
        return {
          ...node(),
          frequency: parameter,
          type: 'sine',
          onended: null,
          start() {
            starts++
          },
          stop() {
            stops++
          },
        }
      }
      setSinkId() {
        sinks++
        return Promise.resolve()
      }
    }
    vi.stubGlobal('AudioContext', Audio)
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    const { playPetVoice } = await import('./sounds')
    const first = new AbortController()
    expect(await playPetVoice('kitten', 1, first.signal)).toBe(true)
    expect(await playPetVoice('puppy', 1, new AbortController().signal)).toBe(false)
    expect(starts).toBe(1)
    first.abort()
    expect(stops).toBe(2) // scheduled end and explicit cancellation
    expect(disconnects).toBe(2)
    vi.advanceTimersByTime(701)
    expect(await playPetVoice('dragon', 1.14, new AbortController().signal)).toBe(true)
    expect(contexts).toBe(1)
    expect(sinks).toBe(0)
  })
  it('does not create audio when the interaction was already cancelled', async () => {
    const context = vi.fn()
    vi.stubGlobal('AudioContext', context)
    const { playPetVoice } = await import('./sounds')
    const cancelled = new AbortController()
    cancelled.abort()
    expect(await playPetVoice('bunny', 1, cancelled.signal)).toBe(false)
    expect(context).not.toHaveBeenCalled()
  })
  it('cancels a voice while the browser is still resuming audio', async () => {
    let resume: (() => void) | undefined
    const oscillator = vi.fn()
    const node = () => ({
      connect() {
        return this
      },
    })
    class SuspendedAudio {
      state = 'suspended'
      sampleRate = 100
      destination = node()
      createBuffer() {
        return { getChannelData: () => new Float32Array(70) }
      }
      createConvolver() {
        return node()
      }
      createGain() {
        return { ...node(), gain: { value: 0 } }
      }
      createOscillator = oscillator
      resume() {
        return new Promise<void>((resolve) => {
          resume = () => {
            this.state = 'running'
            resolve()
          }
        })
      }
    }
    vi.stubGlobal('AudioContext', SuspendedAudio)
    const { playPetVoice } = await import('./sounds')
    const controller = new AbortController()
    const pending = playPetVoice('kitten', 1, controller.signal)
    controller.abort()
    resume?.()
    expect(await pending).toBe(false)
    expect(oscillator).not.toHaveBeenCalled()
  })
})
