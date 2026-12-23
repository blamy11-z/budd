import { describe, expect, it } from 'vitest'
import { LessonEngine, saveLesson } from '../src/engine/index.ts'
import { FRAME, SAMPLE_RATE } from '../src/listen/constants.ts'
import { Leveler } from '../src/listen/level.ts'
import { Pipeline, type Utterance } from '../src/listen/pipeline.ts'
import { LessonPlayer } from '../src/listen/replay.ts'
import { Resampler } from '../src/listen/resample.ts'
import { Segmenter } from '../src/listen/segmenter.ts'

const T = FRAME / SAMPLE_RATE
const plain = { startShift: 0, endShift: 0 }
/** Sound whose sample values are the speech probability, so the fake detector can read them back. */
const sound = (...parts: [seconds: number, p: number][]) =>
  Float32Array.from(parts.flatMap(([s, p]) => Array<number>(Math.round(s / T) * FRAME).fill(p)))

function listen(audio: Float32Array, texts: (string | Error)[], delayMs = 0) {
  const engine = new LessonEngine()
  const heard: Utterance[] = []
  let call = 0
  const pipeline = new Pipeline({
    engine,
    segmenter: plain,
    models: {
      detect: async (f) => f[0]!,
      recognise: async () => {
        const text = texts[call++]!
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
        if (text instanceof Error) throw text
        return text
      },
    },
    onUtterance: (u) => heard.push(u),
  })
  pipeline.push(audio)
  return { engine, heard, pipeline, calls: () => call }
}

describe('segmenter', () => {
  it('finds the edges of speech and gives a hint first', () => {
    const s = new Segmenter(plain)
    const marks = []
    const x = sound([0.96, 0], [1.6, 1], [0.96, 0])
    for (let i = 0; i < x.length; i += FRAME) marks.push(...s.push(x.slice(i, i + FRAME), x[i]!))
    expect(marks.map((m) => m.type)).toEqual(['start', 'hint', 'end'])
    expect(marks[2]).toMatchObject({ start: expect.closeTo(0.96, 5), end: expect.closeTo(2.56, 5) })
  })
  it('ignores a tap shorter than a word', () => {
    const s = new Segmenter(plain)
    const x = sound([0.32, 0], [0.064, 1], [0.64, 0])
    const marks = []
    for (let i = 0; i < x.length; i += FRAME) marks.push(...s.push(x.slice(i, i + FRAME), x[i]!))
    expect(marks).toEqual([])
  })
  it('hands very long speech over in pieces', () => {
    const s = new Segmenter({ ...plain, longest: 5 })
    let ends = 0
    for (let i = 0; i < 12 / T; i++) for (const m of s.push(new Float32Array(FRAME), 1)) if (m.type === 'end') ends++
    expect(ends).toBe(2)
  })
})

describe('pipeline', () => {
  it('holds after a question and measures the silence', async () => {
    const { engine, heard, pipeline } = listen(sound([0.64, 0], [1.6, 1], [3.2, 0], [0.64, 1], [0.64, 0]), ['Why does it float?', 'It is lighter.'])
    await pipeline.finish()
    expect(engine.summary().questions).toEqual([{ id: 1, text: 'Why does it float?', askedAt: expect.closeTo(2.24, 5), waited: expect.closeTo(3.2, 5), endedBy: 'unknown' }])
    expect(heard).toHaveLength(2)
  })
  it('throws away the early guess when the teacher goes on', async () => {
    const { engine, pipeline, calls } = listen(sound([0.32, 0], [0.96, 1], [0.16, 0], [0.96, 1], [0.96, 0]), ['What happens', 'What happens to the ice?'])
    await pipeline.finish()
    expect(calls()).toBe(2)
    expect(engine.segments().map((s) => s.text)).toEqual(['What happens to the ice?'])
  })
  it('keeps the hold through a noise without words', async () => {
    const { engine, pipeline } = listen(sound([0.32, 0], [0.96, 1], [0.96, 0], [0.32, 1], [1.6, 0]), ['Who can tell me why?', ''])
    await pipeline.finish()
    expect(engine.state()).toMatchObject({ phase: 'holding', heldFor: expect.closeTo(2.88, 5) })
  })
  it('ends the hold when someone speaks too quietly to be understood', async () => {
    const { engine, pipeline } = listen(sound([0.32, 0], [0.96, 1], [0.96, 0], [0.64, 1], [1.6, 0]), ['Who can tell me why?', ''])
    await pipeline.finish()
    expect(engine.summary().questions[0]!.waited).toBeCloseTo(0.96)
  })
  it('reports a broken recogniser instead of going quiet', async () => {
    const { pipeline } = listen(sound([0.32, 0], [0.96, 1], [0.96, 0]), [new Error('out of memory')])
    await expect(pipeline.finish()).rejects.toThrow('out of memory')
  })
})

describe('sound helpers', () => {
  it('brings 48 kHz and 44.1 kHz down to 16 kHz across uneven chunks', () => {
    for (const rate of [48000, 44100, 16000]) {
      const r = new Resampler(rate)
      const out: number[] = []
      for (let i = 0; i < rate; i += 1000) {
        const n = Math.min(1000, rate - i)
        out.push(...r.push(Float32Array.from({ length: n }, (_, k) => Math.sin((2 * Math.PI * 200 * (i + k)) / rate))))
      }
      expect(Math.abs(out.length - 16000)).toBeLessThanOrEqual(1)
      const worst = out.reduce((w, v, i) => Math.max(w, Math.abs(v - Math.sin((2 * Math.PI * 200 * i) / 16000))), 0)
      expect(worst).toBeLessThan(0.06)
    }
  })
  it('makes a quiet room louder and never distorts past the limit', () => {
    const l = new Leveler(1.2, 16)
    expect(l.apply(new Float32Array(8).fill(0.1))[0]).toBeCloseTo(1)
    expect(l.apply(new Float32Array(8).fill(0.01))[0]).toBeCloseTo(0.12)
    expect(new Leveler(1.2, 16).apply(new Float32Array(8).fill(0.001))[0]).toBeCloseTo(0.016)
  })
})

describe('replay', () => {
  it('passes through the same phases and ends with the same summary', () => {
    const e = new LessonEngine()
    e.segment({ id: 1, start: 1, end: 3, text: 'What is a noun?', speaker: 'unknown' })
    e.segment({ id: 2, start: 7, end: 8, text: 'A thing.', speaker: 'unknown' })
    e.tick(10)
    const lesson = saveLesson(e, { title: 'Nouns', synthetic: true })
    const p = new LessonPlayer(lesson)
    const seen = [0.5, 2, 3.5, 6.5, 7.5, 9].map((t) => (p.advance(t), p.engine.state().phase))
    expect(seen).toEqual(['idle', 'speaking', 'holding', 'open', 'speaking', 'idle'])
    expect(p.advance(12)).toBe(true)
    expect(p.engine.summary()).toEqual(lesson.summary)
  })
})
