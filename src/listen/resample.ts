import { SAMPLE_RATE } from './constants.ts'

/** Brings live sound down to 16 kHz by averaging, chunk by chunk. For browsers that cannot do it themselves. */
export class Resampler {
  private readonly step: number
  private sum = 0
  private weight = 0

  constructor(fromRate: number) {
    this.step = fromRate / SAMPLE_RATE
    if (!(this.step >= 1)) throw new Error('The microphone records below 16 kHz.')
  }

  push(input: Float32Array): Float32Array {
    const out: number[] = []
    for (const v of input) {
      let left = 1
      while (this.weight + left >= this.step - 1e-9) {
        const take = this.step - this.weight
        out.push((this.sum + v * take) / this.step)
        left -= take
        this.sum = this.weight = 0
      }
      if (left > 1e-9) {
        this.sum += v * left
        this.weight += left
      }
    }
    return Float32Array.from(out)
  }
}
