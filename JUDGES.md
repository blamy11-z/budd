# Check Budd in five minutes

No account and no key. A laptop with Chrome is enough. Start with `npm install` and `npm run dev`, or open the live link from the submission.

| Minute | Do this | You should see | Proof |
|---|---|---|---|
| 0:00 | Open the front page and press **Ask, then listen** | The bell stays silent for three seconds, then swings and rings | `src/site/home.ts` |
| 0:30 | Scroll to the classroom and press **Call after one**, then **Wait three seconds** | The class screen on the wall and the desks show the idea. It is a drawing and says so | `src/site/screen.ts` |
| 0:45 | Scroll to "It knows a question from 'sit down, please'" and type your own sentence | Budd says if it would hold, and why | The same rules run in a lesson: `src/engine/classify.ts` |
| 1:30 | Press **Watch this lesson live** | A scripted poetry lesson: the question appears, the seconds run, early answers are written down | `results/lesson-reading-2.json` |
| 2:30 | Let two or three questions go by (**Twice as fast** helps), press **X** during the next hold, then **End the lesson** | The dismissed question is not on the list. Cross out one more row, and the median follows | `src/engine/engine.ts`, `tests/engine.test.ts` |
| 3:30 | **Start another lesson**, then **Start listening**. Ask something aloud and stay quiet | The first start downloads about 40 MB. Then your question is on the screen and the hold runs | `src/listen/` |
| 4:30 | Open **How it was tested** | Three runs with their counts, the bad ones too, and a plan for a first class | `results/`, `eval/PROTOCOL*.md` |

## What to look for, by criterion

- **Problem.** Teachers give a class about one second after a question. Rowe measured it in over 300 recordings, and recent studies in three countries still find 1 to 1.5 seconds. Sources: `docs/FACTS.md`.
- **Originality.** Tools for this report the wait after class, from a recording. Budd shows it while it is still happening, starts on a question and not on any silence, and records nothing. The idea of a signal in class is not ours: a lamp did it in the 1980s, and the front page says so.
- **Prototype.** Everything on the pages works. Nothing is simulated except the scripted lessons, and they are labelled where they appear.
- **Evaluation and planning.** 134 of 150 questions in lessons we wrote, 9 of 23 and 4 of 12 in a lecture we did not. The plan for a class has a baseline, a comparison, a last week without the hold, and reasons to stop.

## What Budd does not do

It has not been used in a class. It cannot tell a teacher from a student, understands English only and mishears words. It holds every question to a target, while the studies speak about the average over a lesson.

`npm test` runs 148 tests. One of them keeps every measured number on the site equal to the files in `results/`.
