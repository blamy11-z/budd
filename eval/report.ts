/**
 * Writes results/engine.json and three finished lessons from the cached runs. Every percentage carries its counts.
 *
 *   node eval/report.ts
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { saveLesson } from '../src/engine/index.ts'
import { DEFAULT_MODEL, SPEECH_MODELS, type SpeechModelId } from '../src/listen/models.ts'
import { SEGMENTER } from '../src/listen/segmenter.ts'
import { CACHE, HERE, percentile, split, truthOf } from './lib.ts'
import { load, replay, score, type Score } from './score.ts'

const RESULTS = join(HERE, '..', 'results')
const round = (n: number | null, digits = 0) => (n === null ? null : Number(n.toFixed(digits)))
const share = (value: number, of: [string, number][]) => ({ value: round(value, 4), ...Object.fromEntries(of) })
const show = (s: Score) => ({
  precision: share(s.precision, [['matched', s.matched], ['detected', s.detected]]),
  recall: share(s.recall, [['matched', s.matched], ['teacherQuestions', s.teacherQuestions]]),
  f1: round(s.f1, 4),
  falseHolds: s.falseHolds,
  waitErrorMs: { questions: s.waitErrorMs.count, median: round(s.waitErrorMs.median), p90: round(s.waitErrorMs.p90), max: round(s.waitErrorMs.max) },
})
const json = (dir: string) => (existsSync(join(CACHE, dir)) ? readdirSync(join(CACHE, dir)).map((f) => JSON.parse(readFileSync(join(CACHE, dir, f), 'utf8'))) : [])
const count = (lessons: string[]) => {
  const lines = lessons.flatMap((l) => truthOf(l).lines)
  return {
    lessons, minutesPerCondition: round(lessons.reduce((n, l) => n + truthOf(l).durationSec, 0) / 60, 1),
    teacherQuestions: lines.filter((l) => l.question).length,
    teacherOtherLines: lines.filter((l) => l.who === 'teacher' && !l.question).length,
    studentLines: lines.filter((l) => l.who !== 'teacher').length,
  }
}

const speeds = json('speed') as { model: SpeechModelId; device: string; medianMs: number; p90Ms: number; utterances: number }[]
const compared = (Object.keys(SPEECH_MODELS) as SpeechModelId[]).map((model) => {
  let tune: ReturnType<typeof show> | string
  try {
    tune = show(score(load(model, split.tune)))
  } catch (error) {
    tune = `not measured: ${(error as Error).message}`
  }
  const transcribe = Object.fromEntries(speeds.filter((s) => s.model === model).map((s) => [s.device, { utterances: s.utterances, medianMs: round(s.medianMs), p90Ms: round(s.p90Ms) }]))
  return { model, downloadMB: SPEECH_MODELS[model].downloadMB, tune, transcribeOneUtterance: transcribe }
})

const live = json('live').filter((r) => r.model === DEFAULT_MODEL && split.heldOut.includes(r.lesson))
const latencyOf = (runs: typeof live) => {
  const questions = runs.flatMap((r) => r.questions as { gap: number; latencyMs: number | null; shown: boolean }[])
  const ms = questions.flatMap((q) => (q.latencyMs === null ? [] : [q.latencyMs]))
  return {
    teacherQuestionsPlayed: questions.length, recognised: ms.length,
    medianMs: round(percentile(ms, 0.5)), p90Ms: round(percentile(ms, 0.9)), maxMs: round(percentile(ms, 1)), under1s: ms.filter((v) => v < 1000).length,
    holdShown: questions.filter((q) => q.shown).length,
    recognisedButSomeoneSpokeFirst: questions.filter((q) => q.latencyMs !== null && !q.shown).length,
    runs: runs.map((r) => `${r.lesson} ${r.condition}, ${r.from.toFixed(0)} to ${r.to.toFixed(0)} s, computer ${Math.round(r.otherLoad * 100)}% busy before the run`),
  }
}
const latency = Object.fromEntries(['wasm', 'webgpu'].flatMap((device) => [['quiet', (n: number) => n < 0.5], ['busy', (n: number) => n >= 0.5]].map(([name, fits]) => {
  const runs = live.filter((r) => r.device === device && (fits as (n: number) => boolean)(r.otherLoad))
  return [`${device}, ${name} computer`, runs.length ? latencyOf(runs) : 'not measured']
})))

const out = {
  round: 3,
  openedBefore: 'The held-out lessons were opened in round 1 (results/engine-round-1.json) and their errors were read. The numbers here show the current rules on the same lessons. They are not a fresh test.',
  synthetic: true,
  note: 'All audio here is generated speech with generated noise. The lessons are fictional. No real classroom was recorded. The scripts and the question rules have the same author, so expect lower numbers in a real room: results/engine-room-round-2.json.',
  protocol: 'eval/PROTOCOL.md',
  reproduce: [
    'pip install edge-tts numpy', 'npm install',
    'python eval/synth.py voice', 'python eval/synth.py mix',
    `node eval/run.ts ${DEFAULT_MODEL} ${split.tune.join(',')}`,
    `node eval/run.ts ${DEFAULT_MODEL} ${split.heldOut.join(',')} --held-out`,
    `node eval/speed.ts ${DEFAULT_MODEL} wasm`,
    `node eval/live.ts ${DEFAULT_MODEL} wasm ${split.heldOut[0]} snr20 --held-out`,
    'node eval/report.ts',
  ],
  conditions: { clean: 'no noise', snr20: 'pink noise and babble 20 dB below the teacher', snr10: 'the same, 10 dB below the teacher', students: '6 dB quieter than the teacher in every condition' },
  audio: { tune: count(split.tune), heldOut: count(split.heldOut) },
  model: { chosen: DEFAULT_MODEL, weights: SPEECH_MODELS[DEFAULT_MODEL].repo, rule: 'eval/PROTOCOL.md, "Model choice rule"', compared },
  detector: { weights: 'onnx-community/silero-vad', thresholds: SEGMENTER },
  heldOut: {
    what: 'Shipped pipeline and 8-bit weights, run in Node on the processor.',
    all: show(score(load(DEFAULT_MODEL, split.heldOut))),
    byCondition: Object.fromEntries(split.conditions.map((c) => [c, show(score(load(DEFAULT_MODEL, split.heldOut, [c])))])),
  },
  decisionLatency: { what: 'Held-out lessons played in real time through the shipped file source in Chrome on a laptop. From the true end of the question to the decision that it was a question, for every recognised question. Busy means other programs used half of the processor or more just before the run.', target: 'well under 1000 ms', ...latency },
  speaker: 'Not told apart. Every speaker is "unknown", so a student question can start a hold.',
}
writeFileSync(join(RESULTS, 'engine.json'), JSON.stringify(out, null, 2) + '\n')

// history-2 is scored above like the others but not shipped as a sample: the recogniser turned a harmless line of it into something unfit for a class screen.
const LESSONS = { 'math-2': 'Area and perimeter, grade 6', 'science-2': 'Food webs, grade 7', 'reading-2': 'Poetry, grade 7' }
for (const [name, title] of Object.entries(LESSONS)) {
  const run = load(DEFAULT_MODEL, [name], ['snr20'])[0]!
  const lesson = saveLesson(replay(run.heard), { title, synthetic: true, durationSec: truthOf(name).durationSec })
  writeFileSync(join(RESULTS, `lesson-${name}.json`), JSON.stringify(lesson, null, 1) + '\n')
}
const h = out.heldOut.all
console.log(`held-out: precision ${h.precision.value} recall ${h.recall.value}`, JSON.stringify(h.waitErrorMs), JSON.stringify(latency))
