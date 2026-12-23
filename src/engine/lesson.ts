import { LessonEngine } from './engine.ts'
import type { Lesson, QuestionEvent, Segment } from './types.ts'

export function saveLesson(engine: LessonEngine, about: { title: string; synthetic: boolean; durationSec?: number }): Lesson {
  return {
    format: 'budd-lesson',
    version: 1,
    title: about.title,
    synthetic: about.synthetic,
    segments: engine.segments(),
    summary: engine.summary(about.durationSec),
  }
}

/** Checks a parsed JSON file and says what is wrong with it. */
export function readLesson(value: unknown): Lesson {
  const l = value as Partial<Lesson> | null
  if (!l || typeof l !== 'object' || l.format !== 'budd-lesson') throw new Error('This file is not a saved lesson.')
  if (l.version !== 1) throw new Error('This lesson was saved by a newer version of Budd.')
  if (typeof l.synthetic !== 'boolean') throw new Error('The lesson file does not say whether its audio was synthetic.')
  if (!l.summary || !Number.isFinite(l.summary.durationSec) || !Number.isFinite(l.summary.target) || !Array.isArray(l.summary.questions))
    throw new Error('The lesson file has no summary.')
  if (!l.summary.questions.every(isQuestionEvent)) throw new Error('The lesson file has a damaged list of questions.')
  if (!Array.isArray(l.segments) || !l.segments.every(isSegment)) throw new Error('The lesson file has a damaged list of speech.')
  return l as Lesson
}

function isQuestionEvent(q: QuestionEvent): boolean {
  return !!q && Number.isFinite(q.id) && Number.isFinite(q.askedAt) && typeof q.text === 'string' && (q.waited === null || Number.isFinite(q.waited))
}

function isSegment(s: Segment): boolean {
  return !!s && Number.isFinite(s.id) && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end >= s.start && typeof s.text === 'string'
    && (s.speaker === 'teacher' || s.speaker === 'other' || s.speaker === 'unknown')
}

/** An engine that trusts which segments the saved lesson counted as questions. Works for lessons without text. */
export function engineFor(lesson: Lesson, target: number = lesson.summary.target): LessonEngine {
  const asked = new Set(lesson.summary.questions.map((q) => q.id))
  return new LessonEngine({ target, decide: (s) => asked.has(s.id) })
}
