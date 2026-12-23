# Check on one real lecture

Written before the pipeline was run on this recording. Nothing was tuned on it.

## Audio

MIT OpenCourseWare, 5.95J Teaching College-Level Science and Engineering, lecture 6, CC BY-NC-SA 3.0.
Minutes 4:00 to 14:00, where the lecturer collects ideas from the room. Used for testing on one computer only.
The audio and its transcript are not part of this repository.

It is a college lecture for adults with one lecturer, not a school class. It shows how the pipeline copes with a real
room, a chalkboard and people talking over each other. It does not show how it does with children.

## Reference

No person marked this recording. The reference was made by an AI model that had also worked on the rules of the engine, from the
published transcript and the sound level, without listening. Treat it as a rough check.

Labels come from reading the transcript. Two sets, both fixed before the run:

- `lesson`: the label from `PROTOCOL.md`. The lecturer asks for thinking about the topic and hands the turn to the room.
  A question the lecturer goes on to answer is rhetorical.
- `any`: `lesson` plus every other question the lecturer puts to a person and waits on, such as "Could you tell me your
  name?". Calling on someone with "Yes?" is not a question.

Times come from the sound level:

1. Sound between 200 and 3500 Hz, loudness in 20 ms steps. The floor is the 10th percentile over the surrounding 20 s.
   A step is loud when it is 12 dB above the floor.
2. Loud stretches under 100 ms are dropped, then quiet gaps under 200 ms are filled.
3. The transcript gives the rough end of each question. The end is the end of the loud stretch closest to it, at most
   1 s away. The wait runs to the start of the next loud stretch.
4. A question with no such edge ran straight into the next words. It counts for recognition and not for wait time.

Chalk and coughs are loud too, so a wait in the reference can be shorter than the silence between words.

## Scoring

Same matching as in `PROTOCOL.md`, 0.75 s. For a question with no edge, the rough end from the transcript is used
with 1.5 s. Counts come first: with this few questions a percentage says little.
