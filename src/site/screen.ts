import { Bell, calm } from './bell.ts'

export type Corners = [number, number][]

/** Lays live HTML on a flat face of a drawn picture. Corners go left top, right top, right bottom, left bottom, as shares of the picture. */
function layOn(el: HTMLElement, corners: Corners): void {
  const box = el.parentElement!
  const fit = () => {
    const W = box.clientWidth, H = box.clientHeight, w = el.offsetWidth, h = el.offsetHeight
    const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners.map(([x, y]) => [x * W, y * H]) as [[number, number], [number, number], [number, number], [number, number]]
    const ux = bx - cx, vx = dx - cx, sx = ax - bx + cx - dx, uy = by - cy, vy = dy - cy, sy = ay - by + cy - dy
    const det = ux * vy - vx * uy, g = (sx * vy - vx * sy) / det, k = (ux * sy - sx * uy) / det
    el.style.transform = `matrix3d(${[(bx - ax + g * bx) / w, (by - ay + g * by) / w, 0, g / w, (dx - ax + k * dx) / h, (dy - ay + k * dy) / h, 0, k / h, 0, 0, 1, 0, ax, ay, 0, 1]})`
  }
  fit()
  new ResizeObserver(fit).observe(box)
}

/** The class screen inside a drawing: a question, the seconds and the bell. */
export class ClassScreen {
  private readonly el: HTMLElement
  private readonly bell: Bell
  private turn = 0

  constructor(el: HTMLElement, corners: Corners) {
    this.el = el
    el.innerHTML = '<h3></h3><p class="num"><b></b><span></span></p><div class="swing"><div class="body"><img src="/img/bell.webp" width="1200" height="1133" alt=""></div></div>'
    this.bell = new Bell(el.querySelector('.swing')!)
    layOn(el, corners)
    this.listen()
  }

  private set(question: string, seconds: string, words: string): void {
    this.el.querySelector('h3')!.textContent = question
    this.el.classList.toggle('long', question.length > 56)
    this.el.querySelector('b')!.textContent = seconds
    this.el.querySelector('span')!.textContent = words
  }

  listen(): void {
    this.turn++
    this.bell.still()
    this.set('', '', 'Listening')
  }

  /** Holds a question for `wait` seconds. `each` hears every frame, `done` the end. */
  hold(question: string, wait = 3, each?: (t: number) => void, done?: () => void): void {
    const id = ++this.turn, began = performance.now()
    this.bell.still()
    const end = () => {
      this.set(question, wait.toFixed(1), wait < 3 ? 'Too soon.' : 'Hands up, please.')
      if (wait >= 3) this.bell.ring()
      each?.(wait)
      done?.()
    }
    if (calm) return end()
    const step = (now: number) => {
      if (id !== this.turn) return
      const t = Math.max(0, now - began) / 1000
      if (t >= wait) return end()
      this.set(question, t.toFixed(1), 'Think.')
      each?.(t)
      requestAnimationFrame(step)
    }
    step(began)
  }
}
