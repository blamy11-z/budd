/**
 * Decides from transcript text alone whether a teacher just asked the class something.
 * Every decision names the rule that made it, so a wrong one can be traced.
 *
 * The last sentence decides, because the hold starts where speech stops.
 *
 * Rejected on purpose, in this order:
 *   check-in      "Okay?", "Right?", "Any questions?", "Does that make sense?"
 *   aside         a statement with a check-in stuck on the end: "It stays the same, okay?"
 *   rhetorical    "Guess what?", "How cool is that?", "Isn't that great?"
 *   greeting      "How are you today?"
 *   request       "Can you sit down, please?" - a modal, a person, and a verb that is not about thinking
 *   permission    "Can I sharpen my pencil?", "Do we have to write it down?"
 *   logistics     "Who wants to go first?", "Did everyone bring a book?", "Are you two finished?"
 *   fragment      one or two words with a question mark and no question word: "Twelve?", or a sentence that broke off
 *                 before it asked anything: "Is that", "which was"
 *
 * Accepted:
 *   tag           "It is a square, isn't it?"
 *   wh            "What is the numerator?" With no question mark it needs inversion, so
 *                 "What we did is called rounding" and "When ice melts it shrinks" stay statements.
 *   wh-at-end     "And freezing is how many degrees?"
 *   inversion     "Is steam a gas?", "Does it rhyme"
 *   more          "Anyone else?", "Any other ideas?"
 *   blank         a short sentence left for the class to finish: "And perimeter is"
 *   marked        anything else of three words or more that the recogniser ended with "?"
 */
export type QuestionRule =
  | 'tag' | 'wh' | 'wh-at-end' | 'inversion' | 'more' | 'blank' | 'marked'
export type RejectRule =
  | 'check-in' | 'aside' | 'rhetorical' | 'greeting' | 'request' | 'permission' | 'logistics' | 'fragment'
  | 'statement' | 'empty'

export type Verdict = { question: true; rule: QuestionRule } | { question: false; rule: RejectRule }

const WH = '(?:what|who|whom|whose|which|when|where|why|how)'
const AUX = '(?:is|are|was|were|am|do|does|did|has|have|had|can|could|will|would|should|shall|may|might|must)'
const NEG = "(?:is|are|was|were|do|does|did|has|have|had|ca|could|wo|would|should)n't"
const PEOPLE = '(?:you(?: all| guys| two| three)?|y\'all|some(?:one|body)|any(?:one|body)|every(?:one|body)|we|one of you|any of you|all of you|(?:the )?class)'
const SUBJECT =
  "(?:i|you|he|she|it|we|they|there|this|that|these|those|the|a|an|my|your|his|her|its|our|their|any(?:one|body|thing)?|some(?:one|body|thing)?|every(?:one|body|thing)?|all|both|each|one|two|three|\\d[\\d.,/]*)"

/** Verbs that ask for thinking or an answer, so "Can you ___" is a real question. */
const THINKING =
  "(?:explain|tell|describe|think|name|give|show|find|solve|say|spell|define|compare|guess|predict|imagine|list|identify|summari[sz]e|figure|work out|come up|calculate|estimate|write|draw|see (?:why|how|what|where|any|another|a pattern)|remember (?:what|why|how|who|when|where|which)|recall|prove|put (?:that|this|it|them) (?:\\w+ ){0,2}in(?:to)? (?:your|their) own)"

const LOGISTICS_THING =
  '(?:homework|worksheets?|handouts?|papers?|pencils?|pens?|markers?|phones?|backpacks?|bags?|chairs?|seats?|desks?|goggles|lockers?|bathroom|restroom|gum|calculators?|notebooks?|laptops?|chromebooks?|tablets?|copy|copies|books?|textbooks?|folders?|permission slips?|time|partners?)'

const re = (source: string) => new RegExp(source, 'i')

const CHECK_IN = re(
  '^(?:' +
    [
      "ok(?:ay)?|right|al(?: ?l)? ?right|yeah|yes|yep|huh|hm+|see|ready|clear|good|all good|sound good|sounds good|deal|understood|understand|follow|you follow",
      '(?:you )?(?:got|get) (?:it|that)|(?:(?:does )?(?:that|this|it) )?makes? sense|(?:you|do you|can you) see(?: (?:that|it|this))?|you know',
      '(?:is|are) (?:that|this|it|we|you|you all|you guys|everyone|everybody) (?:clear|good|okay|ok|all right|ready|with me|following(?: me| along)?|on the same page)',
      '(?:do|does|did) (?:you|you all|you guys|everyone|everybody|anyone|anybody|that|this|it|we)(?: all)? (?:understand|follow|get it|get that|make sense|see(?: (?:that|it|this))?|remember(?: (?:that|this|it))?|have (?:any )?questions|help)(?: (?:that|this|it|so far|to everyone|to everybody))?',
      '(?:everyone|everybody|you all|you guys|all)(?: still)? (?:understand|got it|get it|good|okay|ok|ready|clear|with me|follow(?:ing)?|remember)(?: (?:that|this|it))?',
      '(?:do (?:you|we) have |are there |have you got )?any (?:other |more )?questions(?: so far| about (?:that|this|it))?|questions',
    ].join('|') +
    ')$',
)
const TRAILING_CHECK = re("(?:,| -) *(?:ok(?:ay)?|right|al(?:l )?right|yeah|yes|huh|see|got it|(?:do )?you (?:know|see)(?: that| it)?|you know what i mean)$")

const RHETORICAL = [
  re('^(?:guess what|you know what|do you know what|who knew|says who|who cares|so what|what do you know|how about that|what can i say)$'),
  re("^who (?:would have|would've|could have|knew|would) (?:thought|guessed|known|think|guess)\\b"),
  re("^how (?:cool|great|awesome|amazing|fun|neat|nice|crazy|weird|wild|beautiful|funny|exciting|interesting) (?:is|was|are|were) (?:that|this|it|those|these)$"),
  re("^(?:isn't|aren't|wasn't|weren't|is not) (?:\\S+ ){1,4}?(?:just |so |such |really |a |an |pretty |all )*(?:cool|great|awesome|amazing|fun|neat|nice|crazy|weird|wild|beautiful|funny|exciting|interesting|wonderful|lovely|fascinating|incredible|clever|smart|brilliant)\\b"),
]
const GREETING = re("^(?:how (?:are|is|'s|was|were) (?:you|we|every(?:one|body)|your|it going|the weekend|things)\\b.*|how(?:'s| is) it going|what(?:'s| is) up|how do you do)")

const PERMISSION = [
  re('^(?:can|may|could|should) i\\b'),
  re('^(?:do|are) (?:we|i) (?:have to|need to|need|allowed to|supposed to|going to be|graded)\\b'),
  re('^(?:is|will) (?:this|that|it|there) (?:\\w+ ){0,3}?(?:on the (?:test|quiz|exam)|for (?:a )?(?:homework|a grade)|graded|due)\\b'),
]
const LOGISTICS = [
  re("^who (?:wants|would like|'d like|needs|still needs|else needs|is ready|'s ready|is missing|'s missing|is talking|'s talking|is next|'s next|(?:still )?(?:doesn't|does not|hasn't|has not) (?:have|finished|turned|gotten|got)|has (?:not |n't )?(?:finished|turned))\\b"),
  re(`^(?:did|has|have|does|do|is|are) (?:${PEOPLE}|i|we)(?: all| guys)?(?: already| still| not)* (?:(?:bring|brought|have|has|need|give|gave|given|get|got|gotten|find|open|opened|take|taken|want|do|done|finish|finished|turn(?:ed)? in|hand(?:ed)? in|pass(?:ed)?|sign(?:ed)?)\\b.*\\b${LOGISTICS_THING}\\b|(?:turned|handed) in\\b|need (?:more|any|some|help|another|a)\\b|want (?:more|some|a|to)\\b)`),
  re(`^(?:is|are) (?:\\w+ ){0,3}?(?:done|finished|ready|talking|listening|paying attention|awake|chewing|settled|seated)\\b`),
  re('^(?:why|what|where) are you (?:talking|late|doing|going|laughing|standing|out of|not|still|two|guys (?:doing|talking|laughing))\\b'),
  re("^(?:how many times|what did i (?:just )?(?:say|tell|ask)|what page|what time is it|what are we (?:doing|on))\\b"),
  re(`^where(?:'s| is| are) (?:your|my|everyone's|everybody's) ${LOGISTICS_THING}\\b`),
  re(`^(?:is|are) (?:that|this|those) (?:\\w+ )?(?:gum|your phone|a phone|yours)\\b`),
]

const MORE = re('^(?:any(?:one|body|thing)? (?:else|others?(?: \\w+)?|more \\w+)|what else|who else|like what|such as|for example|meaning|because)$')

/** "Is that", "was it", "which was", "what is the": the speaker stopped before the question had anything in it. */
const BROKEN_OFF = re(`^(?:${AUX} (?:it|that|this|there|the|a|an|i|he|she|we|they)|which ${AUX}|${WH} ${AUX} (?:the|a|an|your|our|my)|which)$`)
/** "And perimeter is" waits for one word from the class. Without the opener it is more often a student's "Olivia is". */
const BLANK = re("^(?:and|so|then|now)(?: then| now)?,? (?!(?:it|that|this|there|he|she|they|we|you|i|what|who|where|how|why|when|which|if|because|as|all|none|some)\\b)(?:[\\w'-]+ ){1,5}(?:is|are|equals|is called|are called)[.?!,\\s]*$")

/** Words that open a line without changing what it asks. */
const OPENER = re("^(?:so|okay|ok|now|well|and|but|or|then|um+|uh+|oh|hey|all right|alright|great|good|nice|perfect|exactly|yes|yeah|no|right|hmm+|alrighty|first|next|again|actually|class|everyone|everybody|guys|let's see|i mean|remember|tell me|quick question|one more(?: question)?)\\b[,.:;!-]*\\s+")
/** "Can Marcus come up here?" */
const NAMED_REQUEST = /^((?:[Cc]an|[Cc]ould|[Ww]ould|[Ww]ill)) (?!I )[A-Z][a-z]+ /
/** "Marcus, what is ..." - a name before a comma. */
const VOCATIVE = /^[A-Z][a-z]+, +(?=\S+ \S+)/

function lastSentences(text: string): string[] {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().match(/[^.?!]+(?:\.\d[^.?!]*)*[.?!]*/g)?.map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s)) ?? []
}

function strip(sentence: string): string {
  let s = sentence.replace(/[.?!,;:\s]+$/, '').replace(/^[^a-z0-9]+/i, '')
  for (;;) {
    const next = s.replace(VOCATIVE, '').replace(OPENER, '')
    if (next === s) return s
    s = next
  }
}

const yes = (rule: QuestionRule): Verdict => ({ question: true, rule })
const no = (rule: RejectRule): Verdict => ({ question: false, rule })

function isTag(s: string): boolean {
  // Without "n't" it takes the comma: "I can do it" ends in the same words and asks nothing.
  return re(`(?:,? ${NEG}|, ${AUX}) (?:i|you|he|she|it|we|they|there|this|that)$`).test(s) && s.split(' ').length >= 4 && !re(`^(?:${WH}|${AUX}|${NEG})\\b`).test(s)
}

/** Question order without help from punctuation: "what is", "how many eighths are", "which animals on our chart are". */
function whInverted(s: string): boolean {
  if (re("^(?:what|who|where|when|how|why)'(?:s|re|d)\\b").test(s)) return true
  if (re('^which (?:is|was|means|are) (?:why|how|what|exactly|the|a|an|that|because|about)\\b').test(s)) return false
  if (re(`^${WH} ${AUX}\\b`).test(s)) return true
  if (re('^who (?:knows|remembers|thinks|won|wrote|made|started|invented|discovered|said|can|could)\\b').test(s)) return !re(' (?:is|was) (?:the|a|an|something|what)\\b').test(s)
  if (re(`^how (?:many|much|long|far|often|big|tall|old|fast|hot|cold|heavy|deep|wide|high) (?:\\w+ ){0,3}?${AUX}\\b`).test(s)) return true
  return re(`^(?:what|which) (?!(?:i|you|we|they|he|she|it|that|there)(?:'\\w+)? |(?:the|a|an|this|these|those) )(?:\\S+ ){1,4}?${AUX} (?:${SUBJECT}\\b|\\w+$)`).test(s)
}

/** Only for text with no closing mark. A full stop means the recogniser heard a statement. */
function looselyInverted(s: string): boolean {
  if (re('^(?:is|are|was|were|does|did) \\w+ \\w+').test(s)) return true
  if (re(`^(?:if|when|since|after|before|because) .+ ${WH} (?:is|are|was|were|do|does|did|can|could|would|will|should) (?:i|you|we|they|it|he|she|the|this|that)\\b`).test(s)) return true
  const pick = re(`^(?:which|what) \\w+ ${AUX} (.+)$`).exec(s)
  return !!pick && !re(`\\b(?:${AUX}|${NEG}|means|matters|depends)\\b`).test(pick[1]!)
}

function auxInverted(s: string): boolean {
  if (re('^(?:do|have) (?:the|a|an|this|that|these|those|your|it|not|some|all|one|two|three|both|each|every)\\b').test(s)) return false
  if (re('^(?:is|are|was|were|has|have|did|does) all\\b').test(s)) return false
  return re(`^(?:${AUX}|${NEG}) (?:${SUBJECT})\\b`).test(s)
}

function judge(sentence: string): Verdict {
  const marked = /\?["')\s]*$/.test(sentence)
  let s = strip(sentence)
  if (!s) return no('empty')

  if (CHECK_IN.test(s) || CHECK_IN.test(sentence.replace(/[.?!\s]+$/, ''))) return no('check-in')
  if (TRAILING_CHECK.test(s)) {
    s = s.replace(TRAILING_CHECK, '')
    const rest = judge(s)
    return rest.question ? rest : no('aside')
  }
  if (RHETORICAL.some((r) => r.test(s))) return no('rhetorical')
  if (GREETING.test(s)) return no('greeting')
  if (isTag(s)) return yes('tag')

  const request = re(`^(?:can|could|would|will|won't|can't) (?:${PEOPLE}|NAME)(?: (?:all|both|please|just|maybe|also|quickly|kindly))* (.+)$`).exec(s.replace(NAMED_REQUEST, '$1 NAME '))
  if (request && !new RegExp(`^${THINKING}\\b`, 'i').test(request[1]!) && !re('^(?:we|the class) ').test(s.replace(/^\w+ /, ''))) return no('request')
  if (re('^(?:can|could) we (?:please|keep|settle|move|stop|start|quiet|get|go|focus|have|take|all|not|try to)\\b').test(s)) return no('request')
  if (/\bplease$/i.test(s) && !re(`\\b${THINKING}\\b`).test(s) && !re(`^${WH}\\b`).test(s)) return no('request')
  if (PERMISSION.some((r) => r.test(s))) return no('permission')
  if (LOGISTICS.some((r) => r.test(s))) return no('logistics')

  if (BROKEN_OFF.test(s)) return no('fragment')
  if (MORE.test(s)) return marked ? yes('more') : no('statement')
  // "Anyone want to say something about this" drops the "does", and the recogniser drops the mark.
  if (s.split(' ').length > 3 && re('^any(?:one|body) (?:want|have|has|know|knows|think|thinks|see|sees|remember|remembers|got|else|like|willing)\\b').test(s)) return yes('inversion')
  if (whInverted(s)) return yes('wh')
  // "Why it crashed is something they still argue about" keeps the order of a statement, whatever mark the recogniser put.
  if (marked && re(`^${WH}\\b`).test(s)) return re('^(?:why|how|when|where|what) (?:i|you|he|she|it|we|they) (?:\\S+ ){2,}').test(s) ? no('statement') : yes('wh')
  // A full stop on a yes or no question: the recogniser heard a voice that did not rise. Short garble looks the same, so it needs a few words.
  if (auxInverted(s)) return /[.!]["')\s]*$/.test(sentence) && s.split(' ').length < 6 ? no('statement') : yes('inversion')
  if (marked && re(`^(?:${AUX}|${NEG}) `).test(s)) return yes('inversion')
  if (!/[.!?]["')\s]*$/.test(sentence) && looselyInverted(s)) return yes(re(`^${WH}\\b`).test(s) ? 'wh' : 'inversion')
  if (re(`\\b(?:is|are|was|were|equals|makes|be|do|did|does|called|to|than|of) (?:what|who|where|why|how many(?: \\w+){0,2}|how much(?: \\w+)?|which(?: \\w+)?)$`).test(s) && (marked || !re(`^${WH}\\b`).test(s))) return yes('wh-at-end')
  if (marked && re(`\\b${WH}$`).test(s)) return yes('wh-at-end')

  // "If I double both sides, does the area double" - the question sits after an opening clause.
  const clauses = s.split(/, +(?:then |and |so |but )?/)
  for (const clause of clauses.slice(1)) {
    if (BROKEN_OFF.test(clause)) continue
    if (whInverted(clause) || (auxInverted(clause) && !/^(?:do|have|can|will|may) /i.test(clause)) || (marked && auxInverted(clause)))
      return yes(whInverted(clause) ? 'wh' : 'inversion')
  }
  if (BLANK.test(sentence)) return yes('blank')
  if (marked) return s.split(' ').length >= 3 ? yes('marked') : no('fragment')
  return no('statement')
}

export function classify(text: string): Verdict {
  const sentences = lastSentences(text)
  const last = sentences.at(-1)
  if (!last) return no('empty')
  const verdict = judge(last)
  // "Where does that come from? Anyone?" and "What is next? Marcus?" - the call for an answer belongs to the question.
  const before = sentences.at(-2)
  if (!verdict.question && before && /^(?:any(?:one|body)|class|[A-Z][a-z]+)[.?!]*$/.test(last) && !CHECK_IN.test(strip(last))) {
    const earlier = judge(before)
    if (earlier.question) return earlier
  }
  return verdict
}

export const isQuestion = (text: string): boolean => classify(text).question
