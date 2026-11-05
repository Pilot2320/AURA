const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '../../bridge/aura-bridge.js'), 'utf8')

function loadBridge({ capture, prepare }) {
  const context = {
    __AURA_DESKTOP_BOOT: { platform: 'windows' },
    __AURA_STREAMING: {
      current: () => ({ noiseSuppression: true }),
      constrainVideo() {},
      prepare,
    },
    addEventListener() {},
    navigator: {
      mediaDevices: {
        getUserMedia: capture,
        enumerateDevices: async () => [{ kind: 'videoinput', label: 'Default camera', deviceId: 'native' }],
      },
    },
    chrome: {
      webview: {
        postMessage(message) {
          const payload = Buffer.from(JSON.stringify({ cameraName: 'Default camera' })).toString('base64')
          queueMicrotask(() => context.auraDesktop.__resolve(message.id, payload))
        },
      },
    },
    document: { readyState: 'loading', addEventListener() {} },
    history: { pushState() {}, replaceState() {} },
    setTimeout() {},
    atob,
    TextDecoder,
  }
  context.window = context
  vm.runInNewContext(source, context)
  return context.navigator.mediaDevices
}

test('getUserMedia returns the processed track and honors the caller’s explicit device', async () => {
  const raw = {}
  const cooked = { getTracks: () => [] }
  const testOptions = { voiceTest: true, monitor: false }
  const media = loadBridge({
    async capture(constraints) {
      assert.equal(constraints.video.deviceId.exact, 'selected')
      assert.equal(constraints.audio.noiseSuppression, true)
      return raw
    },
    async prepare(stream, options) {
      assert.equal(stream, raw)
      assert.equal(options, testOptions)
      return cooked
    },
  })
  assert.equal(await media.getUserMedia({ audio: true, video: { deviceId: { exact: 'selected' } } }, testOptions), cooked)
})

test('an explicit device permission denial does not retry or invoke processing', async () => {
  let calls = 0
  const denied = Object.assign(new Error('Denied'), { name: 'NotAllowedError' })
  const media = loadBridge({
    async capture() {
      calls++
      throw denied
    },
    prepare() { assert.fail('No stream was granted') },
  })
  await assert.rejects(media.getUserMedia({ video: true }), error => error === denied)
  assert.equal(calls, 1)
})
