/**
 * Plays part of a lesson in real time through the shipped file source in Chrome and measures when each question is decided.
 * Counts late decisions too, where someone spoke before the hold could appear.
 *
 *   node eval/live.ts <model> <webgpu|wasm> <lesson> <condition> [--held-out]
 *
 * Plays the 45 seconds with the most teacher questions in them, so one run stays under a minute.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { join } from 'node:path'
import type { SpeechModelId } from '../src/listen/models.ts'
import { CACHE, split, truthOf } from './lib.ts'
import { openPage } from './open.ts'
import type { Bench } from './page/page.ts'

/** Share of the processor in use by everything else on the computer, over three seconds before the run. */
async function busyBefore(): Promise<number> {
  const read = () => cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, all: a.all + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, all: 0 })
  const a = read()
  await new Promise((r) => setTimeout(r, 3000))
  const b = read()
  return 1 - (b.idle - a.idle) / (b.all - a.all)
}

const LENGTH = 45
const NEAR = 0.75
const [model, device, lesson, condition, ...flags] = process.argv.slice(2) as [SpeechModelId, 'webgpu' | 'wasm', string, string, ...string[]]
if (split.heldOut.includes(lesson) && !flags.includes('--held-out')) throw new Error('held-out lesson: add --held-out')

const lines = truthOf(lesson).lines
const windows = lines.map((l) => {
  const from = Math.max(0, l.start - 0.5)
  return { from, to: from + LENGTH, asked: lines.filter((q) => q.question && q.start >= from && q.end + 1.5 <= from + LENGTH) }
})
const best = windows.reduce((a, b) => (b.asked.length > a.asked.length ? b : a))
const otherLoad = Number((await busyBefore()).toFixed(2))
const { page, close } = await openPage()
try {
  const r = await page.evaluate(([job, cut]) => (window as unknown as { bench: Bench }).bench.listen(job, 'live', cut), [{ model, device, lesson, condition }, { from: best.from, to: best.to }] as const)
  const questions = best.asked.map((q) => {
    const end = q.end - best.from
    const near = (at: number) => Math.abs(at - end) <= NEAR
    const found = r.lesson.summary.questions.find((f) => near(f.askedAt))
    const decided = found && r.decided.find((d) => Math.abs(d.end - found.askedAt) < 0.01)
    return { text: q.text, gap: q.gap, latencyMs: decided ? Math.round((decided.at - end) * 1000) : null, recognised: !!found, shown: r.shown.some((s) => near(s.askedAt)) }
  })
  const ms = questions.flatMap((q) => (q.latencyMs === null ? [] : [q.latencyMs]))
  mkdirSync(join(CACHE, 'live'), { recursive: true })
  writeFileSync(join(CACHE, 'live', `${model}.${device}.${lesson}.${condition}.${otherLoad < 0.5 ? 'quiet' : 'busy'}.json`), JSON.stringify({ otherLoad, model, device, lesson, condition, from: best.from, to: best.to, questions, recogniseMs: r.heard.map((u) => Math.round(u.recogniseMs)) }))
  console.log(model, device, lesson, condition, `computer ${Math.round(otherLoad * 100)}% busy before, played ${questions.length}, recognised ${ms.length}, hold shown ${questions.filter((q) => q.shown).length}, latency ms ${ms.join(' ')}`)
} finally {
  await close()
}
