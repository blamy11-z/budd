import { listenFile, loadModels, type SpeechModelId, type Utterance } from '../../src/listen/index.ts'
import type { Line } from '../lib.ts'

interface Job { model: SpeechModelId; device: 'webgpu' | 'wasm'; lesson: string; condition: string }

async function sound(job: Job): Promise<ArrayBuffer> {
  const reply = await fetch(`/eval/audio/${job.lesson}.${job.condition}.wav`)
  if (!reply.ok) throw new Error(`no audio for ${job.lesson} ${job.condition}`)
  return reply.arrayBuffer()
}

/** 16-bit samples of a WAV file, wherever its data block starts. */
function pcm(wav: ArrayBuffer): Int16Array {
  const bytes = new Uint8Array(wav, 0, 200)
  const at = String.fromCharCode(...bytes).indexOf('data') + 8
  return new Int16Array(wav.slice(at, at + ((wav.byteLength - at) & ~1)))
}

/** Time to transcribe each line of a lesson, one after another. */
async function speed(job: Job, lines: Line[]): Promise<{ loadMs: number; device: string; ms: number[]; seconds: number[] }> {
  const began = performance.now()
  const models = await loadModels({ model: job.model, device: job.device })
  const loadMs = performance.now() - began
  const x = Float32Array.from(pcm(await sound(job)), (v) => v / 32768)
  const ms: number[] = [], seconds: number[] = []
  for (const l of lines) {
    const cut = x.slice(Math.max(0, Math.round((l.start - 0.15) * 16000)), Math.round((l.end + 0.15) * 16000))
    seconds.push(cut.length / 16000)
    const t = performance.now()
    await models.recognise(cut)
    ms.push(performance.now() - t)
  }
  models.dispose()
  return { loadMs, device: models.device, ms, seconds }
}

/** Runs the shipped file source. Live runs report when each hold appeared on screen, on the audio clock. */
async function listen(job: Job, mode: 'live' | 'fast', seconds?: { from: number; to: number }) {
  const models = await loadModels({ model: job.model, device: job.device })
  const wav = await sound(job)
  const heard: Utterance[] = []
  const shown: { askedAt: number; wall: number; text: string }[] = []
  const decided: { end: number; wall: number }[] = []
  const seen = new Set<number>()
  let offset = Infinity
  const listening = await listenFile(models, seconds ? cutWav(wav, seconds.from, seconds.to) : new Blob([wav]), {
    speed: mode, audible: false, synthetic: true,
    onUtterance: (u) => { heard.push(u); decided.push({ end: u.end, wall: performance.now() / 1000 }) },
    onState: (s) => {
      const wall = performance.now() / 1000
      // The least delayed frame shows where the audio clock sits on the wall clock.
      offset = Math.min(offset, wall - s.now)
      if (s.current && !seen.has(s.current.id)) {
        seen.add(s.current.id)
        shown.push({ askedAt: s.current.askedAt, wall, text: s.current.text })
      }
    },
  })
  const lesson = await listening.finished
  models.dispose()
  return { heard, decided: decided.map((d) => ({ end: d.end, at: d.wall - offset })), shown: shown.map((s) => ({ askedAt: s.askedAt, shownAt: s.wall - offset, text: s.text })), lesson }
}

function cutWav(wav: ArrayBuffer, from: number, to: number): Blob {
  const samples = pcm(wav).slice(Math.round(from * 16000), Math.round(to * 16000))
  const head = new DataView(new ArrayBuffer(44))
  const word = (at: number, s: string) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)))
  word(0, 'RIFF'); head.setUint32(4, 36 + samples.byteLength, true); word(8, 'WAVEfmt ')
  head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true)
  head.setUint32(24, 16000, true); head.setUint32(28, 32000, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true)
  word(36, 'data'); head.setUint32(40, samples.byteLength, true)
  return new Blob([head, samples])
}

async function gpu(): Promise<string> {
  const adapter = await navigator.gpu?.requestAdapter()
  return adapter ? [adapter.info.vendor, adapter.info.architecture].join(' ') : 'none'
}

Object.assign(window, { bench: { speed, listen, gpu } })
export type Bench = { speed: typeof speed; listen: typeof listen; gpu: typeof gpu }
