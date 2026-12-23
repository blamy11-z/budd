export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Engravings of one bell, each at another moment of the swing. Only one is visible at a time.
 * With data-frames="9" the page holds only the bell at rest, name-4.webp, and the other eight are fetched after it.
 */
export class Bell {
  private readonly pictures: HTMLImageElement[]
  private readonly rest: number
  private turn = 0
  private readonly ready: Promise<boolean>

  constructor(box: Element) {
    const rest = box.querySelector('img')!, count = Number((box as HTMLElement).dataset.frames ?? 0)
    if (count) {
      const middle = count >> 1
      for (let i = 0; i < count; i++) {
        if (i === middle) continue
        const other = new Image()
        other.alt = ''
        other.src = rest.src.replace(`-${middle}.webp`, `-${i}.webp`)
        i < middle ? rest.before(other) : box.append(other)
      }
    }
    this.pictures = [...box.querySelectorAll('img')]
    // Shown for a few hundredths of a second each, so they have to be ready before the first swing.
    this.ready = Promise.all(this.pictures.map((p) => { p.loading = 'eager'; return p.decode() })).then(() => true, () => false)
    this.rest = this.pictures.length >> 1
  }

  private show(k: number): void {
    this.pictures.forEach((p, i) => p.classList.toggle('on', i === k))
  }

  still(): void {
    this.turn++
    this.show(this.rest)
  }

  async ring(seconds = 2.8): Promise<void> {
    const id = ++this.turn
    if (calm || !(await this.ready) || id !== this.turn) return this.show(this.rest)
    const began = performance.now()
    const step = (now: number) => {
      if (id !== this.turn) return
      const t = Math.max(0, now - began) / 1000
      if (t >= seconds) return this.show(this.rest)
      const swing = Math.sin(t * 9.5) * Math.exp(-t * 1.25) * 1.25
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
