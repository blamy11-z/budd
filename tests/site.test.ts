import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classify } from '../src/engine/index.ts'
import { numbers } from '../src/site/numbers.ts'
import poetry from '../results/lesson-reading-2.json'

const page = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const pages = ['index.html', 'app.html', 'tested.html']

describe('the pages', () => {
  it.each(pages)('%s shows only measured numbers that match the result files', (name) => {
    for (const [, key, text] of page(name).matchAll(/data-n="(\w+)">([^<]+)</g)) expect(text, key).toBe(numbers[key!])
  })

  it('says how many questions of the sample lesson reached the target', () => {
    const q = poetry.summary.questions, ok = q.filter((x) => (x.waited ?? 0) >= poetry.summary.target).length
    expect(page('index.html')).toContain(`<span id="reached">${ok} of ${q.length}</span>`)
  })

  it('typesets two answers with exactly as many words as it claims', () => {
    const answers = [...page('index.html').matchAll(/<b>(\d+)<span>words<\/span><\/b><q>([^<]+)<\/q>/g)]
    expect(answers).toHaveLength(2)
    for (const [, count, text] of answers) expect(text!.trim().split(/\s+/)).toHaveLength(Number(count))
  })

  it('offers example sentences that show both verdicts', () => {
    const chips = [...page('index.html').matchAll(/<button>([^<]+)<\/button>/g)].map((m) => classify(m[1]!).question)
    expect(chips).toEqual([false, true, false, true, false])
  })

  it.each(pages)('%s links only to pages that exist', (name) => {
    for (const [, href] of page(name).matchAll(/href="\.\/([\w.-]+\.html)/g)) expect(pages).toContain(href)
  })
})
