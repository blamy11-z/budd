export type Speaker = 'teacher' | 'other' | 'unknown'

export interface Segment {
  id: number
  start: number
  end: number
  text: string
  speaker: Speaker
}

export interface QuestionEvent {
  /** Same id as the segment that asked it. */
  id: number
  text: string
  /** End of the question, seconds from lesson start. */
  askedAt: number
  /** Silence until anyone speaks again, seconds. null while still open. */
  waited: number | null
  /** Who broke the silence. */
  endedBy: Speaker | null
}

/** open = target reached, still silent */
export type Phase = 'idle' | 'speaking' | 'holding' | 'open'

export interface LiveState {
  phase: Phase
  now: number
  heldFor: number
  target: number
  current: QuestionEvent | null
}

export interface LessonSummary {
  durationSec: number
  questions: QuestionEvent[]
  /** Median over questions whose silence has ended. null when there are none. */
  medianWait: number | null
  /** Share of ended questions with waited >= target, 0 to 1. A question still open is not counted. */
  heldShare: number
  target: number
}

/** A finished lesson on disk. Holds no audio. `text` fields are empty strings when text was switched off. */
export interface Lesson {
  format: 'budd-lesson'
  version: 1
  title: string
  /** True when the audio behind the lesson was generated, not recorded in a classroom. */
  synthetic: boolean
  segments: Segment[]
  summary: LessonSummary
}

export const DEFAULT_TARGET = 3
export const MIN_TARGET = 2
export const MAX_TARGET = 8
