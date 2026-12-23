"""Builds the synthetic lessons: voices every line, joins them with the scripted gaps, writes the ground truth.

    python eval/synth.py voice            # one clip per line, cached in eval/audio/clips
    python eval/synth.py mix [lesson ...] # joins clips, adds noise, writes eval/audio/*.wav and eval/truth/*.json
                                          # about 25 s per lesson, so name a few to keep a run short
"""
import asyncio, hashlib, json, re, subprocess, sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
CLIPS = HERE / "audio" / "clips"
SR = 16000
STUDENTS = {  # voice, rate, pitch
    "S1": ("en-US-AnaNeural", "+0%", "+0Hz"),
    "S2": ("en-US-AnaNeural", "+6%", "-22Hz"),
    "S3": ("en-US-EmmaNeural", "+4%", "+35Hz"),
}
BABBLE_VOICES = ["en-US-AndrewNeural", "en-US-BrianNeural", "en-US-RogerNeural",
                 "en-US-AvaMultilingualNeural", "en-US-EmmaMultilingualNeural", "en-US-AndrewMultilingualNeural"]
BABBLE_TEXT = [
    "The bus was late again this morning so we walked the last six blocks in the rain and nobody had an umbrella.",
    "My sister is painting her room green and she wants a new lamp and a rug that matches the curtains.",
    "They moved the soccer game to Thursday because the field was still flooded after the storm last weekend.",
    "I had cereal and a banana for breakfast and then I could not find my left shoe anywhere in the house.",
    "The new cafeteria menu has tacos on Tuesday and pizza on Friday and everyone is happy about the change.",
    "We are driving to Denver for the holidays and my cousins are bringing their two dogs and a parrot.",
]
STUDENT_GAIN_DB = -6
NOISE_SNR_DB = {"snr20": 20, "snr10": 10}


def parse(path):
    teacher, lines = None, []
    for raw in path.read_text(encoding="utf-8").splitlines():
        if raw.startswith("teacher:"):
            teacher = raw.split(":", 1)[1].strip()
        m = re.match(r"^(T|S\d)([a-z]) ([\d.]+) \| (.+)$", raw)
        if m:
            lines.append(dict(who=m[1], kind=m[2], gap=float(m[3]), text=m[4]))
    return teacher, lines


def voice_of(line, teacher):
    return (teacher, "+0%", "+0Hz") if line["who"] == "T" else STUDENTS[line["who"]]


def clip_path(text, voice):
    key = hashlib.sha1("|".join([text, *voice]).encode()).hexdigest()[:16]
    return CLIPS / f"{key}.mp3"


async def voice_all():
    import edge_tts
    CLIPS.mkdir(parents=True, exist_ok=True)
    jobs = {}
    for path in sorted((HERE / "scripts").glob("*.txt")):
        teacher, lines = parse(path)
        for line in lines:
            v = voice_of(line, teacher)
            jobs[clip_path(line["text"], v)] = (line["text"], v)
    for text, name in zip(BABBLE_TEXT, BABBLE_VOICES):
        v = (name, "+0%", "+0Hz")
        jobs[clip_path(text, v)] = (text, v)
    todo = {p: j for p, j in jobs.items() if not p.exists()}
    print(f"{len(jobs)} clips, {len(todo)} to voice")
    gate = asyncio.Semaphore(8)

    async def one(path, text, v):
        async with gate:
            for attempt in range(4):
                try:
                    await edge_tts.Communicate(text, v[0], rate=v[1], pitch=v[2]).save(str(path))
                    return
                except Exception as err:
                    path.unlink(missing_ok=True)
                    if attempt == 3:
                        raise RuntimeError(f"could not voice {text!r}: {err}")
                    await asyncio.sleep(1 + attempt)

    await asyncio.gather(*(one(p, *j) for p, j in todo.items()))


def decode(path):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).copy()


def audible(x):
    """First and last sample of the clip that is within 40 dB of its loudest 10 ms."""
    n = SR // 100
    frames = x[: len(x) // n * n].reshape(-1, n)
    db = 10 * np.log10((frames ** 2).mean(1) + 1e-12)
    loud = np.flatnonzero(db > db.max() - 40)
    return loud[0] * n, (loud[-1] + 1) * n


def rms(x):
    return float(np.sqrt((x ** 2).mean()))


def speech_rms(x):
    n = SR // 50
    frames = x[: len(x) // n * n].reshape(-1, n)
    p = (frames ** 2).mean(1)
    return float(np.sqrt(p[p > p.max() * 1e-3].mean()))


def pink(n, rng):
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.where(f < 40, 0, 1 / np.sqrt(np.maximum(f, 1)))
    y = np.fft.irfft(spec, n)
    return y / rms(y)


def babble(n, rng):
    out = np.zeros(n)
    for text, name in zip(BABBLE_TEXT, BABBLE_VOICES):
        x = decode(clip_path(text, (name, "+0%", "+0Hz")))
        a, b = audible(x)
        x = x[a:b] / speech_rms(x)
        out += np.roll(np.tile(x, n // len(x) + 1)[:n], int(rng.integers(n)))
    return out / rms(out)


def save(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", str(path)],
                   input=pcm, check=True)


def mix_all(only=()):
    (HERE / "truth").mkdir(exist_ok=True)
    LEAD = 1.5
    for i, path in enumerate(sorted((HERE / "scripts").glob("*.txt"))):
        if only and path.stem not in only:
            continue
        teacher, lines = parse(path)
        parts, truth, t = [np.zeros(int(LEAD * SR))], [], int(LEAD * SR)
        for line in lines:
            x = decode(clip_path(line["text"], voice_of(line, teacher)))
            a, b = audible(x)
            x = x[a:b] / speech_rms(x) * 0.08
            if line["who"] != "T":
                x = x * 10 ** (STUDENT_GAIN_DB / 20)
            gap = int(round(line["gap"] * SR))
            truth.append(dict(start=round(t / SR, 4), end=round((t + len(x)) / SR, 4), gap=line["gap"],
                              who="teacher" if line["who"] == "T" else line["who"], kind=line["kind"],
                              question=line["who"] == "T" and line["kind"] in "qg", text=line["text"]))
            parts += [x, np.zeros(gap)]
            t += len(x) + gap
        clean = np.concatenate(parts)
        rng = np.random.default_rng(1974 + i)
        noise = pink(len(clean), rng) + babble(len(clean), rng)
        noise /= rms(noise)
        save(HERE / "audio" / f"{path.stem}.clean.wav", clean)
        for name, snr in NOISE_SNR_DB.items():
            save(HERE / "audio" / f"{path.stem}.{name}.wav", clean + noise * 0.08 * 10 ** (-snr / 20))
        meta = dict(lesson=path.stem, synthetic=True, teacherVoice=teacher, durationSec=round(len(clean) / SR, 3), lines=truth)
        text = json.dumps(meta, indent=1)
        (HERE / "truth" / f"{path.stem}.json").write_text(text + "\n", encoding="utf-8")
        print(path.stem, f"{len(clean) / SR:.0f} s, {len(truth)} lines, {sum(l['question'] for l in truth)} teacher questions")


if __name__ == "__main__":
    if sys.argv[1:] == ["voice"]:
        asyncio.run(voice_all())
    elif sys.argv[1:2] == ["mix"]:
        mix_all(sys.argv[2:])
    else:
        sys.exit(__doc__)
