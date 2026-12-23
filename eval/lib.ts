import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FRAME } from '../src/listen/constants.ts'
import { Leveler } from '../src/listen/level.ts'
import { loadDetector } from '../src/listen/recognizer.ts'

export const HERE = dirname(fileURLToPath(import.meta.url))
export const CACHE = join(HERE, 'audio', 'cache')
mkdirSync(CACHE, { recursive: true })

export interface Line { start: number; end: number; gap: number; who: string; kind: string; question: boolean; text: string }
export interface Truth { lesson: string; synthetic: true; teacherVoice: string; durationSec: number; lines: Line[] }
export const split: { tune: string[]; heldOut: string[]; conditions: string[] } = JSON.parse(readFileSync(join(HERE, 'split.json'), 'utf8'))

export const truthOf = (lesson: string): Truth => JSON.parse(readFileSync(join(HERE, 'truth', `${lesson}.json`), 'utf8'))

export function audioOf(lesson: string, condition: string): Float32Array {
  const b = readFileSync(join(HERE, 'audio', `${lesson}.${condition}.wav`))
  const at = b.indexOf('data') + 8
  return Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + b.length)), (v) => v / 32768)
}

export function* framesOf(x: Float32Array): Generator<Float32Array> {
  for (let i = 0; i + FRAME <= x.length; i += FRAME) yield x.slice(i, i + FRAME)
}

/** Detector output per frame. Cached, because it does not depend on any threshold. */
export async function speechProbability(lesson: string, condition: string, aim?: number): Promise<Float32Array> {
  const file = join(CACHE, `${lesson}.${condition}.level${aim ?? ''}.vad`)
  if (existsSync(file)) return new Float32Array(new Uint8Array(readFileSync(file)).buffer)
  const detector = await loadDetector('cpu')
  const leveler = new Leveler(aim)
  const out: number[] = []
  for (const frame of framesOf(audioOf(lesson, condition))) out.push(await detector.frame(leveler.apply(frame)))
  const p = Float32Array.from(out)
  writeFileSync(file, new Uint8Array(p.buffer))
  return p
}

export function percentile(values: number[], q: number): number | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const at = (v.length - 1) * q
  const low = Math.floor(at)
  return v[low]! + (v[Math.min(low + 1, v.length - 1)]! - v[low]!) * (at - low)
}
