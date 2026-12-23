# Benchmark protocol

Written before any model was run or any threshold was tuned.

## Audio

All audio is synthetic. The eight lessons in `scripts/` are fictional. Each line is voiced on its own with
edge-tts, trimmed to its audible start and end, and joined with the exact gap written in the script.
Student lines are 6 dB quieter than teacher lines, because students sit further from the microphone.

Conditions:

- `clean`: no noise added.
- `snr20`: half pink noise, half babble by power, 20 dB below the teacher's speech.
- `snr10`: the same mix, 10 dB below the teacher's speech. Students are then 4 dB above the noise.

Babble is six synthetic adult voices reading unrelated sentences at once.

## Labels

A **teacher question** (`Tq`, `Tg`) invites students to think and answer about the lesson.
It includes real tag questions built with an auxiliary ("isn't it?").
Not a teacher question:

- `Tm` managerial: seating, materials, noise, volunteers for chores.
- `Tr` rhetorical or a check-in: "Okay?", "Right?", "Any questions?", "How cool is that?".
- `Ts` statement, including statements that start with a wh-word.
- `S..` anything a student says. The engine does not know who is talking, so a student question that starts
  a hold counts as a false positive.

## Split

`split.json` was fixed first. Models are compared and thresholds are tuned on the `tune` half only.
The held-out half is run once with the frozen settings.

## Model choice rule

Candidates: Moonshine tiny, Moonshine base, Whisper tiny.en, Whisper base.en, 8-bit weights.

1. Measure question F1 on the tune half, all three conditions pooled, with the same speech detector, the same
   classifier and the same thresholds for every model.
2. Drop every model whose 90th percentile time to transcribe one utterance is over 500 ms on the WASM fallback
   in a browser on the test laptop. The hold has to appear well under one second after the question.
3. Of the models left, take the highest F1. If two are within 2 points, take the smaller download.
4. If rule 2 drops every model, take the fastest and say that the fallback misses the target.

## Scoring

- A detected question matches a scripted teacher question when their ends are at most 0.75 s apart. One to one.
- Precision = matched / detected. Recall = matched / scripted teacher questions.
- Wait error = |measured wait - scripted gap| for matched questions, in milliseconds.
- Decision latency = time from the true end of the question to the moment the engine starts the hold.

## Speaker rule

`teacher` and `other` are only shipped if, on the tune half with noise, at most 1 label in 100 is wrong while at
least half of the utterances get a label. Otherwise every speaker stays `unknown`.
