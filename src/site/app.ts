import area from '../../results/lesson-math-2.json'
import poetry from '../../results/lesson-reading-2.json'
import webs from '../../results/lesson-science-2.json'
import { DEFAULT_TARGET, MAX_TARGET, MIN_TARGET, readLesson, type Lesson, type LiveState } from '../engine/index.ts'
import { replayLesson } from '../listen/replay.ts'
import type { Listening, ListenOptions } from '../listen/session.ts'
import type { BrowserModels } from '../listen/browser-models.ts'
import { Bell, ding } from './bell.ts'
import { clock, fillList, middle } from './list.ts'

const $ = <T extends Element = HTMLElement>(s: string, from: ParentNode = document) => from.querySelector<T>(s)!
const SAMPLES: Record<string, Lesson> = { 'reading-2': readLesson(poetry), 'math-2': readLesson(area), 'science-2': readLesson(webs) }

type Source = { kind: 'sample'; id: string } | { kind: 'mic' } | { kind: 'file'; file: File }
type View = 'start' | 'load' | 'live' | 'report' | 'fail'

const settings = { target: DEFAULT_TARGET, words: true, sound: false }
let models: BrowserModels | null = null
let listening: Listening | null = null
let source: Source = { kind: 'mic' }
/** Everything that finishes late checks this number, so a cancelled start cannot come back. */
let run = 0

function view(name: View): void {
  document.body.dataset.view = name
  document.title = name === 'live' ? 'Listening · Budd' : name === 'report' ? 'The list · Budd' : 'Class screen · Budd'
  if (name !== 'live') { void awake?.release().catch(() => {}); awake = null; if (document.fullscreenElement) void document.exitFullscreen() }
  if (name === 'start') $('.mode').textContent = ''
  scrollTo(0, 0)
}

// ---- the class screen
const live = $('.live'), ques = $('.ques'), seconds = $('.sec b'), under = $('.sec span'), line = $('.live .track i'), heard = $('.heard'), bell = new Bell($('#bell'))
const was = $<HTMLButtonElement>('#was'), not = $<HTMLButtonElement>('#not')
let shown: number | null = null
let rung = new Set<number>()
let clears = 0

function phase(name: 'idle' | 'holding' | 'open' | 'held' | 'short'): void {
  if (live.dataset.phase === name) return
  live.dataset.phase = name
  if (name === 'idle') { ques.textContent = 'Listening for the next question.'; ques.classList.remove('long'); bell.still() }
}

function render(state: LiveState): void {
  const q = state.current
  not.disabled = !q
  if (q) {
    clearTimeout(clears)
    if (q.id !== shown) {
      shown = q.id
      const words = settings.words && q.text ? q.text.replace(/^"+|"+$/g, '') : 'Think about it.'
      ques.classList.toggle('long', words.length > 38)
      ques.textContent = words
    }
    seconds.textContent = state.heldFor.toFixed(1)
    line.style.transform = `scaleX(${Math.min(1, state.heldFor / state.target)})`
    if (state.phase === 'open') {
      under.textContent = 'Hands up, please.'
      if (!rung.has(q.id)) { rung.add(q.id); bell.ring(); if (settings.sound) ding(1.6) }
      phase('open')
    } else {
      under.textContent = 'Think.'
      phase('holding')
    }
    return
  }
  if (shown === null) return
  const ended = listening?.engine.summary().questions.find((e) => e.id === shown)
  shown = null
  if (!ended || ended.waited === null) return phase('idle')
  const good = ended.waited >= state.target
  seconds.textContent = ended.waited.toFixed(1)
  under.textContent = good ? 'Answered in good time.' : 'Answered early.'
  phase(good ? 'held' : 'short')
  clears = window.setTimeout(() => phase('idle'), 1900)
}

/** What a sample says at this moment. There is no sound in it, so the words are the only way to follow. */
function caption(lesson: Lesson, now: number): void {
  const s = lesson.segments.findLast((x) => x.start <= now)
  const on = !!s?.text && now <= s.end + 0.5 && settings.words
  heard.classList.toggle('on', on)
  if (on) heard.textContent = `“${s.text.replace(/^"+|"+$/g, '')}”`
}

let awake: WakeLockSentinel | null = null
async function enter(mode: string): Promise<void> {
  $('.mode').textContent = mode
  shown = null
  rung = new Set()
  clearTimeout(clears)
  live.dataset.phase = ''
  phase('idle')
  heard.classList.remove('on')
  not.disabled = true
  view('live')
  awake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
}

// ---- sources
const speed = $<HTMLButtonElement>('#speed')
let pace = 1

function playSample(id: string, from = 0): void {
  const lesson = SAMPLES[id]
  if (!lesson) return
  const mine = ++run
  source = { kind: 'sample', id }
  speed.hidden = false
  speed.textContent = pace === 1 ? 'Twice as fast' : 'Normal speed'
  if (document.body.dataset.view !== 'live' || !from) void enter(`Sample: ${lesson.title}`)
  const before = listening
  listening = null
  void before?.stop()
  const player: Listening = replayLesson(lesson, {
    target: settings.target, speed: pace, from,
    onState: (s) => { if (mine === run) { render(s); caption(lesson, s.now) } },
  })
  listening = player
  void player.finished.then((l) => { if (mine === run) report(l) })
}

async function ready(mine: number): Promise<BrowserModels | null> {
  if (models) return models
  view('load')
  const text = $('#loaded'), bar = $('.load .track i')
  text.textContent = 'Starting the speech model.'
  bar.style.transform = 'scaleX(0)'
  const { loadModels } = await import('../listen/browser-models.ts')
  const loaded = await loadModels({
    onProgress: (now, total) => {
      if (mine !== run || total < 2e6) return
      const mb = (n: number) => Math.round(n / 1048576)
      text.textContent = now < total ? `${mb(now)} of ${mb(total)} MB. Once, then this browser keeps it.` : 'Warming up. A few seconds more.'
      bar.style.transform = `scaleX(${now / total})`
    },
  })
  if (mine !== run) { loaded.dispose(); return null }
  return (models = loaded)
}

async function listen(next: Exclude<Source, { kind: 'sample' }>): Promise<void> {
  const mine = ++run
  source = next
  speed.hidden = true
  try {
    if (next.kind === 'mic') {
      // Ask before the download, so a refusal costs nobody 40 MB.
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError')
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true })
      probe.getTracks().forEach((t) => t.stop())
      if (mine !== run) return
    }
    const ears = await ready(mine)
    if (!ears || mine !== run) return
    const options: ListenOptions = { target: settings.target, keepText: settings.words, onState: (s) => { if (mine === run) render(s) }, onError: (e) => { if (mine === run) broke(e) } }
    let session: Listening
    if (next.kind === 'mic') session = await (await import('../listen/microphone.ts')).listenMicrophone(ears, { ...options, title: 'Your lesson' })
    else session = await (await import('../listen/file.ts')).listenFile(ears, next.file, { ...options, speed: 'live', audible: true })
    if (mine !== run) { void session.stop(); return }
    listening = session
    void enter(next.kind === 'mic' ? 'Listening' : next.file.name)
    session.finished.then((l) => { if (mine === run) report(l) }, () => {})
  } catch (error) {
    if (mine === run) broke(error)
  }
}

// ---- after the lesson
let last: Lesson | null = null
let gone = new Set<number>()

function report(lesson: Lesson): void {
  run++
  listening = null
  if (lesson !== last) { last = lesson; gone = new Set() }
  const { target } = lesson.summary
  const all = lesson.summary.questions.map((q) => (settings.words ? q : { ...q, text: '' }))
  const kept = all.filter((q) => !gone.has(q.id)), waits = kept.flatMap((q) => (q.waited === null ? [] : [q.waited]))
  const mid = middle(waits), reached = waits.filter((w) => w >= target).length
  const whole = Number.isInteger(target) ? String(target) : target.toFixed(1)
  $('#which').textContent = `${lesson.title}, ${clock(lesson.summary.durationSec)} minutes${lesson.synthetic ? '. Scripted, with computer voices.' : '.'}`
  $('#told').textContent = mid === null ? 'No questions this time.' : `${lesson.synthetic ? 'This class got' : 'You waited'} ${mid.toFixed(1)} seconds.`
  $('#counts').textContent = mid === null
    ? 'Budd heard nobody ask anything. If that is wrong, the microphone may be too far from you.'
    : `That is the middle one of ${waits.length} ${waits.length === 1 ? 'wait' : 'waits'}: half were longer, half were shorter. ${reached} of ${waits.length} reached ${whole} seconds.`
  $('#mark').textContent = `${whole} s`
  const body = $<HTMLTableSectionElement>('.list tbody')
  fillList(body, all, target, { gone, toggle: (id) => { if (!gone.delete(id)) gone.add(id); report(lesson) } })
  if (!all.length) { const c = body.insertRow(); c.className = 'empty'; const cell = c.insertCell(); cell.colSpan = 4; cell.textContent = 'The list is empty.' }
  $('.list').hidden = !all.length
  $<HTMLButtonElement>('#copy').hidden = $<HTMLButtonElement>('#save').hidden = !all.length
  if (document.body.dataset.view !== 'report') view('report')
}

/** The lesson without the rows the teacher crossed out. */
function corrected(lesson: Lesson): Lesson {
  const questions = lesson.summary.questions.filter((q) => !gone.has(q.id)), waits = questions.flatMap((q) => (q.waited === null ? [] : [q.waited]))
  return { ...lesson, summary: { ...lesson.summary, questions, medianWait: middle(waits), heldShare: waits.length ? waits.filter((w) => w >= lesson.summary.target).length / waits.length : 0 } }
}

// ---- what can go wrong
function broke(error: unknown): void {
  run++
  void listening?.stop()
  listening = null
  const name = error instanceof DOMException ? error.name : '', message = error instanceof Error ? error.message : String(error)
  const [title, help] =
    name === 'NotAllowedError' || name === 'SecurityError' ? ['The browser said no to the microphone.', 'Click the small icon at the left end of the address bar, allow the microphone for this page, then try again.']
    : name === 'NotFoundError' || name === 'OverconstrainedError' ? ['No microphone was found.', 'Plug one in or turn it on in the system settings, then try again.']
    : name === 'NotReadableError' || name === 'AbortError' ? ['Another program is holding the microphone.', 'Close the video call or the recorder that uses it, then try again.']
    : name === 'NotSupportedError' || /microphone here/.test(message) ? ['This browser cannot listen here.', 'Open the page over https in a current Chrome, Edge, Firefox or Safari.']
    : /models could not be loaded|speech worker/.test(message) ? ['The speech model did not arrive.', navigator.onLine ? 'The download was cut off or blocked by the network. School filters sometimes block huggingface.co.' : 'You seem to be offline. The model is needed once, after that Budd works without a connection.']
    : /read as audio/.test(message) ? ['That file has no sound Budd can read.', 'Try an MP3, WAV, M4A or a video with sound.']
    : /lesson/i.test(message) ? ['That is not a lesson saved by Budd.', message]
    : ['Listening stopped.', message || 'Something went wrong. Try again.']
  $('#broke').textContent = title!
  $('#help').textContent = help!
  view('fail')
}

// ---- controls
const mark = () => { if (listening?.engine.mark()) { was.textContent = 'Noted'; setTimeout(() => { was.innerHTML = '<kbd>Q</kbd> That was a question' }, 1100) } }
const dismiss = () => { if (listening?.engine.dismiss()) { shown = null; phase('idle'); not.disabled = true } }
const full = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}))
const end = $<HTMLButtonElement>('#end')

$('#mic').addEventListener('click', () => void listen({ kind: 'mic' }))
for (const [id, lesson] of Object.entries(SAMPLES)) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = lesson.title
  b.addEventListener('click', () => { pace = 1; playSample(id) })
  $('#samples').append(b)
}
$<HTMLInputElement>('#file').addEventListener('change', async (e) => {
  const input = e.currentTarget as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!/\.json$/i.test(file.name)) return void listen({ kind: 'file', file })
  try { report(readLesson(await file.text().then((t) => { try { return JSON.parse(t) } catch { throw new Error('This file is not a saved lesson.') } }))) } catch (error) { broke(error) }
})
$('#cancel').addEventListener('click', () => { run++; view('start') })
end.addEventListener('click', async () => {
  if (!listening) return
  const mine = run, now = listening
  end.disabled = true
  try { const lesson = await now.stop(); if (mine === run) report(lesson) } catch (error) { if (mine === run) broke(error) } finally { end.disabled = false }
})
speed.addEventListener('click', () => { if (source.kind === 'sample' && listening) { pace = pace === 1 ? 2 : 1; playSample(source.id, listening.engine.state().now) } })
$('#full').addEventListener('click', full)
was.addEventListener('click', mark)
not.addEventListener('click', dismiss)
$('#again').addEventListener('click', () => view('start'))
$('#instead').addEventListener('click', () => { pace = 1; playSample('reading-2') })
$('#retry').addEventListener('click', () => { if (source.kind === 'mic') void listen(source); else view('start') })
$('#copy').addEventListener('click', async (e) => {
  if (!last) return
  const b = e.currentTarget as HTMLButtonElement, l = corrected(last)
  const text = [`${$('#told').textContent} ${$('#counts').textContent}`, '', ...l.summary.questions.map((q) => `${clock(q.askedAt)}\t${q.waited === null ? 'open' : `${q.waited.toFixed(1)} s`}\t${settings.words ? q.text : ''}`)].join('\n')
  b.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied', () => 'The browser said no')
  setTimeout(() => { b.textContent = 'Copy as text' }, 1500)
})
$('#save').addEventListener('click', () => {
  if (!last) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(corrected(last), null, 1)], { type: 'application/json' }))
  a.download = `budd-${last.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})

const target = $('#target')
const setTarget = (v: number) => {
  settings.target = Math.min(MAX_TARGET, Math.max(MIN_TARGET, v))
  target.textContent = `${settings.target.toFixed(1)} s`
  $<HTMLButtonElement>('#less').disabled = settings.target <= MIN_TARGET
  $<HTMLButtonElement>('#more').disabled = settings.target >= MAX_TARGET
}
$('#less').addEventListener('click', () => setTarget(settings.target - 0.5))
$('#more').addEventListener('click', () => setTarget(settings.target + 0.5))
$<HTMLInputElement>('#words').addEventListener('change', (e) => { settings.words = (e.currentTarget as HTMLInputElement).checked })
$<HTMLInputElement>('#sound').addEventListener('change', (e) => { settings.sound = (e.currentTarget as HTMLInputElement).checked; if (settings.sound) ding(1.6) })
// A reload keeps the switches as the visitor left them in some browsers.
settings.words = $<HTMLInputElement>('#words').checked
settings.sound = $<HTMLInputElement>('#sound').checked

window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (document.body.dataset.view !== 'live' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const key = e.key.toLowerCase()
  if (key === 'q') mark()
  else if (key === 'x') dismiss()
  else if (key === 'f') full()
})
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.view === 'live' && !awake) void navigator.wakeLock?.request('screen').then((w) => { awake = w }, () => {}) })

const wanted = new URLSearchParams(location.search)
if (SAMPLES[wanted.get('lesson') ?? '']) playSample(wanted.get('lesson')!, Math.max(0, Number(wanted.get('at')) || 0))
else view('start')
