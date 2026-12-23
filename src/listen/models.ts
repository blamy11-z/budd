export type Device = 'webgpu' | 'wasm' | 'cpu'
export type SpeechModelId = 'moonshine-tiny' | 'moonshine-base' | 'whisper-tiny.en' | 'whisper-base.en'

export const VAD_REPO = 'onnx-community/silero-vad'

/** Hugging Face repositories with official weights converted to ONNX. */
export const SPEECH_MODELS: Record<SpeechModelId, { repo: string; downloadMB: number }> = {
  'moonshine-tiny': { repo: 'onnx-community/moonshine-tiny-ONNX', downloadMB: 28 },
  'moonshine-base': { repo: 'onnx-community/moonshine-base-ONNX', downloadMB: 63 },
  'whisper-tiny.en': { repo: 'onnx-community/whisper-tiny.en', downloadMB: 41 },
  'whisper-base.en': { repo: 'onnx-community/whisper-base.en', downloadMB: 77 },
}

/** Picked by the rule in eval/PROTOCOL.md. The numbers behind it are in results/engine.json. */
export const DEFAULT_MODEL: SpeechModelId = 'moonshine-tiny'
