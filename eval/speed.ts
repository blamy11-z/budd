/** Step 2 of the model choice rule: time to transcribe one utterance in a browser.  node eval/speed.ts <model> <webgpu|wasm> */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SpeechModelId } from '../src/listen/models.ts'
import { CACHE, percentile, split, truthOf } from './lib.ts'
import { openPage } from './open.ts'
import type { Bench } from './page/page.ts'

const [model, device] = process.argv.slice(2) as [SpeechModelId, 'webgpu' | 'wasm']
const lesson = split.tune[0]!
const { page, close } = await openPage()
try {
  const gpu = await page.evaluate(() => (window as unknown as { bench: Bench }).bench.gpu())
  const r = await page.evaluate(([job, lines]) => (window as unknown as { bench: Bench }).bench.speed(job, lines), [{ model, device, lesson, condition: 'snr20' }, truthOf(lesson).lines] as const)
  mkdirSync(join(CACHE, 'speed'), { recursive: true })
  const out = { model, device: r.device, gpu: device === 'webgpu' ? gpu : undefined, utterances: r.ms.length, medianMs: percentile(r.ms, 0.5), p90Ms: percentile(r.ms, 0.9), loadMs: r.loadMs }
  writeFileSync(join(CACHE, 'speed', `${model}.${device}.json`), JSON.stringify(out))
  console.log(JSON.stringify(out))
} finally {
  await close()
}
