/** Checks the speech detector thresholds against the known edges. Tune half only: node eval/edges.ts <level> [lesson to cache] */
import { Segmenter, type SegmenterOptions } from '../src/listen/segmenter.ts'
import { audioOf, framesOf, percentile, speechProbability, split, truthOf } from './lib.ts'

const aim = Number(process.argv[2] ?? 1.2)
const only = process.argv.slice(3)
const trials: Partial<SegmenterOptions>[] = []
for (const aboveRoom of [6, 9, 12, 15, 18, 99]) trials.push({ aboveRoom })
const data = []
for (const lesson of only.length ? only.filter((l) => split.tune.includes(l)) : split.tune)
  for (const condition of split.conditions)
    data.push({ condition, truth: truthOf(lesson), frames: [...framesOf(audioOf(lesson, condition))], p: await speechProbability(lesson, condition, aim) })
if (only.length) process.exit(0)

for (const condition of split.conditions) {
  console.log(`\n${condition}   split = extra pieces, joined = lines run together, missed, ghost = speech in silence`)
  for (const trial of trials) {
    const starts: number[] = [], ends: number[] = []
    let pieces = 0, joined = 0, missed = 0, ghost = 0, lines = 0
    for (const d of data.filter((d) => d.condition === condition)) {
      const seg = new Segmenter(trial)
      const found: { start: number; end: number }[] = []
      d.frames.forEach((f, i) => { for (const m of seg.push(f, d.p[i]!)) if (m.type === 'end') found.push(m) })
      for (const m of seg.flush()) if (m.type === 'end') found.push(m)
      const over = (a: { start: number; end: number }, b: { start: number; end: number }) => Math.min(a.end, b.end) - Math.max(a.start, b.start) > 0.1
      lines += d.truth.lines.length
      for (const l of d.truth.lines) {
        const hits = found.filter((f) => over(f, l))
        if (!hits.length) { missed++; continue }
        pieces += hits.length - 1
        starts.push((hits[0]!.start - l.start) * 1000)
        ends.push((hits.at(-1)!.end - l.end) * 1000)
      }
      for (const f of found) {
        const n = d.truth.lines.filter((l) => over(f, l)).length
        if (n === 0) ghost++
        joined += Math.max(0, n - 1)
      }
    }
    const show = (v: number[]) => [0.1, 0.5, 0.9].map((q) => percentile(v, q)!.toFixed(0)).join('/')
    console.log(`${JSON.stringify(trial)}  split ${pieces} joined ${joined} missed ${missed} ghost ${ghost} of ${lines}  start ms ${show(starts)}  end ms ${show(ends)}`)
  }
}
