import { engineFor, type Lesson, type LessonEngine } from '../engine/index.ts'
import { saveLesson } from '../engine/index.ts'
import type { Listening, ListenOptions } from './session.ts'

export interface ReplayOptions extends ListenOptions {
  /** 1 is real time. */
  speed?: number
  /** Start here instead of at the beginning, seconds. */
  from?: number
}

/** Feeds a saved lesson to the engine up to any moment. No clock of its own. */
export class LessonPlayer {
  readonly engine: LessonEngine
  private readonly events: { at: number; run: (e: LessonEngine) => void }[]
  private next = 0
  private readonly length: number

  constructor(lesson: Lesson, target?: number) {
    this.engine = engineFor(lesson, target)
    this.length = lesson.summary.durationSec
    this.events = lesson.segments
      .flatMap((s) => [
        { at: s.start, run: (e: LessonEngine) => e.speechStart(s.start) },
        { at: s.end, run: (e: LessonEngine) => { e.speechEnd(s.end); e.segment(s) } },
      ])
      .sort((a, b) => a.at - b.at)
  }

  /** Returns true when the lesson is over. */
  advance(to: number): boolean {
    const now = Math.min(to, this.length)
    while (this.next < this.events.length && this.events[this.next]!.at <= now) this.events[this.next++]!.run(this.engine)
    this.engine.tick(now)
    return to >= this.length
  }
}

/** Plays a saved lesson without a microphone or any model. */
export function replayLesson(lesson: Lesson, options: ReplayOptions = {}): Listening {
  const player = new LessonPlayer(lesson, options.target)
  const speed = options.speed ?? 1
  const began = performance.now()
  let resolve!: (lesson: Lesson) => void
  const finished = new Promise<Lesson>((r) => { resolve = r })
  let done = false
  const stop = () => {
    if (!done) {
      done = true
      clearInterval(timer)
      resolve(saveLesson(player.engine, { title: lesson.title, synthetic: lesson.synthetic }))
    }
    return finished
  }
  const step = () => {
    const over = player.advance((options.from ?? 0) + ((performance.now() - began) / 1000) * speed)
    options.onState?.(player.engine.state())
    if (over) void stop()
  }
  const timer = setInterval(step, 33)
  step()
  return { engine: player.engine, finished, stop }
}
