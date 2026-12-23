import { calm } from './bell.ts'

/**
 * The room around the bell: thin engraved rings at the height of its mouth. They lie flat while it is quiet.
 * When the bell rings, the lines swell and the swelling travels outwards, the way sound does.
 */
export class Waves {
  private readonly canvas: HTMLCanvasElement
  private readonly bell: HTMLElement
  private readonly pen: CanvasRenderingContext2D
  private began = -1e9
  private running = false
  private w = 0
  private h = 0

  constructor(canvas: HTMLCanvasElement, bell: HTMLElement) {
    this.canvas = canvas
    this.bell = bell
    this.pen = canvas.getContext('2d')!
    new ResizeObserver(() => { this.fit(); this.draw(performance.now()) }).observe(canvas)
  }

  private fit(): void {
    const k = Math.min(2, devicePixelRatio)
    this.w = this.canvas.clientWidth
    this.h = this.canvas.clientHeight
    this.canvas.width = this.w * k
    this.canvas.height = this.h * k
    this.pen.setTransform(k, 0, 0, k, 0, 0)
  }

  /** Draws one moment and says whether anything still moves. */
  private draw(now: number): boolean {
    const { pen, w, h, bell } = this
    pen.clearRect(0, 0, w, h)
    const size = bell.offsetHeight, x = bell.offsetLeft, y = bell.offsetTop + size * 0.692
    const first = size * 0.4, last = Math.max(x, w - x) * 1.06, gap = Math.max(8, size / 74)
    const t = (now - this.began) / 1000, speed = size * 0.62, length = size * 0.27, loud = t < 5 ? (1 - t / 5) ** 1.6 : 0
    pen.strokeStyle = '#f4dfc4'
    for (let r = first; r < last; r += gap) {
      const far = (r - first) / (last - first), away = r - first, front = Math.min(1, Math.max(0, (speed * t - away) / (length * 0.6)))
      const swell = loud * front * Math.max(0, Math.sin(((speed * t - away) / length) * Math.PI * 2)) ** 1.4 * (1 - far * 0.55)
      pen.globalAlpha = (0.17 + 0.5 * swell) * (1 - far) ** 0.6
      pen.lineWidth = 0.9 + gap * 0.5 * swell
      pen.beginPath()
      pen.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2)
      pen.stroke()
    }
    return loud > 0
  }

  ring(): void {
    if (calm) return
    this.began = performance.now()
    if (this.running) return
    this.running = true
    const step = (now: number) => { if (this.draw(now)) requestAnimationFrame(step); else this.running = false }
    requestAnimationFrame(step)
  }
}
