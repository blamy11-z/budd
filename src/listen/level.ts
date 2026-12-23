/**
 * Evens out the volume before the speech detector. Students sit far from the microphone and every laptop records at
 * a different level. On the tune half, the detector noticed quiet voices up to a second late without this.
 * Only the detector hears the louder copy.
 */
export class Leveler {
  private readonly aim: number
  private readonly mostGain: number
  private loudest = 0

  /** `aim` is the loudness wanted for the loudest recent frame. */
  constructor(aim = 1.2, mostGain = 16) {
    this.aim = aim
    this.mostGain = mostGain
  }

  apply(frame: Float32Array): Float32Array {
    let sum = 0
    for (const v of frame) sum += v * v
    // The memory of a loud moment halves in about 45 s of 32 ms frames.
    this.loudest = Math.max(Math.sqrt(sum / frame.length), this.loudest * 0.9995)
    const gain = Math.min(this.mostGain, Math.max(1, this.aim / Math.max(this.loudest, 1e-6)))
    return frame.map((v) => Math.max(-1, Math.min(1, v * gain)))
  }
}
