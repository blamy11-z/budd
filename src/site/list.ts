import type { QuestionEvent } from '../engine/index.ts'

export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** The list after a lesson. `target` sits in the middle of the bars, so a bar past the dashed line got its time. */
export function fillList(body: HTMLTableSectionElement, questions: readonly QuestionEvent[], target: number, drop?: { gone: ReadonlySet<number>; toggle: (id: number) => void }): void {
  body.replaceChildren()
  for (const [i, q] of questions.entries()) {
    const row = body.insertRow(), waited = q.waited, gone = drop?.gone.has(q.id) ?? false
    row.className = gone ? 'gone' : waited !== null && waited >= target ? 'ok' : ''
    const cell = (name: string, text: string) => {
      const c = row.insertCell()
      c.className = name
      c.textContent = text
      return c
    }
    cell('at num', clock(q.askedAt))
    const words = cell('tx', ''), said = document.createElement('div')
    said.className = 'cell'
    said.append(Object.assign(document.createElement('span'), { textContent: q.text || 'Words were off' }))
    words.append(said)
    if (drop) {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.id = String(q.id)
      b.textContent = gone ? 'Put it back' : 'Not a question'
      b.addEventListener('click', () => drop.toggle(q.id))
      said.append(b)
    }
    const bar = document.createElement('i')
    bar.style.setProperty('--i', String(i))
    bar.style.setProperty('--w', String(Math.min(100, ((waited ?? 0) / (target * 2)) * 100)))
    cell('bar', '').append(bar)
    cell('w num', waited === null ? 'open' : `${waited.toFixed(1)} s`)
  }
}

export function middle(waits: readonly number[]): number | null {
  if (!waits.length) return null
  const s = [...waits].sort((a, b) => a - b), m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}
