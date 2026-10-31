import { afterEach, expect, it, vi } from 'vitest'
import { interfacePacks } from '../interfacePacks'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})
function audioFixture(suspended = false) {
  const frequencies: number[] = []
  const nodes: { stops: number; disconnected: boolean }[] = []
  let resume: (() => void) | undefined
  const parameter = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  })
  const node = () => ({
    connect() {
      return this
    },
    disconnect() {},
  })
  class Audio {
    state = suspended ? 'suspended' : 'running'
    sampleRate = 100
    currentTime = 0
    destination = node()
    createBuffer() {
      return { getChannelData: () => new Float32Array(70) }
    }
    createConvolver() {
      return node()
    }
    createGain() {
      return { ...node(), gain: parameter() }
    }
    resume() {
      return new Promise<void>((resolve) => {
        resume = () => {
          this.state = 'running'
          resolve()
        }
      })
    }
    createOscillator() {
      const state = { stops: 0, disconnected: false }
      nodes.push(state)
      const frequency = parameter()
      return {
        ...node(),
        frequency,
        onended: null,
        type: 'sine',
        start() {
          frequencies.push(frequency.value)
        },
        stop() {
          state.stops++
        },
        disconnect() {
          state.disconnected = true
        },
      }
    }
  }
  vi.stubGlobal('AudioContext', Audio)
  return { frequencies, nodes, resume: () => resume?.() }
}
it('provides four distinct message signals, restores the default and preserves the call tone', async () => {
  const audio = audioFixture()
  const { configureInterfaceSounds, playSound } = await import('./sounds')
  const signatures = []
  for (const pack of interfacePacks) {
    configureInterfaceSounds(pack, true)
    audio.frequencies.length = 0
    expect(await playSound('message')).toBe(true)
    signatures.push(audio.frequencies.join(','))
  }
  expect(new Set(signatures).size).toBe(4)
  configureInterfaceSounds(null, true)
  audio.frequencies.length = 0
  await playSound('message')
  expect(audio.frequencies[0]).toBe(1046.5)
  expect(signatures).not.toContain(audio.frequencies.join(','))
  configureInterfaceSounds('gold', true)
  audio.frequencies.length = 0
  await playSound('ring')
  expect(audio.frequencies[0]).toBe(1318.5)
  configureInterfaceSounds(null, false)
  expect(audio.nodes.every((node) => node.disconnected)).toBe(true)
})
it('keeps previews local, aborts their voices and obeys notification mute except an explicit device check', async () => {
  const audio = audioFixture()
  const { configureInterfaceSounds, playSound } = await import('./sounds')
  configureInterfaceSounds('blue', true)
  const preview = new AbortController()
  await playSound('message', { pack: 'red', signal: preview.signal })
  const red = audio.frequencies[0]
  preview.abort()
  expect(audio.nodes.every((node) => node.disconnected && node.stops === 2)).toBe(true)
  audio.frequencies.length = 0
  await playSound('message')
  expect(audio.frequencies[0]).not.toBe(red)
  configureInterfaceSounds('blue', false)
  const before = audio.frequencies.length
  expect(await playSound('message')).toBe(false)
  expect(audio.frequencies).toHaveLength(before)
  expect(await playSound('dm', { diagnostic: true })).toBe(true)
})
it('does not start an old-account sound after a delayed audio resume', async () => {
  const audio = audioFixture(true)
  const { configureInterfaceSounds, playSound } = await import('./sounds')
  configureInterfaceSounds('red', true)
  const pending = playSound('mention')
  configureInterfaceSounds(null, false)
  audio.resume()
  expect(await pending).toBe(false)
  expect(audio.frequencies).toEqual([])
})
