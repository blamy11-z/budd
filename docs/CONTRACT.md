# Contract between engine, data and site

Core rule: `src/engine` is pure TypeScript. No DOM, no network, no `Date.now()`. Time is seconds from lesson start, passed in.

```ts
type Speaker = 'teacher' | 'other' | 'unknown'
interface Segment { id: number; start: number; end: number; text: string; speaker: Speaker }
interface QuestionEvent {
  id: number
  text: string
  askedAt: number              // end of the question, seconds
  waited: number | null        // silence until anyone speaks again; null while still open
  endedBy: Speaker | null      // who broke the silence
}
type Phase = 'idle' | 'speaking' | 'holding' | 'open'   // open = target reached, still silent
interface LiveState { phase: Phase; now: number; heldFor: number; target: number; current: QuestionEvent | null }
interface LessonSummary {
  durationSec: number; questions: QuestionEvent[]; medianWait: number | null
  heldShare: number            // share of questions with waited >= target
  target: number
}
```

- Default target: 3.0 s. Allowed range 2 to 8.
- `waited` starts at the true end of speech, not at the moment the question was recognised.
- Uncertain speaker is `unknown`. Never guess.
- Sources: microphone, audio file, replay of a saved JSON lesson. All three feed the same core.
- Audio is never stored and never sent. Text can be switched off, then `text` is an empty string.
- Every number on the site comes from `results/*.json`. Synthetic audio is always labelled synthetic.
