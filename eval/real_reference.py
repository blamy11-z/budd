"""Builds the reference for the real lecture by the rule in PROTOCOL-REAL.md. Needs the recording in eval/audio/real.

    python eval/real_reference.py
"""
import json, subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
SR, STEP = 16000, 320
FROM, LENGTH = 240.0, 600.0
# Rough end of each question on the recording's own clock, its label, and what it asks in our own words.
QUESTIONS = [
    (252.4, "lesson", "invites a group to share an idea"),
    (263.4, "any", "asks a student's name"),
    (298.8, "any", "asks a student's name"),
    (300.8, "any", "asks a student's name again"),
    (369.8, "any", "asks a student's name"),
    (371.6, "any", "asks a student's name again"),
    (416.3, "any", "asks a student's name"),
    (457.6, "any", "asks a student's name"),
    (506.2, "any", "asks a student's name"),
    (562.9, "any", "asks a student's name"),
    (631.3, "lesson", "asks a student how they would find out"),
    (768.0, "any", "asks the room for questions so far, worded as a statement"),
]


def main():
    src, wav = HERE / "audio/real/mit-5_95j-s09-lec06.mp3", HERE / "audio/real/lecture.clean.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(FROM), "-t", str(LENGTH), "-i", str(src), "-ac", "1", "-ar", str(SR), str(wav)], check=True)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-af", "highpass=f=200,lowpass=f=3500", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, np.float32)
    db = 10 * np.log10((x[: len(x) // STEP * STEP].reshape(-1, STEP) ** 2).mean(1) + 1e-10)
    half = int(10 * SR / STEP)
    floor = np.array([np.percentile(db[max(0, i - half): i + half], 10) for i in range(len(db))])
    loud = stretches(db > floor + 12)
    loud = [s for s in loud if s[1] - s[0] >= 5]
    joined = [loud[0]]
    for s in loud[1:]:
        if s[0] - joined[-1][1] < 10:
            joined[-1] = (joined[-1][0], s[1])
        else:
            joined.append(s)
    edges = [(a * STEP / SR, b * STEP / SR) for a, b in joined]

    out = []
    for rough, label, about in QUESTIONS:
        rough -= FROM
        i = min(range(len(edges) - 1), key=lambda k: abs(edges[k][1] - rough))
        found = abs(edges[i][1] - rough) <= 1
        out.append(dict(label=label, about=about, roughEnd=round(rough, 2), end=round(edges[i][1], 2) if found else None,
                        wait=round(edges[i + 1][0] - edges[i][1], 2) if found else None))
    note = ("Marked by an AI model from the published transcript and the sound level, not by a person and without listening. "
            "Rule in eval/PROTOCOL-REAL.md. Local testing only: neither the audio nor its words are included.")
    truth = dict(recording="MIT OpenCourseWare 5.95J, lecture 6, minutes 4:00 to 14:00, CC BY-NC-SA 3.0", synthetic=False,
                 markedBy="AI model", note=note, durationSec=LENGTH, questions=out)
    (HERE / "truth-real/mit-5_95j-lec06.json").write_text(json.dumps(truth, indent=1) + "\n", encoding="utf-8")
    for q in out:
        print(q)


def stretches(mask):
    d = np.diff(np.concatenate([[0], mask.astype(int), [0]]))
    return list(zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)))


if __name__ == "__main__":
    main()
