"""Makes a caption file (.vtt) for a lesson video. NOT part of the Skillstair app: run it on your own laptop.

Usage:   python tools/make_captions.py path/to/ml-m1-l3.mp4
Result:  path/to/ml-m1-l3.vtt (next to the video), and the full text printed at the end so you can check the spelling.

Check:   python tools/make_captions.py --check path/to/ml-m1-l3.vtt [more.vtt ...]
Result:  says OK, or lists the captions that are too long (more than 1 row, more than 36 characters a row, or more than 6 seconds).
         A file with problems should be made again with --force.

It uses faster-whisper (free, open source) with the "small" English model (or the one named in the CAPTIONS_MODEL setting, for example base.en), on the CPU. See README.md for the install steps.
"""
import os
import sys
from pathlib import Path

MAX_CHARS = 36  # characters in one row of a caption (short, so one line fits a phone)
MAX_ROWS = 1  # rows in one caption: one line at a time
MAX_SECONDS = 6.0  # one caption stays on screen at most this long
PAUSE_SECONDS = 1.0  # a pause this long (the speaker stops) starts a new caption
SENTENCE_MIN_CHARS = 25  # a caption that ends a sentence and has this much text is closed early


# Tries to add one word to the rows of a caption. Returns the new rows, or None when the word does not fit.
def add_word(rows: list, word: str):
    if not rows:
        return [word]
    if len(rows[-1]) + 1 + len(word) <= MAX_CHARS:
        return rows[:-1] + [rows[-1] + " " + word]
    if len(rows) < MAX_ROWS:
        return rows + [word]
    return None


# Turns timed words [(start, end, text), ...] into captions [(start, end, [row, row]), ...]
# A caption is one row of at most 36 characters (one very long word may be longer, it is never cut).
def make_cues(words: list):
    cues = []
    rows: list = []
    start = end = None
    for word_start, word_end, text in words:
        text = text.strip()
        if not text:
            continue
        fitted = add_word(rows, text)
        too_long = start is not None and word_end - start > MAX_SECONDS
        paused = end is not None and word_start - end >= PAUSE_SECONDS
        if rows and (fitted is None or too_long or paused):
            cues.append((start, end, rows))
            rows, start, fitted = [], None, [text]
        rows = fitted
        if start is None:
            start = word_start
        end = word_end
        if text[-1] in ".?!" and sum(len(row) for row in rows) >= SENTENCE_MIN_CHARS:
            cues.append((start, end, rows))
            rows, start, end = [], None, None
    if rows:
        cues.append((start, end, rows))
    return cues


# 83.5 seconds becomes "00:01:23.500"
def timestamp(seconds: float):
    milliseconds = round(seconds * 1000)
    hours, rest = divmod(milliseconds, 3_600_000)
    minutes, rest = divmod(rest, 60_000)
    return f"{hours:02d}:{minutes:02d}:{rest // 1000:02d}.{rest % 1000:03d}"


# Writes the captions in the WebVTT format that browsers understand
def to_vtt(cues: list):
    blocks = ["WEBVTT"]
    for start, end, rows in cues:
        blocks.append(f"{timestamp(start)} --> {timestamp(max(end, start + 0.3))}\n" + "\n".join(rows))
    return "\n\n".join(blocks) + "\n"


# "00:01:23.500" or "01:23.500" becomes 83.5 seconds
def seconds_of(stamp: str):
    parts = [float(p) for p in stamp.strip().split(":")]
    total = 0.0
    for part in parts:
        total = total * 60 + part
    return total


# Reads a caption file and lists every caption that is too long to follow the voice. An empty list means the file is fine.
def check_vtt(text: str):
    problems = []
    for block in text.replace("\r\n", "\n").split("\n\n"):
        lines = [line for line in block.split("\n") if line.strip()]
        timing = [i for i, line in enumerate(lines) if "-->" in line]
        if not timing:
            continue
        start, end = (seconds_of(p.split()[0]) for p in lines[timing[0]].split("-->"))
        rows = lines[timing[0] + 1:]
        where = f"at {timestamp(start)[:8]}"
        if len(rows) > MAX_ROWS:
            problems.append(f"{where}: {len(rows)} rows (at most {MAX_ROWS})")
        if any(len(row) > MAX_CHARS and " " in row for row in rows):
            problems.append(f"{where}: a row is longer than {MAX_CHARS} characters")
        if end - start > MAX_SECONDS + 0.5:
            problems.append(f"{where}: stays on screen {end - start:.1f} seconds (at most about {MAX_SECONDS:.0f})")
    return problems


# python make_captions.py --check file.vtt ...  tells you if a caption file needs to be made again
def check_files(paths: list):
    worst = 0
    for path in paths:
        try:
            problems = check_vtt(Path(path).read_text(encoding="utf-8"))
        except OSError:
            print(f"{path}: I cannot read this file.")
            worst = 1
            continue
        if problems:
            worst = 1
            print(f"{path}: MAKE IT AGAIN ({len(problems)} captions too long)")
            for line in problems[:5]:
                print("   ", line)
        else:
            print(f"{path}: OK")
    return worst


# Reads the sound of a video with ffmpeg as 16000 Hz mono numbers (faster-whisper's own reader breaks with some versions of PyAV)
def read_sound(video: Path):
    import subprocess
    import numpy

    command = ["ffmpeg", "-nostdin", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]
    result = subprocess.run(command, capture_output=True)
    if result.returncode != 0:
        raise SystemExit("ffmpeg could not read the sound of this video: " + result.stderr.decode(errors="ignore")[-200:])
    return numpy.frombuffer(result.stdout, dtype=numpy.float32)


# Listens to the video and returns the timed words and the full text (this is the slow part: a few minutes)
def transcribe(video: Path):
    from faster_whisper import WhisperModel  # imported here, so the rest of this file works without it

    name = os.environ.get("CAPTIONS_MODEL", "small")  # "base.en" is smaller and faster (less exact)
    print(f"Loading the speech model {name} (the first time it is downloaded)...")
    model = WhisperModel(name, device="cpu", compute_type="int8")
    print("Listening to the video. This takes a few minutes on a laptop...")
    segments, info = model.transcribe(read_sound(video), language="en", word_timestamps=True, vad_filter=True)
    words, sentences = [], []
    for segment in segments:
        sentences.append(segment.text.strip())
        words += [(word.start, word.end, word.word) for word in segment.words or []]
        print(f"  done up to {segment.end:.0f} seconds of {info.duration:.0f}")
    return words, " ".join(sentences)


def main():
    if "--check" in sys.argv:
        files = [a for a in sys.argv[1:] if not a.startswith("--")]
        return check_files(files) if files else print("Usage: python tools/make_captions.py --check file.vtt [more.vtt ...]") or 1
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    if len(args) != 1:
        print("Usage: python tools/make_captions.py path/to/video.mp4   (add --force to replace an old .vtt)")
        return 1
    video = Path(args[0])
    if not video.is_file():
        print(f"I cannot find the video: {video}")
        return 1
    output = video.with_suffix(".vtt")
    if output.exists() and not force:
        print(f"{output} already exists. I did not touch it. Delete it or run again with --force to replace it.")
        return 1
    try:
        words, text = transcribe(video)
    except ImportError:
        print("faster-whisper is not installed. Run:  pip install faster-whisper")
        return 1
    if not words:
        print("I could not hear any speech in this video, so no caption file was made.")
        return 1
    output.write_text(to_vtt(make_cues(words)), encoding="utf-8")
    print(f"\nSaved: {output}\n\n----- Full text (check the spelling against your notes) -----\n{text}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
