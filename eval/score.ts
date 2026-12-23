/**
 * Scores cached runs against the ground truth.
 *
 *   node eval/score.ts <model> tune|held-out [--misses]
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { classify, LessonEngine } from '../src/engine/index.ts'
import { report, type Utterance } from '../src/listen/pipeline.ts'
import { CACHE, percentile, split, truthOf, type Line } from './lib.ts'

const NEAR = 0.75 // seconds, from PROTOCOL.md

export interface Counts {
  teacherQuestions: number
  detected: number
  matched: number
  precision: number
  recall: number
  f1: number
  falseHolds: Record<string, number>
}
export interface Score extends Counts {
  waitErrorMs: { count: number; median: number | null; p90: number | null; max: number | null }
  misses: string[]
  extras: string[]
}

/** The engine's view of a run, fed in the order the live tab would. */
export function replay(heard: Utterance[], target = 3): LessonEngine {
  const engine = new LessonEngine({ target })
  for (const u of heard) {
    engine.speechStart(u.start)
    engine.speechEnd(u.end)
    report(engine, u)
  }
  return engine
}

const KIND: Record<string, string> = { m: 'managerial', r: 'rhetorical or check-in', s: 'statement' }

export function score(runs: { lesson: string; condition: string; heard: Utterance[] }[]): Score {
  let teacherQuestions = 0, detected = 0, matched = 0
  const errors: number[] = [], misses: string[] = [], extras: string[] = []
  const falseHolds: Record<string, number> = {}
  for (const { lesson, condition, heard } of runs) {
    const lines = truthOf(lesson).lines
    const found = replay(heard).summary().questions
    const left = new Set(lines.filter((l) => l.question))
    teacherQuestions += left.size
    detected += found.length
    const pairs = found.flatMap((q) => [...left].map((l) => ({ q, l, d: Math.abs(q.askedAt - l.end) }))).filter((p) => p.d <= NEAR).sort((a, b) => a.d - b.d)
    const used = new Set<number>()
    for (const { q, l } of pairs) {
      if (used.has(q.id) || !left.has(l)) continue
      used.add(q.id)
      left.delete(l)
      matched++
      if (q.waited !== null) errors.push(Math.abs(q.waited - l.gap) * 1000)
      if (q.waited === null || Math.abs(q.waited - l.gap) > 0.5) misses.push(`WAIT ${lesson} ${condition} ${q.waited?.toFixed(2)} for ${l.gap}: ${q.text}`)
    }
    for (const l of left) {
      const near = heard.filter((u) => Math.min(u.end, l.end) - Math.max(u.start, l.start) > 0.1).map((u) => `${u.text} [${classify(u.text).rule}]`)
      misses.push(`MISS ${lesson} ${condition}: ${l.text}  <- ${near.join(' | ') || 'no speech found'}`)
    }
    for (const q of found.filter((q) => !used.has(q.id))) {
      const by = lines.reduce<Line | null>((best, l) => (!best || Math.abs(l.end - q.askedAt) < Math.abs(best.end - q.askedAt) ? l : best), null)!
      const kind = by.who === 'teacher' ? `teacher ${by.question ? 'question, cut in two' : KIND[by.kind]}` : `student ${by.kind === 'q' ? 'question' : 'statement'}`
      falseHolds[kind] = (falseHolds[kind] ?? 0) + 1
      extras.push(`EXTRA ${lesson} ${condition} (${kind}): ${q.text} [${classify(q.text).rule}]  <- ${by.text}`)
    }
  }
  const precision = detected ? matched / detected : 0
  const recall = teacherQuestions ? matched / teacherQuestions : 0
  return {
    teacherQuestions, detected, matched, precision, recall, f1: matched ? (2 * precision * recall) / (precision + recall) : 0, falseHolds,
    waitErrorMs: { count: errors.length, median: percentile(errors, 0.5), p90: percentile(errors, 0.9), max: percentile(errors, 1) },
    misses, extras,
  }
}

export function load(model: string, lessons: string[], conditions = split.conditions) {
  return lessons.flatMap((lesson) => conditions.map((condition) => {
    const file = join(CACHE, model, `${lesson}.${condition}.json`)
    if (!existsSync(file)) throw new Error(`no cached run for ${model} ${lesson} ${condition}`)
    return { lesson, condition, heard: JSON.parse(readFileSync(file, 'utf8')) as Utterance[] }
  }))
}

if (import.meta.main) {
  const [model, half, ...flags] = process.argv.slice(2)
  const lessons = half === 'held-out' ? split.heldOut : split.tune
  for (const conditions of [...split.conditions.map((c) => [c]), split.conditions]) {
    const s = score(load(model!, lessons, conditions))
    const pct = (n: number) => (n * 100).toFixed(1)
    console.log(`${model} ${conditions.length > 1 ? 'all' : conditions[0]}: precision ${pct(s.precision)}% (${s.matched}/${s.detected}) recall ${pct(s.recall)}% (${s.matched}/${s.teacherQuestions}) F1 ${pct(s.f1)}  wait error ms median ${s.waitErrorMs.median?.toFixed(0)} p90 ${s.waitErrorMs.p90?.toFixed(0)} max ${s.waitErrorMs.max?.toFixed(0)}  ${JSON.stringify(s.falseHolds)}`)
    if (flags.includes('--misses') && conditions.length > 1) console.log([...s.misses, ...s.extras].join('\n'))
  }
}
