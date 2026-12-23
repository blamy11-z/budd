import lesson from '../../results/lesson-reading-2.json'
import { classify, type LessonSummary, type QuestionRule, type RejectRule } from '../engine/index.ts'
import { Bell, calm, ding } from './bell.ts'
import { fillList } from './list.ts'

const $ = <T extends Element = HTMLElement>(s: string, from: ParentNode = document) => from.querySelector<T>(s)!

// ---- first screen
{
  const bell = new Bell($('.bell')), box = $('.t'), seconds = $('b', box), words = $('span', box)
  const asked = ['“Who would disagree?”', '“Why did she leave?”', '“What makes it fair?”']
  let turn = 0, next = 0
  const ask = (pressed: boolean) => {
    const id = ++turn, began = performance.now()
    bell.still()
    words.textContent = asked[next++ % asked.length]!
    box.classList.add('on')
    const end = () => {
      seconds.textContent = '3.0'
      words.textContent = 'Hands up, please.'
      box.classList.remove('on')
      if (pressed) ding()
      bell.ring()
    }
    if (calm) return end()
    const step = (now: number) => {
      if (id !== turn) return
      const t = Math.max(0, now - began) / 1000
      if (t >= 3) return end()
      seconds.textContent = t.toFixed(1)
      requestAnimationFrame(step)
    }
    step(began)
  }
  $('#ask').addEventListener('click', () => ask(true))
  $('.bell').addEventListener('click', () => { bell.ring(); ding() })
  setTimeout(() => { if (!turn) ask(false) }, calm ? 0 : 1300)
}

// ---- three chapters: the class screen shows the chapter that is in the middle of the window
{
  const pin = $('.pin'), title = $('h3', pin), seconds = $('.sec b', pin), words = $('.sec span', pin), bell = new Bell($('.swing', pin))
  title.innerHTML = 'So what makes it a poem?'.split(' ').map((w) => `<i>${w}</i>`).join(' ')
  const parts = [...title.children]
  let turn = 0, now = ''
  const show = (step: string) => {
    if (step === now) return
    now = step
    const id = ++turn, began = performance.now()
    pin.className = `pin ${step}`
    bell.still()
    parts.forEach((p) => p.classList.toggle('on', step !== 'ask' || calm))
    seconds.textContent = step === 'open' ? '3.0' : '0.0'
    words.textContent = step === 'ask' ? 'Listening' : step === 'hold' ? 'Think.' : 'Hands up, please.'
    if (step === 'open') return bell.ring()
    if (calm) { if (step === 'hold') seconds.textContent = '2.0'; return }
    const tick = (at: number) => {
      if (id !== turn) return
      const t = Math.max(0, at - began) / 1000
      if (step === 'ask') parts.forEach((p, i) => p.classList.toggle('on', t > 0.35 + i * 0.24))
      else seconds.textContent = Math.min(2.9, t).toFixed(1)
      if (t < 3.2) requestAnimationFrame(tick)
    }
    tick(began)
  }
  const chapters = [...document.querySelectorAll<HTMLElement>('.ch')]
  const find = () => {
    const line = innerHeight * (innerWidth < 761 ? 0.74 : 0.5)
    show((chapters.findLast((c) => c.getBoundingClientRect().top < line) ?? chapters[0]!).dataset.step!)
  }
  new IntersectionObserver(([e]) => {
    if (e!.isIntersecting) { find(); addEventListener('scroll', find, { passive: true }) } else removeEventListener('scroll', find)
  }).observe($('.holds'))
}

// ---- what it hears: the same rules that run in a lesson
{
  const input = $<HTMLInputElement>('#line'), box = $('.verdict')
  const why: Record<QuestionRule | RejectRule, string> = {
    wh: 'That asks the class to think.', 'wh-at-end': 'The question word came last, and it still counts.', inversion: 'That asks the class to think.', tag: 'It ends by asking.',
    more: 'You want one more answer.', blank: 'You left the last word for the class.', marked: 'It sounds like a question.',
    'check-in': 'A check, not a question to think about.', aside: 'You told them something and checked they were with you.', rhetorical: 'Nobody is meant to answer that.', greeting: 'Good morning to you too.',
    request: 'You want something done, not answered.', permission: 'Somebody wants to know if they may.', logistics: 'That is about running the room, not about the lesson.', fragment: 'It stopped before it asked anything.', statement: 'Nothing in it asks. Budd waits only for questions.', empty: 'Say something first.',
  }
  const judge = () => {
    const v = classify(input.value)
    box.className = `verdict${v.question ? ' yes' : ''}`
    $('b', box).textContent = v.question ? 'Budd holds.' : 'Budd lets it pass.'
    $('span', box).textContent = why[v.rule]
  }
  input.addEventListener('input', judge)
  document.querySelectorAll<HTMLButtonElement>('.chips button').forEach((c) => c.addEventListener('click', () => { input.value = c.textContent!; judge() }))
  judge()
}

// ---- the lesson after class
{
  const { questions, target } = lesson.summary as LessonSummary
  fillList($<HTMLTableSectionElement>('.list tbody'), questions, target)
  $('#reached').textContent = `${questions.filter((q) => (q.waited ?? 0) >= target).length} of ${questions.length}`
}

// ---- small lives: the clock ticks, the lamp comes on after three seconds, the bars grow. Without them everything is there too
if (!calm) {
  const hand = $('.hand i')
  let ticks = 0, timer = 0
  new IntersectionObserver(([e]) => {
    clearInterval(timer)
    if (e!.isIntersecting) timer = window.setInterval(() => hand.style.setProperty('--turn', `${++ticks * 6}deg`), 1000)
  }, { threshold: 0.3 }).observe($('.clock'))

  const light = $('.light')
  let wait = 0
  new IntersectionObserver(([e]) => {
    clearTimeout(wait)
    if (e!.isIntersecting) wait = window.setTimeout(() => light.classList.add('on'), 3000)
    else light.classList.remove('on')
  }, { threshold: 0.45 }).observe(light)

  const list = $('.list')
  list.classList.add('wait')
  const grow = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { list.classList.remove('wait'); grow.disconnect() } }, { rootMargin: '0px 0px -22% 0px' })
  grow.observe(list)
} else $('.light').classList.add('on')

// ---- the last bell rings when you get to it
{
  const box = $('.end .swing'), bell = new Bell(box)
  new IntersectionObserver(([e]) => { if (e!.isIntersecting) bell.ring() }, { threshold: 0.6 }).observe(box)
  box.addEventListener('click', () => { bell.ring(); ding() })
}
