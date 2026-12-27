# Budd

**Don't ring yet. Someone is still thinking.**

Budd is a browser tab for the class screen. It hears a teacher's question end, keeps the room quiet for three seconds, and only then calls for an answer. After the lesson it lists every question it heard and how long the class really had.

Live: https://budd-bell.pages.dev (Chrome or Edge on a laptop for the microphone, nothing to install)

![The first screen of Budd: an engraved school bell on dark red](public/og.png)

## Why

Mary Budd Rowe analysed over 300 classroom recordings and found that teachers waited about one second after a question ([1974](https://doi.org/10.1007/BF01069238)). With 76 teachers who learned to wait three, the average answer grew from 8 words to 27 ([1972](https://files.eric.ed.gov/fulltext/ED061103.pdf), page 32, before and after, no comparison group).

Knowing this is easy. Holding a silence in front of thirty people is not. In the 1980s ten science teachers got a lamp that timed the silence. They averaged 2.62 seconds after a question, ten comparison teachers 1.19 ([1984](https://files.eric.ed.gov/fulltext/ED241482.pdf)). Budd is that lamp for a classroom that already has a screen, with one difference: it waits for a question first.

## Try it without a class

1. `npm install`, then `npm run dev`, and open `http://localhost:4310`.
2. On the front page, type a sentence under "It knows a question from 'sit down, please'". The answer comes from the rules that run in a lesson.
3. Press **Watch this lesson live**. A scripted poetry lesson plays as Budd heard it. No microphone, no download.
4. End the lesson and look at the list. Cross out a row that was not a question and watch the numbers follow.
5. With a microphone: **Open Budd**, then **Start listening**. Say "What would happen to the pond if all the algae died?" and stay quiet.

## How it works

```
microphone ── 32 ms frames ──> speech detector (Silero VAD) ──> speech recogniser (Moonshine tiny)
                                        │                                   │
                                        └── when did speech stop            └── what was said
                                                         │
                                     src/engine: was that a question? hold, count, list
```

- `src/engine` is plain TypeScript with no browser, network or clock in it. Time is passed in, so every wait can be replayed.
- `src/listen` turns the microphone, a file or a saved lesson into the same calls to the engine. Both models run in workers inside the tab.
- `src/site` is the front page, the class screen and the page about testing.
- Rules, not a language model, decide what is a question. Each verdict names its rule: see the top of `src/engine/classify.ts`.

Sound is never stored and never sent. Of the words only the questions are kept, everything else is forgotten as the lesson goes on. Words can be switched off, then only the times are left. The first start downloads the models from huggingface.co and the runtime from cdn.jsdelivr.net, after that the browser has them.

## How well it works

| Run | Questions caught | What to think of it |
|---|---|---|
| Four scripted lessons, three noise levels | 134 of 150 | Computer voices, and we wrote the scripts. It shows that the parts work together. |
| Ten minutes of a real university lecture, the first look | 4 of 12 | Neither of the two about the topic itself. The rules were changed after it. |
| 16 other minutes of the same lecture | 9 of 23 | Students far from the microphone. 21 more holds came when nobody had been asked. |

How to count was written down before each run and the first result is the one printed. Files: `results/engine-round-1.json`, `results/engine-real.json`, `results/engine-room-round-2.json`. Protocols: `eval/PROTOCOL.md`, `eval/PROTOCOL-REAL.md`, `eval/PROTOCOL-ROOM.md`. A test keeps the numbers on the site equal to these files.

**No class has used Budd yet.** The plan for that, with what would make us stop, is on the page "How it was tested".

## Limits

- It misses quiet or distant voices and mishears words. One key marks a missed question (`Q`), another waves a wrong hold away (`X`).
- It cannot tell the teacher from a student, so a student's question can start a hold.
- English only.
- For quick recall a wait may not help, and university students gained nothing from it in two experiments (Duell, 1994). The teacher sets the target, 2 to 8 seconds.
- The studies speak about the average wait over a lesson. Holding each question to a target is our design choice.

## Commands

```
npm test            unit tests for the engine, the listening pipeline and the pages
npm run typecheck
npm run build       static files in dist/, no server needed
```

How to repeat the evaluation: `eval/PROTOCOL.md`.

## Credits

Named after Mary Budd Rowe, who measured wait time. Not affiliated with her estate or any university.
Speech models: [Moonshine](https://huggingface.co/onnx-community/moonshine-tiny-ONNX) and [Silero VAD](https://huggingface.co/onnx-community/silero-vad), both MIT, run with [Transformers.js](https://github.com/huggingface/transformers.js). Type: Newsreader and Familjen Grotesk, both under the SIL Open Font License. The engravings were made for this project from our own 3D models.

MIT License.
