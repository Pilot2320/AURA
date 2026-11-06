(() => {
  // The same DSP as Windows, run in a Web Audio node without a remote worklet module.
  const processors = new Map()
  const registerProcessor = (name, type) => processors.set(name, type)
  class AudioWorkletProcessor {}
  /* __AURA_AUDIO_PROCESSORS__ */

  window.__AURA_AUDIO_NODE = (context, name, values) => {
    const sampleRate = context.sampleRate
    const type = processors.get(name)
    const processor = new type(sampleRate)
    const node = context.createScriptProcessor(512, 1, 1)
    const parameters = new Map(type.parameterDescriptors.map(({ name, defaultValue }) => {
      const value = new Float32Array([values[name] ?? defaultValue])
      return [name, {
        data: value,
        get value() { return value[0] },
        set value(next) { value[0] = next },
        setTargetAtTime(next) { value[0] = next },
      }]
    }))
    node.parameters = parameters
    const args = Object.fromEntries([...parameters].map(([key, param]) => [key, param.data]))
    node.onaudioprocess = event => {
      const input = event.inputBuffer.getChannelData(0)
      const output = event.outputBuffer.getChannelData(0)
      for (let offset = 0; offset < input.length; offset += 128) {
        processor.process([[input.subarray(offset, offset + 128)]],
          [[output.subarray(offset, offset + 128)]], args)
      }
    }
    return node
  }
})()
