import { LessonEngine, saveLesson, type Lesson, type LiveState } from '../engine/index.ts'
import type { BrowserModels } from './browser-models.ts'
import { Pipeline, type Utterance } from './pipeline.ts'

export interface ListenOptions {
  /** Seconds to hold, 2 to 8. */
  target?: number
  /** False keeps words out of the lesson. `questions` keeps only the words of questions. Questions are recognised either way. */
  keepText?: boolean | 'questions'
  title?: string
  /** Called about 30 times a second while sound comes in. */
  onState?: (state: LiveState) => void
  /** Listening broke and has stopped. */
  onError?: (error: Error) => void
  /** Timing of each stretch of speech, for tests. */
  onUtterance?: (u: Utterance) => void
}

export interface Listening {
  readonly engine: LessonEngine
  /** Stops and returns the finished lesson. Safe to call twice. */
  stop(): Promise<Lesson>
  /** Settles when a file or replay reaches its end, or after stop(). */
  readonly finished: Promise<Lesson>
}

/** The part shared by the microphone and files. */
export async function openSession(models: BrowserModels, options: ListenOptions, about: { title: string; synthetic: boolean }) {
  await models.reset()
  const engine = new LessonEngine({ target: options.target, keepText: options.keepText })
  let broken = false
  const pipeline = new Pipeline({
    engine,
    models,
    onChange: () => options.onState?.(engine.state()),
    onUtterance: options.onUtterance,
  })
  let resolve!: (lesson: Lesson) => void
  let reject!: (error: Error) => void
  const finished = new Promise<Lesson>((a, b) => { resolve = a; reject = b })
  finished.catch(() => {})

  return {
    engine,
    finished,
    pipeline,
    fail(error: unknown): void {
      if (broken) return
      broken = true
      const e = error instanceof Error ? error : new Error(String(error))
      reject(e)
      options.onError?.(e)
    },
    async close(): Promise<Lesson> {
      try {
        await pipeline.finish()
        resolve(saveLesson(engine, about))
      } catch (error) {
        this.fail(error)
      }
      return finished
    },
  }
}
