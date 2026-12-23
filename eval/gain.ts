/** How loud should the detector's copy of the sound be to hear quiet students? Tune half, noisy copies only. */
import { loadDetector } from '../src/listen/recognizer.ts'
import { Leveler } from '../src/listen/level.ts'
import { Segmenter } from '../src/listen/segmenter.ts'
import { audioOf, framesOf, percentile, split, truthOf } from './lib.ts'

const detector = await loadDetector('cpu')
for (const lesson of process.argv.slice(2).filter((l) => split.tune.includes(l)))
  for (const condition of ['snr20', 'snr10'])
    for (const aim of [0, 0.4, 0.7, 1.2]) {
      const leveler = new Leveler(aim)
      detector.reset()
      const seg = new Segmenter(), found: { start: number; end: number }[] = []
      for (const f of framesOf(audioOf(lesson, condition))) {
        const p = await detector.frame(leveler.apply(f))
        for (const m of seg.push(f, p)) if (m.type === 'end') found.push(m)
      }
      const lines = truthOf(lesson).lines
      let missed = 0
      const late: number[] = []
      for (const l of lines) {
        const hit = found.find((f) => Math.min(f.end, l.end) - Math.max(f.start, l.start) > 0.1)
        if (hit) late.push((hit.start - l.start) * 1000)
        else missed++
      }
      const ghosts = found.filter((f) => !lines.some((l) => Math.min(f.end, l.end) - Math.max(f.start, l.start) > 0.1)).length
      console.log(lesson, condition, aim ? `level ${aim}` : 'as recorded', 'missed', missed, 'ghosts', ghosts, 'start late ms p50/p90/max', [0.5, 0.9, 1].map((q) => percentile(late, q)!.toFixed(0)).join('/'))
    }
