import { classify, isQuestion } from './classify.ts'
import {
  DEFAULT_TARGET, MAX_TARGET, MIN_TARGET,
  type LessonSummary, type LiveState, type QuestionEvent, type Segment, type Speaker,
} from './types.ts'

export interface EngineOptions {
  /** Seconds to hold. Clamped to 2 to 8. */
  target?: number
  /**
   * False keeps every `text` empty. The question is still recognised.
   * `questions` keeps the words of questions and forgets everything else as soon as the next speech is understood.
   */
  keepText?: boolean | 'questions'
  /** Replaces the classifier, for replaying lessons saved without text. */
  decide?: (segment: Segment) => boolean
}

/** A pause this short inside one sentence does not end the question. Seconds. */
const JOIN_WITHIN = 0.6
const CONTINUES = /^(?:or|and|if|when|than|instead)\b/i
/** A breath in the middle of a question cuts it in two pieces, and neither of them asks anything. Seconds. */
const BREATH = 1
/** The recogniser puts a full stop after every piece, so the last word tells more than the mark. */
const LITTLE_WORD = /\b(?:to|the|a|an|of|is|are|was|will|would|can|have|has|do|does|and|or|but|about|for|with|that|in|on|at|as|than|if|your|our|my|their|its)[.,]*$/i
/** Two reports of the same speech may disagree by this much. Seconds. */
const SAME_START = 0.15

interface Speech { start: number; end: number | null; speaker: Speaker }
interface Asked { event: QuestionEvent; fullText: string }

/** "What happens to the ice" ... "if we add salt?" A tail that asks something on its own is not a tail. */
function continues(before: Asked, tail: Segment): boolean {
  if (tail.start - before.event.askedAt >= JOIN_WITHIN) return false
  if (!CONTINUES.test(tail.text.trim()) || !tail.text.trimEnd().endsWith('?')) return false
  const own = classify(tail.text)
  return !own.question || own.rule === 'marked'
}

export const clampTarget = (seconds: number): number =>
  Number.isFinite(seconds) ? Math.min(MAX_TARGET, Math.max(MIN_TARGET, seconds)) : DEFAULT_TARGET

/**
 * The whole product logic. Time is seconds from lesson start and always passed in.
 *
 * Sources call, in any lateness the recogniser causes:
 *   speechStart(at)   someone started speaking
 *   speechEnd(at)     that speech stopped
 *   segment(s)        its transcript is ready
 *   discard(start)    it was a noise after all, so a hold it broke goes on
 *   tick(now)         time passed
 *
 * The teacher can overrule the recogniser at any moment:
 *   mark()            "that was a question", for the speech that is running or has just ended
 *   dismiss()         "that was not a question", closes the hold on screen
 */
export class LessonEngine {
  private target: number
  private readonly keepText: boolean
  private readonly forgetOthers: boolean
  private readonly decide: (segment: Segment) => boolean
  private readonly speech: Speech[] = []
  private readonly saved: Segment[] = []
  private readonly asked: Asked[] = []
  private now = 0
  /** Start of the speech the teacher marked before its words were ready. */
  private marked: number | null = null
  /** Words of the last speech, kept only until the next one, also when text is switched off. */
  private lastWords: { id: number; end: number; text: string } | null = null

  constructor(options: EngineOptions = {}) {
    this.target = clampTarget(options.target ?? DEFAULT_TARGET)
    this.keepText = options.keepText !== false
    this.forgetOthers = options.keepText === 'questions'
    this.decide = options.decide ?? ((s) => isQuestion(s.text))
  }

  setTarget(seconds: number): void {
    this.target = clampTarget(seconds)
  }

  tick(now: number): void {
    if (now > this.now) this.now = now
  }

  speechStart(at: number, speaker: Speaker = 'unknown'): void {
    this.tick(at)
    this.note(at, null, speaker)
    this.settle()
  }

  speechEnd(at: number): void {
    this.tick(at)
    const running = this.speech.findLast((s) => s.end === null && s.start <= at)
    if (running) running.end = at
  }

  /** The speech that began at `start` had no words in it. */
  discard(start: number): void {
    const i = this.speech.findIndex((s) => Math.abs(s.start - start) <= SAME_START)
    if (i >= 0) this.speech.splice(i, 1)
    this.settle()
  }

  /** False when nobody has spoken yet, or when the last words already count as a question. */
  mark(): boolean {
    const last = this.speech.at(-1)
    if (!last) return false
    const saved = this.saved.find((s) => Math.abs(s.start - last.start) <= SAME_START)
    if (!saved) {
      if (this.marked !== null && Math.abs(this.marked - last.start) <= SAME_START) return false
      this.marked = last.start
      return true
    }
    if (this.asked.some((a) => a.event.id === saved.id)) return false
    this.ask(saved)
    this.settle()
    return true
  }

  /** Drops the question whose hold is open. False when there is none. */
  dismiss(): boolean {
    const open = this.state().current
    if (!open) return false
    this.asked.splice(this.asked.findIndex((a) => a.event.id === open.id), 1)
    return true
  }

  segment(segment: Segment): void {
    this.tick(segment.end)
    const before = this.asked.findLast((a) => a.event.askedAt <= segment.start)
    if (before && continues(before, segment)) {
      this.join(before, segment)
      this.settle()
      return
    }
    this.note(segment.start, segment.end, segment.speaker)
    this.saved.push({ ...segment, text: this.keepText ? segment.text : '' })
    this.saved.sort((a, b) => a.start - b.start)
    const byHand = this.marked !== null && Math.abs(this.marked - segment.start) <= SAME_START
    if (byHand) this.marked = null
    const earlier = this.lastWords
    if (segment.text) this.lastWords = { id: segment.id, end: segment.end, text: segment.text }
    else if (earlier) earlier.end = segment.end
    if (byHand || this.decide(segment)) this.ask(segment)
    else if (earlier && segment.text && segment.start - earlier.end < BREATH && this.finishes(earlier.text.trim(), segment)) {
      const text = `${earlier.text.replace(/[.,\s]+$/, '')} ${segment.text.charAt(0).toLowerCase()}${segment.text.slice(1)}`
      const first = this.asked.findIndex((a) => a.event.id === earlier.id)
      if (first >= 0) this.asked.splice(first, 1)
      if (first >= 0 || this.decide({ ...segment, text })) this.ask({ ...segment, text })
    }
    if (this.forgetOthers) for (const s of this.saved.slice(0, -1)) if (!this.asked.some((a) => a.event.id === s.id)) s.text = ''
    this.settle()
  }

  state(): LiveState {
    const running = this.speech.some((s) => s.end === null)
    const last = this.asked.at(-1)?.event ?? null
    const open = last && last.waited === null && !running ? last : null
    const heldFor = open ? Math.max(0, this.now - open.askedAt) : 0
    return {
      phase: running ? 'speaking' : open ? (heldFor >= this.target ? 'open' : 'holding') : 'idle',
      now: this.now,
      heldFor,
      target: this.target,
      current: open ? { ...open } : null,
    }
  }

  segments(): Segment[] {
    return this.saved.map((s) => (this.forgetOthers && !this.asked.some((a) => a.event.id === s.id) ? { ...s, text: '' } : { ...s }))
  }

  summary(durationSec: number = this.now): LessonSummary {
    const questions = this.asked.map((a) => ({ ...a.event }))
    const waits = questions.flatMap((q) => (q.waited === null ? [] : [q.waited])).sort((a, b) => a - b)
    const mid = waits.length >> 1
    return {
      durationSec,
      questions,
      medianWait: waits.length === 0 ? null : waits.length % 2 ? waits[mid]! : (waits[mid - 1]! + waits[mid]!) / 2,
      heldShare: waits.length === 0 ? 0 : waits.filter((w) => w >= this.target).length / waits.length,
      target: this.target,
    }
  }

  /** Can this speech be the second half of the piece before it? A finished question ends on a word that carries meaning. */
  private finishes(earlier: string, rest: Segment): boolean {
    if (classify(rest.text).question || !/^(?:statement|fragment)$/.test(classify(rest.text).rule)) return false
    const first = classify(earlier)
    return first.rule !== 'blank' && (LITTLE_WORD.test(earlier) || (earlier.endsWith(',') && !first.question))
  }

  private ask(segment: Segment): void {
    this.asked.push({
      fullText: segment.text,
      event: { id: segment.id, text: this.keepText ? segment.text : '', askedAt: segment.end, waited: null, endedBy: null },
    })
    this.asked.sort((a, b) => a.event.askedAt - b.event.askedAt)
  }

  /** One question with a short breath in it becomes one segment and one event. */
  private join(asked: Asked, rest: Segment): void {
    asked.fullText = `${asked.fullText.replace(/[.?!,\s]+$/, '')} ${rest.text.charAt(0).toLowerCase()}${rest.text.slice(1)}`
    asked.event.text = this.keepText ? asked.fullText : ''
    asked.event.askedAt = rest.end
    const saved = this.saved.find((s) => s.id === asked.event.id)
    if (saved) Object.assign(saved, { text: asked.event.text, end: rest.end })
    const tail = this.speech.findIndex((s) => Math.abs(s.start - rest.start) <= SAME_START)
    if (tail >= 0) this.speech.splice(tail, 1)
    const head = this.speech.find((s) => saved && Math.abs(s.start - saved.start) <= SAME_START)
    if (head) head.end = rest.end
  }

  private note(start: number, end: number | null, speaker: Speaker): void {
    const known = this.speech.find((s) => Math.abs(s.start - start) <= SAME_START)
    if (known) {
      known.start = start
      known.end = end ?? known.end
      if (speaker !== 'unknown') known.speaker = speaker
      return
    }
    this.speech.push({ start, end, speaker })
    this.speech.sort((a, b) => a.start - b.start)
  }

  /** Works out every wait again from the speech known so far. Late transcripts then need no special case. */
  private settle(): void {
    for (const { event } of this.asked) {
      const next = this.speech.find((s) => s.start >= event.askedAt - 1e-6)
      event.waited = next ? Math.max(0, Math.round((next.start - event.askedAt) * 1000) / 1000) : null
      event.endedBy = next ? next.speaker : null
    }
  }
}
