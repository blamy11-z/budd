/**
 * Runs the frozen pipeline on ten minutes of a real lecture and compares it to a rough reference.
 * Needs the recording in eval/audio/real, which is not in the repository. Rules: eval/PROTOCOL-REAL.md.
 *
 *   python eval/real_reference.py && node eval/real.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LessonEngine } from '../src/engine/index.ts'
import { DEFAULT_MODEL } from '../src/listen/models.ts'
import { Pipeline, type Utterance } from '../src/listen/pipeline.ts'
import { loadRecognizer } from '../src/listen/recognizer.ts'
import { changedSinceFreeze } from './freeze.ts'
import { audioOf, CACHE, framesOf, HERE, percentile, speechProbability } from './lib.ts'
import { replay } from './score.ts'

interface Reference { recording: string; markedBy: string; note: string; durationSec: number; questions: { label: 'lesson' | 'any'; about: string; roughEnd: number; end: number | null; wait: number | null }[] }
const reference = JSON.parse(readFileSync(join(HERE, 'truth-real', 'mit-5_95j-lec06.json'), 'utf8')) as Reference
const changed = changedSinceFreeze()
if (changed.length) throw new Error(`changed since the freeze: ${changed.join(', ')}`)

const file = join(CACHE, 'real.json')
if (!existsSync(file)) {
  const p = await speechProbability('real/lecture', 'clean').catch(() => null)
  if (!p) throw new Error('no recording: python eval/real_reference.py')
  const recogniser = await loadRecognizer(DEFAULT_MODEL, 'cpu')
  const heard: Utterance[] = []
  let i = 0
  const pipeline = new Pipeline({ engine: new LessonEngine(), models: { detect: async () => p[i++]!, recognise: (a) => recogniser.text(a) }, onUtterance: (u) => heard.push(u) })
  for (const frame of framesOf(audioOf('real/lecture', 'clean'))) {
    pipeline.push(frame)
    await pipeline.settled()
  }
  await pipeline.finish()
  writeFileSync(file, JSON.stringify(heard.sort((a, b) => a.start - b.start)))
}
const heard = JSON.parse(readFileSync(file, 'utf8')) as Utterance[]
const found = replay(heard).summary().questions

const ms = (n: number | null) => (n === null ? null : Math.round(n))

function against(labels: string[]) {
  const wanted = reference.questions.filter((q) => labels.includes(q.label))
  const pairs = found.flatMap((q) => wanted.map((w) => ({ q, w, d: Math.abs(q.askedAt - (w.end ?? w.roughEnd)), near: w.end === null ? 1.5 : 0.75 }))).filter((x) => x.d <= x.near).sort((a, b) => a.d - b.d)
  const used = new Set<unknown>()
  const matched = pairs.filter(({ q, w }) => !used.has(q) && !used.has(w) && (used.add(q), used.add(w), true))
  const errors = matched.flatMap(({ q, w }) => (q.waited === null || w.wait === null ? [] : [Math.abs(q.waited - w.wait) * 1000]))
  return {
    precision: { value: Number((matched.length / found.length).toFixed(4)), matched: matched.length, detected: found.length },
    recall: { value: Number((matched.length / wanted.length).toFixed(4)), matched: matched.length, reference: wanted.length },
    waitErrorMs: { questions: errors.length, median: ms(percentile(errors, 0.5)), p90: ms(percentile(errors, 0.9)), max: ms(percentile(errors, 1)) },
    missed: wanted.filter((w) => !matched.some((m) => m.w === w)).map((w) => w.about),
  }
}
const out = {
  synthetic: false,
  recording: reference.recording,
  markedBy: reference.markedBy,
  note: reference.note,
  caveat: 'One lecture for adults, 12 reference questions. A rough check, not a measure of accuracy in a school class.',
  protocol: 'eval/PROTOCOL-REAL.md',
  reproduce: ['python eval/real_reference.py', 'node eval/real.ts'],
  minutes: reference.durationSec / 60,
  stretchesOfSpeech: heard.length,
  questionsAboutTheTopic: against(['lesson']),
  everyQuestionPutToSomeone: against(['lesson', 'any']),
}
writeFileSync(join(HERE, '..', 'results', 'engine-real.json'), JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify(out, null, 1))
if (process.argv.includes('--text')) for (const q of found) console.log(q.askedAt.toFixed(1), q.waited, q.text)
