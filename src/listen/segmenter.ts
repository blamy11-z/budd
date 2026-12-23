import { FRAME, SAMPLE_RATE } from './constants.ts'

export interface SegmenterOptions {
  /** A frame at or above this starts speech. */
  on: number
  /** Below this a frame counts as silence. */
  off: number
  /** Quiet first sounds: the start moves back over earlier frames that stay at or above this. */
  low: number
  /**
   * The detector notices children late, by up to 0.4 s even in a silent room. Once it does, the start moves back over
   * earlier frames this many decibels louder than the room.
   */
  aboveRoom: number
  /** Frames of speech needed before it counts, so a tap on the desk does not. */
  confirm: number
  /** Silent frames before the recogniser is given a head start. */
  hint: number
  /** Silent frames before the speech is over. */
  close: number
  /** Seconds between where the detector places an edge and where the sound really is. Measured on the tune half. */
  startShift: number
  endShift: number
  /** Audio kept around the speech for the recogniser, seconds. */
  pad: number
  /** Longest speech handed over in one piece, seconds. */
  longest: number
}

export const SEGMENTER: SegmenterOptions = {
  on: 0.9, off: 0.8, low: 0.5, aboveRoom: 12, confirm: 3, hint: 3, close: 8, startShift: 0.01, endShift: -0.02, pad: 0.15, longest: 24,
}

export type SpeechMark =
  /** Someone is speaking since `start`. */
  | { type: 'start'; start: number }
  /** They may have finished at `end`. Worth recognising now. */
  | { type: 'hint'; start: number; end: number; audio: Float32Array }
  /** They went on, so the last hint is worthless. */
  | { type: 'resume' }
  /** They finished at `end`. Follows a hint with the same `start` and `end`. */
  | { type: 'end'; start: number; end: number }

const toMs = (seconds: number): number => Math.round(seconds * 1000) / 1000

/** Frames the start may move back, about half a second. */
const MAX_BACK = 16

function decibels(frame: Float32Array): number {
  let sum = 0
  for (const v of frame) sum += v * v
  return 10 * Math.log10(sum / frame.length + 1e-9)
}

/**
 * Turns detector probabilities, one per 32 ms frame, into speech with a start and an end.
 * Keeps only the audio of the speech in progress, in memory, and drops it once it has been recognised.
 */
export class Segmenter {
  private readonly o: SegmenterOptions
  private frames: Float32Array[] = []
  private firstKept = 0
  private index = 0
  private onset = -1
  private rising = 0
  private room = -Infinity
  private readonly loudness: number[] = []
  private run = 0
  private lastSpeech = -1
  private speaking = false
  private hinted = false

  constructor(options: Partial<SegmenterOptions> = {}) {
    this.o = { ...SEGMENTER, ...options }
  }

  /** Seconds of audio seen so far. */
  get now(): number {
    return (this.index * FRAME) / SAMPLE_RATE
  }

  push(frame: Float32Array, p: number): SpeechMark[] {
    const { on, off, low, confirm, hint, close, longest } = this.o
    const i = this.index++
    this.frames.push(frame)
    const marks: SpeechMark[] = []
    if (p < low) this.rising = i + 1
    const db = decibels(frame)
    this.loudness.push(db)
    if (this.loudness.length > MAX_BACK * 2) this.loudness.shift()

    if (!this.speaking) {
      if (p >= on || (this.run > 0 && p >= off)) {
        if (this.run === 0) this.onset = this.firstSound(i)
        this.run++
        this.lastSpeech = i
        if (this.run >= confirm) {
          this.speaking = true
          marks.push({ type: 'start', start: this.startAt() })
        }
      } else {
        this.run = 0
        // The quietest level lately, slowly forgotten so it follows a room that gets louder.
        this.room = this.room === -Infinity ? db : db < this.room ? this.room + (db - this.room) * 0.3 : this.room + (db - this.room) * 0.02
        this.keepLast(Math.ceil((this.o.pad * SAMPLE_RATE) / FRAME) + MAX_BACK + 2)
      }
      return marks
    }

    if (p >= off) {
      this.lastSpeech = i
      if (this.hinted) marks.push({ type: 'resume' })
      this.hinted = false
    }
    const silent = i - this.lastSpeech
    const tooLong = i - this.onset >= (longest * SAMPLE_RATE) / FRAME
    if (!this.hinted && (silent >= hint || tooLong)) {
      this.hinted = true
      marks.push({ type: 'hint', start: this.startAt(), end: this.endAt(), audio: this.audio() })
    }
    if (silent >= close || tooLong) {
      marks.push({ type: 'end', start: this.startAt(), end: this.endAt() })
      this.speaking = this.hinted = false
      this.run = 0
      this.keepLast(silent)
    }
    return marks
  }

  /** Closes speech that is still running when the audio stops. */
  flush(): SpeechMark[] {
    if (!this.speaking) return []
    const marks: SpeechMark[] = []
    if (!this.hinted) marks.push({ type: 'hint', start: this.startAt(), end: this.endAt(), audio: this.audio() })
    marks.push({ type: 'end', start: this.startAt(), end: this.endAt() })
    this.speaking = this.hinted = false
    this.run = 0
    this.keepLast(0)
    return marks
  }

  private firstSound(i: number): number {
    const earliest = Math.max(this.lastSpeech + 1, i - MAX_BACK, 0)
    let first = Math.max(this.rising, earliest)
    const loud = (k: number) => k >= earliest && this.loudness[this.loudness.length - 1 - (i - k)]! >= this.room + this.o.aboveRoom
    // One quieter frame between two loud ones is a consonant, not a pause.
    while (loud(first - 1) || loud(first - 2)) first--
    return first
  }

  private startAt(): number {
    return toMs(Math.max(0, (this.onset * FRAME) / SAMPLE_RATE + this.o.startShift))
  }

  private endAt(): number {
    return toMs(((this.lastSpeech + 1) * FRAME) / SAMPLE_RATE + this.o.endShift)
  }

  private audio(): Float32Array {
    const pad = Math.ceil((this.o.pad * SAMPLE_RATE) / FRAME)
    const from = Math.max(this.firstKept, this.onset - pad)
    const to = Math.min(this.index, this.lastSpeech + 1 + pad)
    const out = new Float32Array((to - from) * FRAME)
    for (let i = from; i < to; i++) out.set(this.frames[i - this.firstKept]!, (i - from) * FRAME)
    return out
  }

  private keepLast(count: number): void {
    const drop = this.frames.length - count
    if (drop <= 0) return
    this.frames.splice(0, drop)
    this.firstKept += drop
  }
}
