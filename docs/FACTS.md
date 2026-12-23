# Facts Budd may use

Every claim was checked in the source itself unless the entry says "abstract only". Verdicts: confirmed, partly, wrong, could not open.
"WT1" is the pause after a teacher question. "WT2" is the pause after a student answer.

## Read this first

1. **Live devices already existed.** A voice-activated classroom light with a 3 second timer was patented in 1984 and used in the studies we cite. Do not write "first" or "nobody has done this".
2. **Something close exists today and carries the name of the same researcher.** Reytool has a free browser page called "Rowe Wait-Time 1 & 2 Silent Teacher Pacer". It is silent, says it runs on the device and shows a ring. The teacher has to press a key. It does not listen.
3. **2.62 s is one group of ten teachers**, not all teachers who had the device. The other ten got the device plus written guides and reached 1.80 s.
4. **The classroom gains faded** when the devices were taken out. The report shows this on a combined discourse score, not on wait time itself.

## d. The 1984 device study (our central fact)

**Verdict: partly.** The numbers are printed in the paper, but "1.27 to 2.62" joins two different sets of teachers.

Sources, both opened as PDF:
- Gooding, Swift and Swift 1984, ERIC ED241482, https://files.eric.ed.gov/fulltext/ED241482.pdf (text on paper pages 3 and 4, Table 1 on paper page 4, checked on the page image)
- Full report of the same project: Swift 1982, ERIC ED220276, https://files.eric.ed.gov/fulltext/ED220276.pdf (method PDF pages 11 to 14, results PDF pages 16 to 22, Table 2 PDF page 30). Published as Swift and Gooding 1983, doi 10.1002/tea.3660200803.

Quote (ED241482): "When 3 seconds have elapsed, the green light is activated"

Sample: 40 middle school science teachers, 4 groups of 10, five suburban districts in one New York county. All volunteers, 38 of 40 tenured.

| Group | What they got | WT1 during treatment | WT2 during treatment |
|---|---|---|---|
| 1 | Comparison: no device, no guides | 1.19 s | 0.54 s |
| 2 | Written guides only | 1.35 s | 0.68 s |
| 3 | **Device only** | **2.62 s** | **1.36 s** |
| 4 | Device and written guides | 1.80 s | 0.97 s |

- **Baseline.** 1.27 s (WT1) and 0.56 s (WT2) are the average of the experimental groups pooled together. The comparison group started at 1.10 and 0.55. The baseline of group 3 alone is not given in either report. The full report says group baselines differed by at most 0.20 s.
- **Comparison group.** No device and no guides. They recorded one discussion a week like everyone else and got placebo letters of encouragement. They went from 1.10 to 1.19 s, so almost no change.
- **Effect of the device** (groups 3 and 4 against 1 and 2): F = 27.889 for WT1 and 26.619 for WT2, both printed as p = .000. The F and p printed for the WT1 interaction do not fit each other, so do not quote that row.
- **Random assignment** was by school, not by teacher.
- **Target not reached.** The mean stayed below 3 s. A re-analysis (ERIC ED242682, PDF pages 6 and 7) found 5 device teachers who reached a 3 s mean more than once. Those five averaged 3.78 s.
- **It faded.** When the devices were removed near week 14, the overall classroom scores of the device groups fell to the level of the others (ED220276, PDF pages 18, 22 and 30). Final exams came at the same time, so the authors do not blame removal alone. That score is a combined discourse measure, not wait time itself.
- **Duration.** ED241482 says 12 weeks. ED220276 describes 15 weeks: 3 of baseline, then the devices until about week 14, then one week without.
- **Both teacher and students saw the lights.** Budd shows the hold to whoever sees the screen. That is a real difference.
- **It timed any silence.** The device could not tell a question from another sentence.

**Safe line:** "In a 1980s study, ten science teachers who used a light that timed the silence averaged 2.62 seconds after a question. Ten comparison teachers averaged 1.19."

**Do not write:** "teachers went from 1.27 to 2.62", "40 teachers doubled their wait time", "teachers reached 3 seconds", or anything that suggests a lasting effect. Do not present the result as evidence for Budd itself: Budd has not been tested in a class.

## h. Existing tools

**Verdict: no current product found that listens live, detects the teacher's question and holds the silence without a key press.** This is a search result, not proof. Searched: two web search engines, GitHub, and the products' own pages.

### Live tools, closest first

| Tool | Live | Hears the room | Detects a question | Status and price |
|---|---|---|---|---|
| Wait Timer (Swift, 1980s), US patent 4,447,212, https://patents.google.com/patent/US4447212A/en | yes | yes, voice switch | no, times any silence | Hardware. ED241482 says Thought Technologies Ltd. was contracted to make it. Could not verify that it is sold today. |
| Reytool "Rowe Wait-Time 1 & 2 Silent Teacher Pacer", https://reytool.com/wait-time-teacher-pacer/ | yes | no | no, teacher presses Spacebar or taps | Browser page, says it runs on the device. No price shown. |
| Carnegie Mellon live notifications (Gerritsen, 2015), https://www.cmu.edu/teaching/summit/2016/Gerritsen_David.pdf | yes | yes, two Kinect sensors | poster does not say | Research prototype for teaching assistants, 30 hours of class. Reports that they waited longer but overall participation stayed low. |
| Swivl M2, https://www.swivl.com/2025/02/26/12-ways-co-teach-m2/ | yes | yes | not stated | Classroom robot and app with general live tips, including a reminder to pause. Its guide says feedback comes at regular intervals. No wait timer found. Store page lists team plans at $250 per user per year. Where audio is processed: could not verify. |
| PauseLens, https://aitalkin.com/t/pauselens-the-ai-wait-time-coach-for-culturally-responsive-classrooms/9266 | claimed | claimed | not stated | A forum post from September 2026 describing an idea. No working product found. |

EduSense (Carnegie Mellon, 2019, doi 10.1145/3351229) suggested a pop-up 3 second timer as future work.

### After-class tools

| Tool | When | Audio | Where | Wait time shown | Price |
|---|---|---|---|---|---|
| TeachFX, https://teachfx.com/faq | after class | recorded and stored | company service | yes | by quote for schools, not published |
| TalkMoves (University of Colorado Boulder), https://arxiv.org/abs/2105.07949 | after class | recorded, video too | Amazon cloud | yes, share of teacher sentences followed by 3 s | not found |
| M-Powering Teachers (University of Maryland), https://edsi.umd.edu/projects/m-powering-teachers/how-it-works | after class | recorded | web service | not listed among its measures | not found |
| LessonLens (Peninsula School District), https://github.com/psd401/lessonlens | after class | recorded, stays on the Mac | transcript goes to Google Gemini | yes, pauses of 3 s or more | open source, district accounts only, about $0.01 to $0.03 per analysis |

CoGuide, Starlight, Sibme and Aristotal also report wait time after the lesson.

**Safe line:** "Most tools report wait time after class. Budd shows it while the silence is still happening, and nothing is recorded."

**Do not write:** "the only live tool", "the first", "no one else listens on the device" (LessonLens transcribes on the device).

## a. About 1 second after a question, 0.9 seconds after an answer

**Verdict: confirmed, as Rowe's own finding.** It is not a universal constant (see g).

- Rowe 1974, Journal of Psycholinguistic Research 3(3), 203 to 224, doi 10.1007/BF01069238. **Abstract only**, the full text is paywalled. The abstract gives over 300 classroom tapes, about 1 s after a question and 0.9 s after a student response.
- Rowe 1972, ERIC ED061103, https://files.eric.ed.gov/fulltext/ED061103.pdf, opened in full. Abstract on PDF page 2, discussion on PDF page 4.

Quote (ED061103): "showed mean wait-time to be on the order of one second"

Sample: over 300 tapes, elementary science lessons. The number of teachers behind them is not in the abstract. The discussion on PDF page 4 speaks of two hundred recordings, so keep to "over 300" with the abstract as the source.

**Safe line:** "Mary Budd Rowe analysed over 300 classroom recordings. After a question, the average wait was about one second."

**Do not write:** "teachers wait one second" as a fact about every teacher today.

## b. Table I: answers from 8 to 27 words

**Verdict: confirmed.** ED061103, paper page 32 (PDF page 34), checked on the page image.

| Per 15 minutes of transcript | Tape 1 | Tape 6 |
|---|---|---|
| Mean length of a response, words | 8 | 27 |
| Failures to respond | 7 | 1 |
| Evidence and inference statements | 6 | 14 |
| Unsolicited but appropriate responses | 5 | 17 |
| Mean wait in this sample | 1.2 s | 3.3 s |

Limits that belong next to these numbers:
- Only the 76 of 95 teachers who reached 3 seconds are counted. The other 19 are left out.
- It is a before and after comparison during training. The table has no comparison group.
- The note under the table calls the second row "Tape 2", which looks like a slip for Tape 6.

**Safe line:** "Among 76 trained teachers who reached three seconds, the average answer grew from 8 words to 27."

## c. Rowe 1986: 300 to 700 percent, 2.7 seconds, 30 percent

**Verdict: confirmed as Rowe's summary of several studies.** It is a review by the same author, not a new measurement.

- Rowe 1986, Journal of Teacher Education 37(1), 43 to 50, doi 10.1177/002248718603700110. Read in a copy of the article. The publisher's page is paywalled.
- Authorised reprint, opened as PDF: American Educator, Spring 1987, https://www.aft.org/sites/default/files/media/documents/2023/11.1_spring_1987_reduced_size.pdf (threshold on PDF page 40, the other two figures on printed page 40, PDF page 42).

Quote (1986): "The length of student responses increases between 300% and 700%"

- 2.7 s is given as the value above which the effects become marked.
- "I don't know" or no answer: often as high as 30 percent when both waits average one second.

Warning: 8 to 27 words in Table I is 3.4 times as long, an increase of about 240 percent. That is below the 300 to 700 range. **Never put the two figures side by side.** Table I is the safer one because its data can be seen.

**Safe line:** "Rowe reported that the effects show once the average wait passes about 2.7 seconds."

## e. Tobin: does longer waiting raise achievement?

**Verdict: confirmed from the abstracts only.** Both papers are paywalled.

- Tobin 1986, American Educational Research Journal 23(2), 191 to 200, doi 10.3102/00028312023002191. Ten classes were randomly assigned to feedback that kept the average teacher wait between 3 and 5 s. Ten control teachers got placebo feedback. Grades 6 and 7. The abstract reports higher **mathematics** achievement. The language arts part is described only through classroom talk.
  Quote: "was associated with higher mathematics achievement"
- Tobin 1987, Review of Educational Research 57(1), 69 to 95, doi 10.3102/00346543057001069. A review. Above an average of 3 s it reports better higher level achievement in science and gains in middle school mathematics.
  Quote: "Wait time appears to facilitate higher cognitive level learning"
- Effect sizes: could not verify, they are not in the abstracts.
- Tobin's wait time is any pause before the teacher speaks. That is not Rowe's WT1 and not what our app measures.

**Safe line:** "In a randomised study of 20 classes, longer teacher pauses went with higher mathematics achievement."

## f. Limits and counter-evidence

1. **University students gained nothing.** Duell 1994, doi 10.3102/00028312031002397 (abstract only). Two experiments found no significant advantage for 3 s over 1 s or 6 s over 3 s. Quote: "extending wait time to 6 s actually lowered higher level cognitive achievement"
2. **A fixed 3 second rule is criticised directly.** Ingram and Elliott 2016, doi 10.1080/0305764X.2015.1009365, open manuscript read at https://ora.ox.ac.uk/objects/uuid:86174d4a-c191-404e-ab49-e80b5e6718ad. Quote: "mechanistically leave pauses of at least 3 seconds is not a productive strategy". They argue the kind of answer wanted matters more than the length of the pause, and that needless long pauses can read as a sign of trouble. They also cite boredom among quick students. A judge may know this paper.
3. **Simple recall and drill.** Swift and others 1987, ERIC ED282747, https://files.eric.ed.gov/fulltext/ED282747.pdf, opened in full. 44 high school teachers used or did not use the same light for a school year. State exam results: no main effect in biology (p = .429), a gain in chemistry (p = .013). The authors link this to memorisation in biology and say 3 second waits in drill can be "frustrating to both teachers and students alike" (PDF page 6).
4. **Longer is not always better.** The 2024 review by Shiau and others (see g) reports that in Riley 1986, going from 3 to 5 s lowered scores on low level questions. An observational study of medical seminars (Häusler and others 2024, doi 10.1186/s12909-024-05667-w) advises not going past 10 to 12 s.
5. **The gain faded when the device left** (see d). The 2024 review also says no included study tested long-term effects.
6. **Teachers may not like it.** Beyerbach 1988, ERIC ED292883 (abstract only): teachers were uncomfortable with the Wait Timer at first and felt pressure to cover material.
7. **A constant display can distract.** In pilot tests of a live talk meter for online tutors, tutors found a meter that was always visible too distracting (Hechinger Report 2024, https://hechingerreport.org/proof-points-how-to-get-teachers-to-talk-less-and-students-more/).

**Safe line:** "Three seconds helps most with questions that need thinking. For quick recall it may not help, so the teacher sets the target and can skip a hold."

Check with the engine team that skipping really exists before using the second sentence.

## g. Do teachers still wait about 1 second?

**Verdict: partly.** Several recent studies found 1 to 1.5 s, but outside the United States. For American K-12 classrooms only one teacher's own thesis was found, no large recent measurement.

| Study | Where | Measured | Result |
|---|---|---|---|
| An and Childs 2023, doi 10.14746/ssllt.38283 | China, high school science taught in English | 28 lessons, 15 teachers, video | 1.01 s average (SD 1.23) |
| Smith and King 2024, doi 10.1177/00336882241280987 | Japan, university English | 6 classes, 389 questions, audio | 1.47 s average, no link with answer length |
| Taddese and others 2026, doi 10.3389/feduc.2026.1931379 | Ethiopia, secondary English | 140 lessons, 1,876 questions, stopwatch | 1.2 s average, 8 percent reached 3 s |
| Häusler and others 2024, doi 10.1186/s12909-024-05667-w | Germany, medical seminars | 3,468 questions, video | about 20 percent were followed by a pause of 1 s or more |
| Melder 2011, https://rdw.rowan.edu/etd/72 (abstract) | United States | one teacher, own class, 5 days | 1.376 s average |

**Against the simple story:** Shiau, McWilliams and Williams 2024, https://pmc.ncbi.nlm.nih.gov/articles/PMC11545128/, reviewed 26 studies. Quote: "ranged from 0.97 to 3.70 s, averaging 2.04 s across studies". So untrained teachers average nearer 2 s across published studies, still below 3.

**Safe line:** "Recent classroom studies in China, Japan and Ethiopia still measure averages between 1 and 1.5 seconds."

## Wording rules for the site

- Say who measured it and when. "Rowe found", not "teachers do".
- The research threshold is an **average over a lesson**, not a minimum for each question. Budd holds each single question to 3 s. That is our design choice, not something these studies tested.
- Our summary shows a **median**. The studies report **means**. Do not compare them without saying so.
- Always say that Budd itself has not been tested with teachers, unless that changes.
- The app carries the name of a real researcher. Suggested footer: "Named after Mary Budd Rowe, who measured wait time. Not affiliated with her estate or any university."

## Could not verify

- Whether the 1980s Wait Timer is still sold.
- Full texts of Rowe 1974, Tobin 1986, Tobin 1987 and Duell 1994 (paywalled, not worked around).
- WT1 baseline of the device-only group in the 1984 study.
- Prices of TeachFX, TalkMoves and M-Powering Teachers.
- Any current average for American K-12 classrooms.
