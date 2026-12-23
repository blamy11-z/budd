import { AutoModel, pipeline, Tensor } from '@huggingface/transformers'
import { FRAME, SAMPLE_RATE } from './constants.ts'
import { SPEECH_MODELS, VAD_REPO, type Device, type SpeechModelId } from './models.ts'

/** The detector expects the tail of the previous frame in front of each frame. */
const CONTEXT = 64

export type Progress = (loaded: number, total: number) => void

/** Speech detector: how likely each 32 ms frame is speech, 0 to 1. Runs on the CPU everywhere, it is tiny. */
export async function loadDetector(device: 'wasm' | 'cpu') {
  const model = await AutoModel.from_pretrained(VAD_REPO, { config: { model_type: 'custom' } as never, device, dtype: 'fp32' })
  const rate = new Tensor('int64', BigInt64Array.from([BigInt(SAMPLE_RATE)]), [])
  let state = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128])
  const input = new Float32Array(CONTEXT + FRAME)
  return {
    async frame(samples: Float32Array): Promise<number> {
      input.copyWithin(0, FRAME)
      input.set(samples, CONTEXT)
      const out = await model({ input: new Tensor('float32', input.slice(), [1, input.length]), sr: rate, state })
      state = out.stateN
      return out.output.data[0] as number
    },
    reset() {
      state = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128])
      input.fill(0)
    },
  }
}

export async function loadRecognizer(id: SpeechModelId, device: Device, onProgress?: Progress) {
  const files = new Map<string, { loaded: number; total: number }>()
  const asr = await pipeline('automatic-speech-recognition', SPEECH_MODELS[id].repo, {
    device,
    dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
    progress_callback: (p) => {
      if (p.status !== 'progress' || !onProgress) return
      files.set(p.file, { loaded: p.loaded, total: p.total })
      const all = [...files.values()]
      onProgress(all.reduce((n, f) => n + f.loaded, 0), all.reduce((n, f) => n + f.total, 0))
    },
  })
  const recognizer = {
    async text(samples: Float32Array): Promise<string> {
      // Spoken English stays under 7 tokens a second. The cap stops a model that starts repeating itself.
      const max_new_tokens = Math.ceil((samples.length / SAMPLE_RATE) * 7) + 6
      const out = await asr(samples, { max_new_tokens })
      return cleanText((Array.isArray(out) ? out[0]?.text : out.text) ?? '')
    },
    dispose: () => asr.dispose(),
  }
  // The first run compiles the model. Do it now so the first question is not slow. The second one shows its real pace.
  const sample = Float32Array.from({ length: SAMPLE_RATE * 2 }, (_, i) => 0.05 * Math.sin(i / 9) * Math.sin(i / 1700))
  await recognizer.text(sample)
  const began = performance.now()
  await recognizer.text(sample)
  return { ...recognizer, paceMs: performance.now() - began }
}

/** Drops the notes recognisers write for sounds that are not speech: "[BLANK_AUDIO]", "(coughs)", "*bell*". */
export function cleanText(raw: string): string {
  const text = raw.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪/g, ' ').replace(/\s+/g, ' ').trim()
  return /[a-z0-9]/i.test(text) ? text : ''
}
