/**
 * Runs another recogniser over parts of the real lecture that are already open, to choose a model. Not a test.
 *
 *   node eval/hear-again.ts <part> <model>
 */
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LessonEngine } from '../src/engine/index.ts'
import type { SpeechModelId } from '../src/listen/models.ts'
import { Pipeline, type Utterance } from '../src/listen/pipeline.ts'
import { loadRecognizer } from '../src/listen/recognizer.ts'
import { audioOf, CACHE, framesOf, speechProbability } from './lib.ts'

const [part, model] = process.argv.slice(2) as [string, SpeechModelId]
const file = join(CACHE, `real-${part}.${model}.json`)
if (!existsSync(file)) {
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
  writeFileSync(file, JSON.stringify(heard.sort((a, b) => a.start - b.start)))
}
