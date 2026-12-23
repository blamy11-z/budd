/**
 * Can the teacher be told from students on the device? Tune half, noisy copies.
 *
 * The first three teacher lines act as the voice sample. Every later line is compared to it with a speaker
 * embedding model. Prints how often a label would be given and how often it would be wrong for each pair of limits.
 */
import { AutoModel, AutoProcessor } from '@huggingface/transformers'
import { audioOf, percentile, split, truthOf } from './lib.ts'

const REPO = 'onnx-community/wespeaker-voxceleb-resnet34-LM'
const processor = await AutoProcessor.from_pretrained(REPO)
const model = await AutoModel.from_pretrained(REPO, { device: 'cpu', dtype: 'fp32' })
async function embed(x: Float32Array): Promise<Float32Array> {
  const out = await model(await processor(x))
  const v = (out.last_hidden_state ?? out.embeddings ?? Object.values(out)[0]).data as Float32Array
  const n = Math.hypot(...v)
  return v.map((a) => a / n)
}
const dot = (a: Float32Array, b: Float32Array) => a.reduce((s, v, i) => s + v * b[i]!, 0)

const seen: { teacher: boolean; similarity: number; seconds: number; condition: string }[] = []
for (const lesson of process.argv.length > 2 ? process.argv.slice(2).filter((l) => split.tune.includes(l)) : split.tune)
  for (const condition of ['snr20', 'snr10']) {
    const x = audioOf(lesson, condition)
    const { lines } = truthOf(lesson)
    const sample = lines.filter((l) => l.who === 'teacher').slice(0, 3)
    const voice = await embed(Float32Array.from(sample.flatMap((l) => [...x.subarray(l.start * 16000, l.end * 16000)])))
    for (const l of lines.filter((l) => !sample.includes(l)))
      seen.push({ teacher: l.who === 'teacher', similarity: dot(voice, await embed(x.slice(l.start * 16000, l.end * 16000))), seconds: l.end - l.start, condition })
  }
for (const teacher of [true, false]) {
  const v = seen.filter((s) => s.teacher === teacher).map((s) => s.similarity)
  console.log(teacher ? 'teacher ' : 'students', v.length, [0, 0.05, 0.5, 0.95, 1].map((q) => percentile(v, q)!.toFixed(2)).join(' '))
}
for (const [low, high] of [[0.1, 0.5], [0.15, 0.4], [0.2, 0.35], [0.25, 0.3]] as const) {
  const labelled = seen.filter((s) => s.similarity >= high || s.similarity <= low)
  const wrong = labelled.filter((s) => s.teacher !== s.similarity >= high)
  console.log(`other below ${low}, teacher above ${high}: labelled ${labelled.length}/${seen.length}, wrong ${wrong.length}`)
}
