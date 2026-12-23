import { FRAME, SAMPLE_RATE } from './constants.ts'
import { Resampler } from './resample.ts'

/** Runs on the audio thread. Mixes to mono and hands over small blocks. Plain text, so no bundler can break it. */
const WORKLET = `
registerProcessor('capture', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(${FRAME}); this.n = 0 }
  process([input]) {
    if (!input.length) return true
    for (let i = 0; i < input[0].length; i++) {
      let v = 0
      for (const channel of input) v += channel[i]
      this.block[this.n++] = v / input.length
      if (this.n === this.block.length) {
        this.port.postMessage(this.block, [this.block.buffer])
        this.block = new Float32Array(${FRAME})
        this.n = 0
      }
    }
    return true
  }
})`

/** Sends everything `source` plays to `onSamples` as 16 kHz mono. Returns a function that disconnects it. */
export async function capture(context: AudioContext, source: AudioNode, onSamples: (samples: Float32Array) => void): Promise<() => void> {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
  try {
    await context.audioWorklet.addModule(url)
  } finally {
    URL.revokeObjectURL(url)
  }
  const node = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 })
  const resampler = context.sampleRate === SAMPLE_RATE ? null : new Resampler(context.sampleRate)
  node.port.onmessage = (event: MessageEvent<Float32Array>) => onSamples(resampler ? resampler.push(event.data) : event.data)
  source.connect(node)
  return () => {
    node.port.onmessage = null
    source.disconnect(node)
  }
}
