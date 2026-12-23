/**
 * Does the shipped browser path give the same answers as the Node benchmark?
 * Sends whole lessons through listenFile() in Chrome as fast as it can and scores them the same way.
 *
 *   node eval/parity.ts <wasm|webgpu> <condition> <lesson,lesson> [--held-out]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_MODEL } from '../src/listen/models.ts'
import { CACHE, split } from './lib.ts'
import { openPage } from './open.ts'
import type { Bench } from './page/page.ts'

const [device, condition, lessons, ...flags] = process.argv.slice(2) as ['webgpu' | 'wasm', string, string, ...string[]]
const names = lessons.split(',')
if (names.some((l) => split.heldOut.includes(l)) && !flags.includes('--held-out')) throw new Error('held-out lesson: add --held-out')
const { page, close } = await openPage()
try {
  mkdirSync(join(CACHE, `browser-${device}`), { recursive: true })
  for (const lesson of names) {
    const r = await page.evaluate((job) => (window as unknown as { bench: Bench }).bench.listen(job, 'fast'), { model: DEFAULT_MODEL, device, lesson, condition })
    writeFileSync(join(CACHE, `browser-${device}`, `${lesson}.${condition}.json`), JSON.stringify(r.heard.sort((a, b) => a.start - b.start)))
    console.log(device, lesson, condition, r.heard.length, 'utterances', r.lesson.summary.questions.length, 'questions')
  }
} finally {
  await close()
}
