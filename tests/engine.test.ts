import { describe, expect, it } from 'vitest'
import { clampTarget, engineFor, LessonEngine, readLesson, saveLesson, type Segment } from '../src/engine/index.ts'

const seg = (id: number, start: number, end: number, text: string, speaker: Segment['speaker'] = 'unknown'): Segment => ({ id, start, end, text, speaker })

/** Speech and its transcript arrive together. */
function say(e: LessonEngine, s: Segment) {
  e.speechStart(s.start)
  e.speechEnd(s.end)
  e.segment(s)
}

describe('live hold', () => {
  it('goes idle, speaking, holding, open, speaking', () => {
    const e = new LessonEngine()
    expect(e.state().phase).toBe('idle')
    e.speechStart(1)
    expect(e.state().phase).toBe('speaking')
    e.speechEnd(3)
    expect(e.state().phase).toBe('idle')
    e.tick(3.4)
    e.segment(seg(1, 1, 3, 'Why does ice float?'))
    expect(e.state()).toMatchObject({ phase: 'holding', target: 3, current: { id: 1, askedAt: 3, waited: null, endedBy: null } })
    expect(e.state().heldFor).toBeCloseTo(0.4)
    e.tick(5.99)
    expect(e.state().phase).toBe('holding')
    e.tick(6)
    expect(e.state()).toMatchObject({ phase: 'open', heldFor: 3 })
    e.speechStart(7.5)
    expect(e.state()).toMatchObject({ phase: 'speaking', heldFor: 0, current: null })
    expect(e.summary().questions[0]).toMatchObject({ waited: 4.5, endedBy: 'unknown' })
  })

  it('counts the wait from the end of speech, not from the late transcript', () => {
    const e = new LessonEngine()
    e.speechStart(0); e.speechEnd(2)
    e.speechStart(2.5); e.speechEnd(3)
    e.segment(seg(1, 0, 2, 'What is next?'))
    expect(e.state().phase).toBe('idle')
    e.segment(seg(2, 2.5, 3, 'Seven.', 'other'))
    expect(e.summary().questions).toEqual([{ id: 1, text: 'What is next?', askedAt: 2, waited: 0.5, endedBy: 'other' }])
  })

  it('does not hold after a statement', () => {
    const e = new LessonEngine()
    say(e, seg(1, 0, 2, 'Open your books.'))
    e.tick(9)
    expect(e.state().phase).toBe('idle')
  })

  it('goes back to the same hold when a sound had no words in it', () => {
    const e = new LessonEngine()
    say(e, seg(1, 0, 2, 'Who is the narrator?'))
    e.speechStart(3)
    expect(e.state().phase).toBe('speaking')
    e.speechEnd(3.3)
    e.discard(3)
    e.tick(4)
    expect(e.state()).toMatchObject({ phase: 'holding', heldFor: 2 })
  })

  it('never lets time run backwards', () => {
    const e = new LessonEngine()
    e.tick(5); e.tick(2)
    expect(e.state().now).toBe(5)
  })
})

describe('one question with a breath in it', () => {
  it('moves the end of the question to the end of the sentence', () => {
    const e = new LessonEngine()
    say(e, seg(1, 0, 2, 'What happens to the ice?'))
    say(e, seg(2, 2.3, 3.2, 'If we add salt?'))
    say(e, seg(3, 5.2, 6, 'It melts.'))
    expect(e.summary().questions).toEqual([{ id: 1, text: 'What happens to the ice if we add salt?', askedAt: 3.2, waited: 2, endedBy: 'unknown' }])
  })
  it('replays to the same summary', () => {
    const e = new LessonEngine()
    say(e, seg(1, 0, 2, 'What happens to the ice?'))
    say(e, seg(2, 2.3, 3.2, 'If we add salt?'))
    say(e, seg(3, 5.2, 6, 'It melts.'))
    const lesson = saveLesson(e, { title: 'Ice', synthetic: true })
    expect(lesson.segments).toHaveLength(2)
    const again = engineFor(lesson)
    for (const s of lesson.segments) say(again, s)
    expect(again.summary()).toEqual(lesson.summary)
  })
  it('leaves a quick answer alone', () => {
    const e = new LessonEngine()
    say(e, seg(1, 0, 2, 'What happens to the ice?'))
    say(e, seg(2, 2.3, 3.2, 'If you add salt it melts.'))
    expect(e.summary().questions[0]!.waited).toBeCloseTo(0.3)
  })
})

describe('summary', () => {
  it('reports median and share against the target and leaves an open question out', () => {
    const e = new LessonEngine({ target: 3 })
    const waits = [1, 3, 5, 2]
    let t = 0
    waits.forEach((w, i) => { say(e, seg(i, t, t + 1, 'Why is that?')); t += 1 + w })
    say(e, seg(99, t, t + 1, 'And who agrees with that idea?'))
    const s = e.summary(60)
    expect(s.questions).toHaveLength(5)
    expect(s.questions.at(-1)!.waited).toBeNull()
    expect(s).toMatchObject({ durationSec: 60, medianWait: 2.5, heldShare: 0.5, target: 3 })
  })
  it('has no median without questions', () => expect(new LessonEngine().summary(10)).toMatchObject({ medianWait: null, heldShare: 0, questions: [] }))
  it('keeps the target between 2 and 8', () => {
    expect([0, 2, 5, 60, Number.NaN].map(clampTarget)).toEqual([2, 2, 5, 8, 3])
  })
})

describe('text switched off', () => {
  it('still finds the question and stores no words', () => {
    const e = new LessonEngine({ keepText: false })
    say(e, seg(1, 0, 2, 'Why did the colony fail?'))
    say(e, seg(2, 4, 5, 'They ran out of food.'))
    const lesson = saveLesson(e, { title: 'History', synthetic: true, durationSec: 6 })
    expect(JSON.stringify(lesson)).not.toMatch(/colony|food/)
    expect(lesson.summary.questions).toEqual([{ id: 1, text: '', askedAt: 2, waited: 2, endedBy: 'unknown' }])
    const again = engineFor(lesson)
    for (const s of lesson.segments) say(again, s)
    expect(again.summary(6)).toEqual(lesson.summary)
  })
})

describe('reading a lesson file', () => {
  it('names the problem', () => {
    expect(() => readLesson(null)).toThrow('not a saved lesson')
    expect(() => readLesson({ format: 'budd-lesson', version: 2 })).toThrow('newer version')
    expect(() => readLesson({ format: 'budd-lesson', version: 1, synthetic: true, summary: { durationSec: 1, target: 3, questions: [] }, segments: [{ id: 1 }] })).toThrow('damaged')
    expect(() => readLesson({ format: 'budd-lesson', version: 1, synthetic: true, summary: { durationSec: 1, target: 3, questions: [null] }, segments: [] })).toThrow('damaged list of questions')
  })
})

describe('words that are not a question', () => {
  it('are forgotten when only questions are kept, also in the saved lesson', () => {
    const e = new LessonEngine({ keepText: 'questions' })
    say(e, seg(1, 0, 1, 'Hannah, would you move over a little?'))
    say(e, seg(2, 2, 3, 'Why did the poet repeat it?'))
    say(e, seg(3, 6, 7, 'It sounds like a real echo.'))
    const lesson = saveLesson(e, { title: 'x', synthetic: true })
    expect(lesson.segments.map((s) => s.text)).toEqual(['', 'Why did the poet repeat it?', ''])
    expect(JSON.stringify(lesson)).not.toMatch(/Hannah|echo/)
  })

  it('can still be marked as a question while they are the last thing said', () => {
    const e = new LessonEngine({ keepText: 'questions' })
    say(e, seg(1, 0, 1, 'Tell me about the pond.'))
    expect(e.mark()).toBe(true)
    expect(e.summary().questions[0]!.text).toBe('Tell me about the pond.')
  })
})

describe('the teacher overrules the recogniser', () => {
  it('marks the speech that has just ended, and the wait still starts at its true end', () => {
    const e = new LessonEngine()
    say(e, seg(1, 1, 3, 'Ice floats on the pond.'))
    e.tick(4)
    expect(e.state().phase).toBe('idle')
    expect(e.mark()).toBe(true)
    expect(e.state()).toMatchObject({ phase: 'holding', heldFor: 1, current: { id: 1, askedAt: 3 } })
    expect(e.mark()).toBe(false)
    e.speechStart(7)
    expect(e.summary().questions).toEqual([{ id: 1, text: 'Ice floats on the pond.', askedAt: 3, waited: 4, endedBy: 'unknown' }])
  })

  it('marks speech that is still running, or whose words are not ready', () => {
    const e = new LessonEngine()
    e.speechStart(1)
    expect(e.mark()).toBe(true)
    expect(e.mark()).toBe(false)
    e.speechEnd(3)
    e.segment(seg(1, 1, 3, 'Ice floats.'))
    expect(e.state().phase).toBe('holding')
    say(e, seg(2, 5, 6, 'It is lighter.'))
    expect(e.summary().questions.map((q) => q.id)).toEqual([1])
  })

  it('does not count a marked question twice', () => {
    const e = new LessonEngine()
    e.speechStart(1)
    e.mark()
    e.speechEnd(3)
    e.segment(seg(1, 1, 3, 'Why does ice float?'))
    expect(e.summary().questions).toHaveLength(1)
  })

  it('has nothing to mark before anyone speaks', () => {
    expect(new LessonEngine().mark()).toBe(false)
  })

  it('dismisses the open hold only', () => {
    const e = new LessonEngine()
    expect(e.dismiss()).toBe(false)
    say(e, seg(1, 1, 3, 'Why does ice float?'))
    say(e, seg(2, 5, 6, 'Is that gum in your mouth?'))
    say(e, seg(3, 8, 9, 'What floats best?'))
    expect(e.dismiss()).toBe(true)
    expect(e.state().phase).toBe('idle')
    expect(e.dismiss()).toBe(false)
    expect(e.summary().questions.map((q) => q.id)).toEqual([1])
    expect(e.mark()).toBe(true)
    expect(e.state().phase).toBe('holding')
  })
})

describe('a question with a breath in the middle', () => {
  it('is one question, held from the end of its second half', () => {
    const e = new LessonEngine({ keepText: false })
    say(e, seg(1, 1, 2, 'Anyone want to.'))
    say(e, seg(2, 2.8, 4, 'Say anything about this.'))
    e.tick(5)
    expect(e.state()).toMatchObject({ phase: 'holding', heldFor: 1, current: { id: 2, text: '' } })
  })

  it('does not glue an answer to a question that was finished, or speech after a real pause', () => {
    const e = new LessonEngine()
    say(e, seg(1, 1, 2, 'Who likes D?'))
    say(e, seg(2, 2.5, 3, 'Me.'))
    say(e, seg(3, 10, 11, 'Who thinks the block will have,'))
    say(e, seg(4, 14, 15, 'A lower note.'))
    say(e, seg(5, 20, 21, 'So, Megan,'))
    say(e, seg(6, 21.4, 22, 'Could you hand me that ruler?'))
    expect(e.summary().questions.map((q) => q.id)).toEqual([1, 3])
  })

  it('moves a hold that started too early, and looks past a cough', () => {
    const e = new LessonEngine()
    say(e, seg(1, 1, 3, 'Who thinks the block will have,'))
    say(e, seg(2, 3.4, 3.8, ''))
    say(e, seg(3, 3.9, 5, 'A lower note.'))
    expect(e.summary().questions).toMatchObject([{ id: 3, askedAt: 5, text: 'Who thinks the block will have a lower note.' }])
  })
})
