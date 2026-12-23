export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Five engravings of one bell (or three of the bell from below). Only one is visible at a time. */
export class Bell {
  private readonly pictures: HTMLImageElement[]
  private readonly rest: number
  private turn = 0

  constructor(box: Element) {
    this.pictures = [...box.querySelectorAll('img')]
    this.rest = this.pictures.length >> 1
  }

  private show(k: number): void {
    this.pictures.forEach((p, i) => p.classList.toggle('on', i === k))
  }

  still(): void {
    this.turn++
    this.show(this.rest)
  }

  ring(seconds = 2.6): void {
    const id = ++this.turn
    if (calm) return this.show(this.rest)
    const began = performance.now()
    const step = (now: number) => {
      if (id !== this.turn) return
      const t = Math.max(0, now - began) / 1000
      if (t >= seconds) return this.show(this.rest)
      const swing = Math.sin(t * 13.5) * Math.exp(-t * 1.5) * 1.2
      this.show(Math.max(0, Math.min(this.pictures.length - 1, Math.round(this.rest * (1 + swing)))))
      requestAnimationFrame(step)
    }
    step(began)
  }
}

let audio: AudioContext | undefined
/** A small brass bell: four partials, quiet. Call it only after a press, browsers keep pages silent before that. */
export function ding(volume = 1): void {
  try {
    audio ??= new AudioContext()
    void audio.resume()
    const t = audio.currentTime
    for (const [hz, gain, length] of [[1180, 0.09, 1.5], [2360, 0.05, 0.9], [3190, 0.03, 0.6], [4720, 0.014, 0.35]] as const) {
      const o = audio.createOscillator(), a = audio.createGain()
      o.frequency.value = hz
      a.gain.setValueAtTime(gain * volume, t)
      a.gain.exponentialRampToValueAtTime(1e-4, t + length)
      o.connect(a).connect(audio.destination)
      o.start(t)
      o.stop(t + length)
    }
  } catch { /* no sound on this device, the bell still swings */ }
}
