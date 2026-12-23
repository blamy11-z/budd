/**
 * Second check on the real lecture. Rules: eval/PROTOCOL-ROOM.md.
 *
 *   node eval/room.ts hear room-a          run the recogniser on one part and cache what it heard
 *   node eval/room.ts score                compare the cached test parts with the labels, write results/engine-room.json
 *
 * The test parts need --test and unchanged rules.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LessonEngine } from '../src/engine/index.ts'
import { DEFAULT_MODEL, type SpeechModelId } from '../src/listen/models.ts'
import { Pipeline, type Utterance } from '../src/listen/pipeline.ts'
import { loadRecognizer } from '../src/listen/recognizer.ts'
import { changedSinceFreeze } from './freeze.ts'
import { audioOf, CACHE, framesOf, HERE, percentile, speechProbability } from './lib.ts'
import { replay } from './score.ts'

type Label = 'asked' | 'check' | 'self'
interface Room { recording: string; markedBy: string; parts: Record<string, { from: number; to: number }>; questions: { at: number; label: Label; about: string }[] }
const room = JSON.parse(readFileSync(join(HERE, 'truth-real', 'room.json'), 'utf8')) as Room
const TEST = Object.keys(room.parts)
const NEAR = 2
const BARELY = 1

const place = (part: string, model: string) => join(CACHE, `real-${part}.${model}.json`)

async function hear(part: string, model: SpeechModelId) {
  const p = await speechProbability(`real/${part}`, 'clean')
  const recogniser = await loadRecognizer(model, 'cpu')
  const heard: Utterance[] = []
  let i = 0
  const pipeline = new Pipeline({ engine: new LessonEngine(), models: { detect: async () => p[i++]!, recognise: (a) => recogniser.text(a) }, onUtterance: (u) => heard.push(u) })
  for (const frame of framesOf(audioOf(`real/${part}`, 'clean'))) {
    pipeline.push(frame)
    await pipeline.settled()
  }
  await pipeline.finish()
  writeFileSync(place(part, model), JSON.stringify(heard.sort((a, b) => a.start - b.start)))
  console.log(part, model, heard.length, 'stretches of speech')
}

function compare(model: string) {
  const holds = TEST.flatMap((part) => {
    const { from } = room.parts[part]!
    return replay(JSON.parse(readFileSync(place(part, model), 'utf8')) as Utterance[]).summary().questions.map((q) => ({ at: q.askedAt + from, waited: q.waited, text: q.text }))
  })
  const pairs = holds.flatMap((h) => room.questions.map((q) => ({ h, q, d: Math.abs(h.at - q.at) }))).filter((x) => x.d <= NEAR).sort((a, b) => a.d - b.d)
  const label = new Map<unknown, Label>(), found = new Set<unknown>()
  for (const { h, q } of pairs) if (!label.has(h) && !found.has(q)) { label.set(h, q.label); found.add(q) }
  const asked = room.questions.filter((q) => q.label === 'asked')
  const sorted = { asked: 0, check: 0, self: 0, none: 0 }
  for (const h of holds) sorted[label.get(h) ?? 'none']++
  const other = holds.filter((h) => label.get(h) !== 'asked').map((h) => h.waited ?? Infinity)
  return {
    found: { asked: asked.length, withHold: asked.filter((q) => found.has(q)).length },
    holds: { all: holds.length, ...sorted },
    holdsNobodyWasAskedFor: { count: other.length, underOneSecond: other.filter((w) => w < BARELY).length, medianSeconds: Number((percentile(other, 0.5) ?? 0).toFixed(2)) },
    missed: asked.filter((q) => !found.has(q)).map((q) => q.about),
    lines: holds.map((h) => `${h.at.toFixed(1)} ${label.get(h) ?? 'none'} ${h.waited} ${h.text.slice(-140)}`),
  }
}

const [job, ...rest] = process.argv.slice(2)
const flags = rest.filter((r) => r.startsWith('--')), [part, model = DEFAULT_MODEL] = rest.filter((r) => !r.startsWith('--')) as [string, SpeechModelId?]
if (job === 'hear') {
  if (TEST.includes(part)) {
    if (!flags.includes('--test')) throw new Error('test part: add --test')
    if (changedSinceFreeze().length) throw new Error(`changed since the freeze: ${changedSinceFreeze().join(', ')}`)
  }
  if (!existsSync(place(part, model)) || flags.includes('--again')) await hear(part, model)
} else if (job === 'score') {
  const { lines, ...out } = compare(DEFAULT_MODEL)
  writeFileSync(join(HERE, '..', 'results', 'engine-room.json'), JSON.stringify({
    synthetic: false, recording: room.recording, minutes: Number((TEST.reduce((n, p) => n + room.parts[p]!.to - room.parts[p]!.from, 0) / 60).toFixed(1)),
    markedBy: room.markedBy, protocol: 'eval/PROTOCOL-ROOM.md', caveat: 'One lecturer and a room of adults. Not a school class.', ...out,
  }, null, 2) + '\n')
  console.log(JSON.stringify(out, null, 1))
  if (flags.includes('--text')) console.log(lines.join('\n'))
} else throw new Error('usage: node eval/room.ts hear <part> | score')
