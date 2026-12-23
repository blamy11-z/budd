/**
 * Runs the shipped pipeline over synthetic lessons in Node and saves what it heard.
 *
 *   node eval/run.ts <model> <lesson,lesson>
 *
 * Recogniser times from this run are not latency: Node feeds audio far faster than real time.
 * eval/browser.ts measures latency.
 *
 * Held-out lessons need --held-out, so nobody runs them by accident while tuning.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LessonEngine } from '../src/engine/index.ts'
import { SPEECH_MODELS, type SpeechModelId } from '../src/listen/models.ts'
import { Pipeline, type Utterance } from '../src/listen/pipeline.ts'
import { loadRecognizer } from '../src/listen/recognizer.ts'
import { changedSinceFreeze } from './freeze.ts'
import { audioOf, CACHE, framesOf, speechProbability, split } from './lib.ts'

const [model, lessons, ...flags] = process.argv.slice(2) as [SpeechModelId, string, ...string[]]
if (!SPEECH_MODELS[model] || !lessons) throw new Error('usage: node eval/run.ts <model> <lesson,lesson> [--held-out]')
const names = lessons.split(',')
if (names.some((l) => split.heldOut.includes(l)) && !flags.includes('--held-out')) throw new Error('held-out lesson: add --held-out')
if (flags.includes('--held-out') && changedSinceFreeze().length) throw new Error(`changed since the freeze: ${changedSinceFreeze().join(', ')}`)

const dir = join(CACHE, model)
mkdirSync(dir, { recursive: true })
const recogniser = await loadRecognizer(model, 'cpu')
for (const lesson of names) {
  for (const condition of split.conditions) {
    const file = join(dir, `${lesson}.${condition}.json`)
    if (existsSync(file) && !flags.includes('--again')) continue
    const p = await speechProbability(lesson, condition)
    const heard: Utterance[] = []
    let i = 0
    const pipeline = new Pipeline({
      engine: new LessonEngine(),
      models: {
        detect: async () => p[i++]!,
        recognise: (audio) => recogniser.text(audio),
      },
      onUtterance: (u) => heard.push(u),
    })
    for (const frame of framesOf(audioOf(lesson, condition))) {
      pipeline.push(frame)
      await pipeline.settled()
    }
    await pipeline.finish()
    heard.sort((a, b) => a.start - b.start)
    writeFileSync(file, JSON.stringify(heard))
    console.log(model, lesson, condition, heard.length, 'utterances')
  }
}
