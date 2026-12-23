import { describe, expect, it } from 'vitest'
import { classify, isQuestion } from '../src/engine/index.ts'

const asks: Record<string, string[]> = {
  wh: [
    'What is the capital of Vermont?', 'what is the capital of vermont', 'So why did the colony fail?', 'How many sides does a hexagon have',
    'Which planet is closest to the sun?', "What's the square root of eighty one?", 'Who wrote the Declaration of Independence?',
    'Emma, where did you get that number?', "If the bus leaves at noon, when does it arrive?", 'Good. Now what comes next?', 'How do you know that',
  ],
  inversion: ['Is a tomato a fruit?', 'Does the story end well', 'Did the plan work?', 'If I cut it in half, is it still a triangle?', 'Could it be smaller than zero?', "Isn't it?", "Didn't they?", 'Anyone have another idea'],
  tag: ["It's an even number, isn't it?", "They lost the vote, didn't they", "That can't be right, can it?"],
  'wh-at-end': ['And seven times six is what?', 'The boiling point is how many degrees?', 'Forty two what?'],
  more: ['Anyone else?', 'Any other ideas?', 'Anything else?'],
  marked: ['So the answer is twelve?', 'You agree with Sophia?'],
  blank: ['And the denominator is', 'And the capital of Ohio is.', 'So the opposite of cold is?'],
}

const passes: Record<string, string[]> = {
  'check-in': ['Okay?', 'Right?', 'Got it?', 'Any questions?', 'Does that make sense?', 'Does everybody understand?', 'So, everyone ready?', 'Are we good?'],
  aside: ['The angle stays the same, okay?', 'You carry the one, right?'],
  rhetorical: ['Guess what?', 'How cool is that?', "Isn't that amazing?", 'Who would have thought?'],
  greeting: ['How are you today?', 'How was your weekend?'],
  request: ['Can you sit down please?', 'Could somebody open the window?', 'Would you please stop talking?', 'Can we keep it down?', 'Mason, can you pass these out?'],
  permission: ['Can I go to the bathroom?', 'Do we have to show our work?', 'Is this going to be on the quiz?'],
  logistics: ['Who wants to go first?', 'Did everyone bring a pencil?', 'Are you two finished?', 'Why are you talking?', 'Does everyone have a partner?'],
  fragment: ['Twelve?', 'The heron?', 'Is that?', 'Which was', 'So what is the'],
  statement: [
    'What we did here is called rounding.', 'When water freezes it expands', 'What a great answer.', 'How you solve it is up to you.', 'Which is why we carry the one.',
    'Do your homework tonight.', 'Have a seat.', 'Where the river bends, they built a mill.', 'Twelve.', 'Why it failed is still a mystery.', 'I wonder what comes next.',
    'Why it sank is something they still argue about?', 'Is a tall person to.', 'What I want you to remember is', 'It is', 'Hannah is.', 'None of them are', 'And that is', "What you'll find is that it gets smaller", 'That has another use, which is that it floats', 'Anyone want to',
    'There is a group in there, which was',
  ],
  empty: ['', '...', '  '],
}

describe('questions a teacher waits on', () => {
  for (const [rule, lines] of Object.entries(asks))
    it.each(lines)(`${rule}: %s`, (line) => expect(classify(line)).toEqual({ question: true, rule }))
})

describe('lines that must not start a hold', () => {
  for (const [rule, lines] of Object.entries(passes))
    it.each(lines)(`${rule}: %s`, (line) => expect(classify(line)).toEqual({ question: false, rule }))
})

describe('where the question sits', () => {
  it('judges the last sentence', () => {
    expect(isQuestion('What is a noun? A noun is a person, place or thing.')).toBe(false)
    expect(isQuestion('Look at the map. Which river is that?')).toBe(true)
  })
  it('keeps the question when the teacher then calls on someone', () => {
    expect(isQuestion('What is seven times eight? Marcus?')).toBe(true)
    expect(isQuestion('Where does it come from? Anyone?')).toBe(true)
    expect(isQuestion('Look here. Marcus?')).toBe(false)
  })
  it('lets thinking verbs through a polite request', () => {
    expect(isQuestion('Can you explain why it floats?')).toBe(true)
    expect(isQuestion('Can anyone tell me what a verb is?')).toBe(true)
    expect(isQuestion('Can you explain that to me, please?')).toBe(true)
  })
  it('needs less proof when the recogniser left the end open', () => {
    expect(isQuestion('is steam a liquid or a gas')).toBe(true)
    expect(isQuestion('Which one is longer the mile or the kilometer')).toBe(true)
    expect(isQuestion('if you were the mayor how would you fix it')).toBe(true)
    expect(isQuestion('when it rains the river rises')).toBe(false)
    expect(isQuestion('Which one is longer does not matter')).toBe(false)
    expect(isQuestion('And the boiling point is how many degrees Fahrenheit,')).toBe(true)
  })
  it('does not take a plain statement for a tag', () => {
    expect(isQuestion('I can do it.')).toBe(false)
    expect(isQuestion('Are all smaller than ten.')).toBe(false)
  })
  it('reads curly apostrophes', () => expect(isQuestion('It is even, isn\u2019t it?')).toBe(true))
  it('does not split a decimal', () => expect(isQuestion('Is 2.5 bigger than 2.45')).toBe(true))
})
