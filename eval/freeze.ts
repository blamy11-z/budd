/**
 * Records the exact decision code and thresholds before held-out audio is opened.
 *
 * Round 1, frozen-round-1.json: opened the held-out half of the synthetic lessons. Its errors were then read and fixed.
 * Round 2, frozen.json: opened parts room-b and room-c of the real lecture.
 *
 *   node eval/freeze.ts          write eval/frozen.json, once, after tuning
 *   node eval/freeze.ts --check  fail when the code changed since
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { HERE } from './lib.ts'

const FILES = ['src/engine/classify.ts', 'src/engine/engine.ts', 'src/listen/segmenter.ts', 'src/listen/level.ts', 'src/listen/models.ts', 'src/listen/pipeline.ts', 'src/listen/recognizer.ts', 'eval/split.json', 'eval/PROTOCOL.md', 'eval/PROTOCOL-ROOM.md', 'eval/truth-real/room.json']
const PLACE = join(HERE, 'frozen.json')
const now = () => Object.fromEntries(FILES.map((f) => [f, createHash('sha256').update(readFileSync(join(HERE, '..', f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16)]))

/** Files that differ from the frozen version. */
export function changedSinceFreeze(): string[] {
  if (!existsSync(PLACE)) throw new Error('Nothing is frozen yet: node eval/freeze.ts')
  const then = JSON.parse(readFileSync(PLACE, 'utf8')) as Record<string, string>
  return Object.entries(now()).filter(([f, h]) => then[f] !== h).map(([f]) => f)
}

if (import.meta.main) {
  if (process.argv.includes('--check')) {
    const changed = changedSinceFreeze()
    console.log(changed.length ? `changed since the freeze: ${changed.join(', ')}` : 'unchanged since the freeze')
    process.exitCode = changed.length ? 1 : 0
  } else if (existsSync(PLACE)) throw new Error('Already frozen. The held-out half can only be opened once.')
  else writeFileSync(PLACE, JSON.stringify(now(), null, 2) + '\n')
}
