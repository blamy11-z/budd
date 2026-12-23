export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Degrees at `t` seconds after a push: a pendulum that loses its swing and stands exactly still at `end`. */
export function swingAt(t: number, end: number, from = 0): number {
  if (t >= end) return 0
  const push = Math.min(1, t / 0.22), start = push * push * (3 - 2 * push), rest = 1 - (t / end) ** 3
  return (11 * start * Math.sin(t * 7.4) * Math.exp(-t * 0.8) + from * Math.exp(-t * 7)) * rest
}

/**
 * One engraving that hangs from the top of its handle. The browser plays the whole swing on its own, so it stays
 * smooth while the page is busy. A bell with a clapper lets the clapper lag behind.
 */
export class Bell {
  private readonly body: HTMLElement
  private readonly clapper: HTMLElement | null
  private playing: Animation[] = []

  constructor(box: Element) {
    this.body = box.querySelector<HTMLElement>('.body')!
    this.clapper = box.querySelector<HTMLElement>('.clapper')
  }

  private angle(what: HTMLElement): number {
    const m = new DOMMatrixReadOnly(getComputedStyle(what).transform)
    return (Math.atan2(m.b, m.a) * 180) / Math.PI
  }

  private play(what: HTMLElement, at: (t: number) => number, seconds: number): void {
    const steps = Math.round(seconds * 40)
    const frames = Array.from({ length: steps + 1 }, (_, i) => ({ transform: `rotate(${at((i / steps) * seconds).toFixed(3)}deg)` }))
    this.playing.push(what.animate(frames, { duration: seconds * 1000, easing: 'linear' }))
  }

  /** Stops whatever moves and says at which angles the bell and its clapper were. */
  private stop(): [number, number] {
    const now: [number, number] = this.playing.length ? [this.angle(this.body), this.clapper ? this.angle(this.clapper) : 0] : [0, 0]
    this.playing.forEach((a) => a.cancel())
    this.playing = []
    return now
  }

  /** Lets a running swing die out instead of cutting it off. */
  still(): void {
    const [now] = this.stop()
    if (!calm && Math.abs(now) > 0.05) this.play(this.body, (t) => now * (1 - t / 0.5) ** 2, 0.5)
  }

  ring(seconds = 4): void {
    const [now, inside] = this.stop()
    if (calm) return
    this.play(this.body, (t) => swingAt(t, seconds, now), seconds)
    if (this.clapper) this.play(this.clapper, (t) => inside * Math.exp(-t * 7) * (1 - t / seconds) - 1.5 * swingAt(Math.max(0, t - 0.16), seconds - 0.16), seconds)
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
