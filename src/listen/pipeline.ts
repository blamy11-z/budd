import type { LessonEngine } from '../engine/index.ts'
import { FRAME } from './constants.ts'
import { Segmenter, type SegmenterOptions, type SpeechMark } from './segmenter.ts'

export interface Models {
  /** How likely this 32 ms frame is speech, 0 to 1. Called strictly in order. */
  detect(frame: Float32Array): Promise<number>
  /** Words in this audio, or an empty string when there are none. */
  recognise(audio: Float32Array): Promise<string>
}

/** What happened to one stretch of speech. For the benchmark and for debugging. */
export interface Utterance {
  id: number
  start: number
  end: number
  text: string
  /** Audio time when the recogniser got the sound. */
  sentAt: number
  /** Audio time when the detector was sure the speech was over. */
  closedAt: number
  /** Time the recogniser took, including waiting for its turn. */
  recogniseMs: number
}

/** Seconds. A shorter sound without words is a tap or a cough. A longer one is most likely a quiet student. */
const WORDLESS_NOISE = 0.4

/** Tells the engine about finished speech. The benchmark replays saved runs through this same function. */
export function report(engine: LessonEngine, u: Pick<Utterance, 'id' | 'start' | 'end' | 'text'>): void {
  if (!u.text && u.end - u.start < WORDLESS_NOISE) engine.discard(u.start)
  else engine.segment({ id: u.id, start: u.start, end: u.end, text: u.text, speaker: 'unknown' })
}

export interface PipelineOptions {
  engine: LessonEngine
  models: Models
  onChange?: () => void
  onUtterance?: (u: Utterance) => void
  segmenter?: Partial<SegmenterOptions>
}

/**
 * Sound in, engine calls out. The same code runs for the microphone, for a file and in the benchmark.
 *
 * The recogniser starts on a short silence, before the speech is known to be over. When the silence lasts,
 * the words are often ready, so the hold can start right away.
 */
export class Pipeline {
  private readonly o: PipelineOptions
  private readonly segmenter: Segmenter
  private readonly rest = new Float32Array(FRAME)
  private filled = 0
  private queue: Promise<void> = Promise.resolve()
  private readonly pending = new Set<Promise<void>>()
  private head: { sentAt: number; words: Promise<{ text: string; ms: number }> } | null = null
  private nextId = 1
  private failure: unknown = null

  constructor(options: PipelineOptions) {
    this.o = options
    this.segmenter = new Segmenter(options.segmenter)
  }

  /** Any number of 16 kHz mono samples, -1 to 1. */
  push(samples: Float32Array): void {
    let from = 0
    while (from < samples.length) {
      const n = Math.min(FRAME - this.filled, samples.length - from)
      this.rest.set(samples.subarray(from, from + n), this.filled)
      this.filled += n
      from += n
      if (this.filled === FRAME) {
        const frame = this.rest.slice()
        this.filled = 0
        this.queue = this.queue.then(() => this.frame(frame)).catch((err) => { this.failure ??= err })
      }
    }
  }

  /** Resolves when everything pushed so far has been through the detector. */
  async settled(): Promise<void> {
    await this.queue
    if (this.failure) throw this.failure
  }

  /** Ends the lesson: closes open speech and waits for the last words. */
  async finish(): Promise<void> {
    await this.queue
    this.apply(this.segmenter.flush())
    await Promise.all(this.pending)
    this.o.engine.tick(this.segmenter.now)
    this.o.onChange?.()
    if (this.failure) throw this.failure
  }

  private async frame(frame: Float32Array): Promise<void> {
    const p = await this.o.models.detect(frame)
    const marks = this.segmenter.push(frame, p)
    this.o.engine.tick(this.segmenter.now)
    this.apply(marks)
    this.o.onChange?.()
  }

  private apply(marks: SpeechMark[]): void {
    const { engine, models } = this.o
    for (const mark of marks) {
      if (mark.type === 'start') engine.speechStart(mark.start)
      else if (mark.type === 'resume') this.head = null
      else if (mark.type === 'hint') {
        const began = performance.now()
        this.head = { sentAt: this.segmenter.now, words: models.recognise(mark.audio).then((text) => ({ text, ms: performance.now() - began })) }
        // A result that is dropped later must not surface as an unhandled error. A used one is reported below.
        this.head.words.catch(() => {})
      } else {
        engine.speechEnd(mark.end)
        const { sentAt, words } = this.head!
        this.head = null
        const closedAt = this.segmenter.now
        const id = this.nextId++
        const job: Promise<void> = words
          .then(({ text, ms }) => {
            report(engine, { id, start: mark.start, end: mark.end, text })
            this.o.onUtterance?.({ id, start: mark.start, end: mark.end, text, sentAt, closedAt, recogniseMs: ms })
            this.o.onChange?.()
          })
          .catch((err) => { this.failure ??= err })
          .finally(() => this.pending.delete(job))
        this.pending.add(job)
      }
    }
  }
}
