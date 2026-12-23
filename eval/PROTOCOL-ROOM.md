# Second check on the real lecture

Written before the pipeline was run on this part of the recording.

## Why a second check

The first check (`PROTOCOL-REAL.md`) used ten minutes with two questions about the topic. It said more about how a lecturer asks
for names than about holds. It also counted every hold outside its list as wrong, although some of them were real questions
that the list had left out. Its numbers stay in `results/engine-real.json`.

## Audio

The same recording: MIT OpenCourseWare 5.95J, lecture 6, CC BY-NC-SA 3.0, one lecturer and a room of adults.

- `room-a`, minutes 14:00 to 27:00. For tuning. So is the part used in the first check.
- `room-b` and `room-c`, minutes 26:52 to 42:46. The lecturer runs two group questions with votes here, so this is the part with
  the most questions put to the room. Run once, after the rules are frozen again.

Neither the audio nor its words are in this repository.

## Labels

An AI model read the published transcript and labelled every question by the lecturer. Nobody listened. Fixed before the run.

- `asked`: put to the room or to one person, and the turn is handed over. Votes count.
- `check`: "does everyone understand", "any confusions". The rules skip these on purpose.
- `self`: the lecturer answers it, or quotes somebody else asking.

A question split over two captions counts once, at its end. Times come from the transcript and are only good to about a second.

## Scoring

- A hold belongs to a labelled question when their ends are at most 2 s apart. One to one, closest first.
- **Found**: `asked` questions with a hold, out of all `asked` questions.
- **Holds** are sorted into: `asked`, `check`, `self`, and `none` when no labelled question is near.
- A hold ends when anyone speaks. So every hold that is not `asked` also gets its length. One under 1 s has barely appeared.
- Wait times are not scored here. The transcript is too coarse for that.

## What happened

Round 2 opened these parts once: 9 of 23 `asked` questions had a hold. Reading the misses showed three causes. A breath in the
middle cut a question into two pieces. The recogniser misheard some lines. Two holds sat 2.0 and 2.1 s from their label, just
outside the limit, and stay counted as misses. The first cause was fixed afterwards, so `room-b` and `room-c` are no longer a
fresh test. The next one needs a recording that nobody has opened.
