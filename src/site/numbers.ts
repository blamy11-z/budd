import one from '../../results/engine-round-1.json'
import two from '../../results/engine-room-round-2.json'
import early from '../../results/engine-real.json'

const all = one.heldOut.all, by = one.heldOut.byCondition
const of = (c: { recall: { matched: number; teacherQuestions: number } }) => `${c.recall.matched} of ${c.recall.teacherQuestions}`

/** Every measured number on the site, by its data-n name. A test keeps the text in the pages equal to this. */
export const numbers: Record<string, string> = {
  caught: String(all.recall.matched),
  asked: String(all.recall.teacherQuestions),
  lessons: of(all),
  clean: of(by.clean),
  snr20: of(by.snr20),
  snr10: of(by.snr10),
  false: String(all.precision.detected - all.precision.matched),
  error: `${(all.waitErrorMs.median / 1000).toFixed(2)} s`,
  room: String(two.found.withHold),
  roomAsked: String(two.found.asked),
  roomOf: `${two.found.withHold} of ${two.found.asked}`,
  holds: String(two.holds.all),
  extra: String(two.holdsNobodyWasAskedFor.count),
  early: `${early.everyQuestionPutToSomeone.recall.matched} of ${early.everyQuestionPutToSomeone.recall.reference}`,
  brief: String(two.holdsNobodyWasAskedFor.underOneSecond),
}
