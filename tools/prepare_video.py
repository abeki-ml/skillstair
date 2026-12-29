"""Prepares a lesson video for fast streaming. NOT part of the Skillstair app: run it on your own laptop.

Usage, from the project root:   python tools/prepare_video.py ml-m1-l1

What it does, in order:
  1. checks that ffmpeg and wrangler (Cloudflare's tool) are installed, and tells you how to install them if not
  2. finds the lesson's MP4 (videos/ml-m1-l1.mp4 on your laptop, or it downloads it from R2)
  2b. puts the Skillstair watermark on the lesson and joins the intro and outro to it (tools/brand/), into <name>-branded.mp4
  3. makes the streaming version (HLS): 720p and 360p, in 6 second pieces, in hls-output/ml-m1-l1/
  4. uploads every file to R2 (bucket skillstair-videos, folder hls/ml-m1-l1/)
  5. finds the slide changes and prints them as chapters
  6. makes captions with faster-whisper (the same tool as tools/make_captions.py), checks them and uploads captions/ml-m1-l1.vtt
  7. prints the links and the chapters, ready to copy into backend/content.json

Extra options:  --no-brand    skip the watermark, intro and outro (your original MP4 is never changed either way)
                --no-upload   make everything on your laptop only (no wrangler needed, nothing is sent to R2)
                --no-captions skip the captions step
                --scene 0.1   how sensitive the slide finder is (smaller finds more changes)
                --videos-dir PATH / --output-dir PATH   use other folders than videos/ and hls-output/
See README.md ("Prepare a lesson video") for the one-time setup and what to do with the output.
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUCKET = "skillstair-videos"
R2_PUBLIC = "https://videos.skillstair.app"
SEGMENT_SECONDS = 6  # one streaming piece
# name, height, video bitrate, max rate, buffer, audio bitrate
RENDITIONS = [("720p", 720, "2500k", "2675k", "5000k", "128k"), ("360p", 360, "700k", "750k", "1400k", "64k")]
BRAND_DIR = ROOT / "tools" / "brand"
WATERMARK_WIDTH = 0.135  # the watermark is this share of the lesson's width
WATERMARK_MARGIN = 0.025  # its distance from the bottom and right edges, as a share of the lesson's width
WATERMARK_OPACITY = 0.85
SCENE_LEVEL = 0.1  # 0 to 1: how much the picture must change to count as a new slide
MIN_SLIDE_GAP = 3.0  # changes closer than this many seconds are one change
UPLOADS_AT_ONCE = 8
TRIES = 3
CONTENT_TYPES = {".m3u8": "application/vnd.apple.mpegurl", ".ts": "video/mp2t", ".vtt": "text/vtt"}

HELP_FFMPEG = "ffmpeg is not installed. Install it once with:   sudo apt install ffmpeg"
HELP_WRANGLER = ("wrangler (Cloudflare's tool) is not set up. Do this once:\n"
                 "    1. Install Node.js from https://nodejs.org (it comes with npx)\n"
                 "    2. Run:   npx wrangler login      (a browser opens, press Allow)\n"
                 "    then run this command again.")
HELP_CAPTIONS = ("Captions were skipped: faster-whisper is not set up in captions-venv. Do this once (from the project root):\n"
                 "    python3 -m venv captions-venv && captions-venv/bin/pip install faster-whisper\n"
                 "    then run this command again (or just run tools/make_captions.py yourself).")


# The content type R2 must send for a file (browsers and players need the right one)
def content_type_of(path) -> str:
    return CONTENT_TYPES.get(Path(path).suffix.lower(), "application/octet-stream")


# Seconds as a clock: 28 -> "0:28", 3725 -> "1:02:05"
def clock(seconds: float) -> str:
    whole = int(seconds)
    hours, rest = divmod(whole, 3600)
    minutes, secs = divmod(rest, 60)
    return f"{hours}:{minutes:02d}:{secs:02d}" if hours else f"{minutes}:{secs:02d}"


# Reads the times (in seconds) of the picture changes from ffmpeg's scene-detection text ("pts_time:28.4")
def parse_scene_times(text: str) -> list:
    return [float(found) for found in re.findall(r"pts_time:([0-9]+(?:\.[0-9]+)?)", text)]


# From all picture changes, the start of each slide: slide 1 is always 0, and changes closer than 3 seconds to the last slide are ignored
def slides_from_times(times: list, min_gap: float = MIN_SLIDE_GAP) -> list:
    starts = [0.0]
    for moment in sorted(times):
        if moment >= starts[-1] + min_gap:
            starts.append(moment)
    return starts


# "slide 1 0:00, slide 2 0:28, ..." and the total length
def format_slides(starts: list, duration: float) -> str:
    return ", ".join(f"slide {i} {clock(start)}" for i, start in enumerate(starts, start=1)) + f"\nTotal duration {clock(duration)}"


# The chapters as JSON, ready to paste into content.json ("Slide 1"... are only placeholders: give each chapter its real title)
def chapters_json(starts: list) -> str:
    return json.dumps([{"start": int(start), "title": f"Slide {i}"} for i, start in enumerate(starts, start=1)], indent=2)


# Every file of the HLS folder with the R2 name it gets: [(local file, "hls/<lesson>/720p/seg_000.ts", content type)]
def plan_uploads(lesson_id: str, folder: Path) -> list:
    return [(path, f"hls/{lesson_id}/{path.relative_to(folder).as_posix()}", content_type_of(path)) for path in sorted(folder.rglob("*")) if path.is_file()]


# Runs a program, returns (exit code, text it printed). Never raises when the program is missing.
def run(command: list, timeout=None):
    try:
        done = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
        return done.returncode, (done.stdout or "") + (done.stderr or "")
    except (OSError, subprocess.TimeoutExpired) as error:
        return 1, str(error)


# Step 1: are the tools there? Returns a list of problems (empty = all good)
def check_tools(need_wrangler: bool) -> list:
    problems = []
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        problems.append(HELP_FFMPEG)
    if need_wrangler:
        if not shutil.which("npx") or run(["npx", "wrangler", "--version"], timeout=120)[0] != 0:
            problems.append(HELP_WRANGLER)
        elif run(["npx", "wrangler", "whoami"], timeout=120)[0] != 0:
            problems.append("wrangler is not logged in. Run:   npx wrangler login      (a browser opens, press Allow)")
    return problems


# Downloads a file and shows the progress
def download(url: str, destination: Path):
    print(f"Downloading {url}")
    try:
        with urllib.request.urlopen(url, timeout=60) as reply, open(destination, "wb") as out:
            total = int(reply.headers.get("Content-Length") or 0)
            got, shown = 0, -1
            while chunk := reply.read(1024 * 256):
                out.write(chunk)
                got += len(chunk)
                if total and got * 10 // total != shown:
                    shown = got * 10 // total
                    print(f"  {shown * 10}%")
    except OSError as error:
        raise SystemExit(f"I could not download the video ({error}). Check your internet, or put the file at videos/<lesson-id>.mp4 and run again.")


# Step 2: the lesson's MP4: videos/<id>.mp4 if you have it, else downloaded into a temporary folder
def find_video(lesson_id: str, videos_dir: Path, temp: Path) -> Path:
    mine = videos_dir / f"{lesson_id}.mp4"
    if mine.is_file():
        print(f"Using {mine}")
        return mine
    target = temp / f"{lesson_id}.mp4"
    download(f"{R2_PUBLIC}/{lesson_id}.mp4", target)
    return target


# How long the video is, how tall, and whether it has sound
def probe(video: Path) -> dict:
    code, text = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(video)])
    if code != 0:
        raise SystemExit(f"ffprobe could not read the video. Is it a real MP4?\n{text[-400:]}")
    info = json.loads(text)
    streams = info.get("streams", [])
    picture = next((s for s in streams if s.get("codec_type") == "video"), None)
    if not picture:
        raise SystemExit("There is no picture in this video file.")
    sound = next((s for s in streams if s.get("codec_type") == "audio"), None)
    return {"duration": float(info["format"]["duration"]), "height": int(picture["height"]), "width": int(picture["width"]),
            "fps": picture.get("r_frame_rate", "30/1"), "picture_seconds": float(picture.get("duration") or info["format"]["duration"]),
            "sample_rate": int(sound.get("sample_rate", 44100)) if sound else 44100, "audio": sound is not None}


# Moves every time in a .vtt captions text forward by some seconds ("00:01:02.500 --> 00:01:05.000" and the short "01:02.500" form)
def shift_vtt(text: str, seconds: float) -> str:
    def moved(found) -> str:
        parts = found.group(0).split(":")
        total = sum(float(part) * 60 ** i for i, part in enumerate(reversed(parts))) + seconds
        hours, rest = divmod(total, 3600)
        minutes, secs = divmod(rest, 60)
        return f"{int(hours):02d}:{int(minutes):02d}:{secs:06.3f}"

    lines = []
    for line in text.split("\n"):
        if "-->" in line:
            line = re.sub(r"(?:\d+:)?\d+:\d+\.\d+", moved, line)
        lines.append(line)
    return "\n".join(lines)


# The chapter starts moved forward by the intro's length (the first chapter stays at 0, so it also covers the intro)
def shift_starts(starts: list, seconds: float) -> list:
    return [start if i == 0 else start + seconds for i, start in enumerate(starts)]


# Step 2b: the branded video. The watermark goes on the lesson only (bottom-right), then intro + lesson + outro are joined with
# ffmpeg's concat filter. The intro and outro are made the same size, fps and sound format as the lesson.
# Writes <name>-branded.mp4 next to the original (never touches the original). Returns (branded video, intro length in seconds).
def brand_video(video: Path, info: dict, lesson_id: str, videos_dir: Path):
    intro, outro, mark = BRAND_DIR / "skillstair-intro.mp4", BRAND_DIR / "skillstair-outro.mp4", BRAND_DIR / "skillstair-watermark.png"
    for needed in (intro, outro, mark):
        if not needed.is_file():
            raise SystemExit(f"The brand file {needed} is missing. Put it there, or run again with --no-brand.")
    intro_info, outro_info = probe(intro), probe(outro)
    intro_seconds, outro_seconds = intro_info["picture_seconds"], outro_info["picture_seconds"]
    lesson_seconds = info["picture_seconds"]
    width, height, fps, rate = info["width"], info["height"], info["fps"], info["sample_rate"]
    mark_width = round(width * WATERMARK_WIDTH / 2) * 2
    margin = round(width * WATERMARK_MARGIN)
    size = f"scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},format=yuv420p"
    sound = f"aresample={rate},aformat=sample_fmts=fltp:channel_layouts=stereo"
    lesson_sound = f"[1:a]{sound},apad,atrim=0:{lesson_seconds},asetpts=N/SR/TB[la]" if info["audio"] else \
        f"anullsrc=r={rate}:cl=stereo,atrim=0:{lesson_seconds},asetpts=N/SR/TB[la]"
    graph = ";".join([
        f"[0:v]{size}[iv]", f"[0:a]{sound},apad,atrim=0:{intro_seconds},asetpts=N/SR/TB[ia]",
        f"[1:v]setsar=1,fps={fps},format=yuv420p[plain]",
        f"[3:v]format=rgba,scale={mark_width}:-1,colorchannelmixer=aa={WATERMARK_OPACITY}[mark]",
        f"[plain][mark]overlay=x=W-w-{margin}:y=H-h-{margin}:format=auto,format=yuv420p[lv]", lesson_sound,
        f"[2:v]{size}[ov]", f"[2:a]{sound},apad,atrim=0:{outro_seconds},asetpts=N/SR/TB[oa]",
        "[iv][ia][lv][la][ov][oa]concat=n=3:v=1:a=1[v][a]"])
    branded = videos_dir / f"{lesson_id}-branded.mp4"
    videos_dir.mkdir(parents=True, exist_ok=True)
    command = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(intro), "-i", str(video), "-i", str(outro), "-i", str(mark),
               "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-sn", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
               "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(branded)]
    print(f"Adding the watermark, intro ({intro_seconds:.2f}s) and outro (this takes about as long as the video is)...")
    done = subprocess.run(command)
    if done.returncode != 0 or not branded.is_file():
        raise SystemExit("ffmpeg could not make the branded video. The message above says why. (Your original is untouched. You can run with --no-brand.)")
    print(f"Branded video: {branded}")
    return branded, intro_seconds


# Step 3: the streaming version. One ffmpeg run makes both qualities with pieces of 6 seconds that start on the same frame
# (a new key picture every 6 seconds in both), so the player can switch quality at any piece without a glitch.
def make_hls(video: Path, folder: Path, info: dict):
    if folder.exists():
        shutil.rmtree(folder)  # only ever our own output folder (hls-output/<lesson>), made again from scratch
    for name, *_ in RENDITIONS:
        (folder / name).mkdir(parents=True)
    n = len(RENDITIONS)
    scales = ";".join(f"[v{i}]scale=-2:'min({height},ih)'[o{i}]" for i, (_, height, *_) in enumerate(RENDITIONS))
    split = f"[0:v]split={n}" + "".join(f"[v{i}]" for i in range(n)) + ";" + scales
    command = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-filter_complex", split]
    for i in range(n):
        command += ["-map", f"[o{i}]"] + (["-map", "0:a:0"] if info["audio"] else [])
    command += ["-c:v", "libx264", "-preset", "veryfast", "-profile:v", "main", "-pix_fmt", "yuv420p", "-sc_threshold", "0",
                "-force_key_frames", f"expr:gte(t,n_forced*{SEGMENT_SECONDS})"]
    for i, (_, _, rate, peak, buffer, audio_rate) in enumerate(RENDITIONS):
        command += [f"-b:v:{i}", rate, f"-maxrate:v:{i}", peak, f"-bufsize:v:{i}", buffer]
        if info["audio"]:
            command += [f"-b:a:{i}", audio_rate]
    if info["audio"]:
        command += ["-c:a", "aac", "-ac", "2", "-ar", "44100"]
    streams = " ".join(f"v:{i}" + (f",a:{i}" if info["audio"] else "") + f",name:{name}" for i, (name, *_) in enumerate(RENDITIONS))
    command += ["-f", "hls", "-hls_time", str(SEGMENT_SECONDS), "-hls_playlist_type", "vod", "-hls_flags", "independent_segments", "-hls_segment_type", "mpegts",
                "-hls_segment_filename", str(folder / "%v" / "seg_%03d.ts"), "-master_pl_name", "master.m3u8", "-var_stream_map", streams, str(folder / "%v" / "index.m3u8")]
    print("Making the 720p and 360p streaming files (this takes about as long as the video is, on a laptop)...")
    done = subprocess.run(command)
    if done.returncode != 0 or not (folder / "master.m3u8").is_file():
        raise SystemExit("ffmpeg could not make the streaming files. The message above says why.")
    print(f"Made {sum(1 for f in folder.rglob('*') if f.is_file())} files in {folder}")


# Sends ONE file to R2 with wrangler. Tries 3 times. Returns "" when it worked, or a short reason.
def upload_one(local: Path, key: str, content_type: str) -> str:
    cache = "public, max-age=31536000, immutable" if key.endswith(".ts") else "public, max-age=3600"
    reason = ""
    for attempt in range(1, TRIES + 1):
        code, text = run(["npx", "wrangler", "r2", "object", "put", f"{BUCKET}/{key}", "--file", str(local), "--content-type", content_type, "--cache-control", cache, "--remote"], timeout=900)
        if code == 0:
            return ""
        reason = (text.strip().splitlines() or ["unknown problem"])[-1][:200]
        time.sleep(2 * attempt)
    return reason


# Step 4: sends all the files, 8 at a time, and shows the progress. Stops with a clear list if some files could not be sent.
def upload_all(plan: list):
    print(f"Uploading {len(plan)} files to R2 ({UPLOADS_AT_ONCE} at a time)...")
    failed, finished = [], 0
    with ThreadPoolExecutor(max_workers=UPLOADS_AT_ONCE) as pool:
        for (local, key, kind), reason in zip(plan, pool.map(lambda item: upload_one(*item), plan)):
            finished += 1
            print(f"  [{finished}/{len(plan)}] {key} {'ok' if not reason else 'FAILED: ' + reason}")
            if reason:
                failed.append(key)
    if failed:
        raise SystemExit(f"{len(failed)} files could not be uploaded after {TRIES} tries. Run the same command again (it is safe to repeat). First one: {failed[0]}")


# Step 5: the picture changes (slides) with ffmpeg's scene detection
def find_slides(video: Path, level: float, duration: float) -> list:
    code, text = run(["ffmpeg", "-i", str(video), "-vf", f"select='gt(scene,{level})',showinfo", "-an", "-f", "null", "-"])
    return slides_from_times(parse_scene_times(text) if code == 0 else [])


# Step 6: captions. Uses the existing tools/make_captions.py (with faster-whisper in captions-venv). Returns the captions link, or None when skipped.
# Nothing here can stop the rest: a missing tool, a failed model download or bad captions only print a message.
def captions_step(video: Path, lesson_id: str, folder: Path, videos_dir: Path, upload: bool, offset: float = 0.0):
    python = next((p for p in (ROOT / "captions-venv" / "bin" / "python", ROOT / "captions-venv" / "Scripts" / "python.exe") if p.exists()), None)
    ready = python is not None and run([str(python), "-c", "import faster_whisper"])[0] == 0
    kept = videos_dir / f"{lesson_id}.vtt"
    made = folder / f"{lesson_id}.vtt"
    if kept.is_file():
        print(f"Using the captions you already made: {kept}")
        shutil.copy(kept, made)
    elif not ready:
        print(HELP_CAPTIONS)
        return None
    else:
        print("Making captions (the first time the speech model, about 500 MB, is downloaded)...")
        last = []
        process = subprocess.Popen([str(python), "-u", str(ROOT / "tools" / "make_captions.py"), str(video), "--force"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in process.stdout:
            print("  " + line.rstrip())
            last = (last + [line])[-30:]
        process.wait()
        written = video.with_suffix(".vtt")
        if process.returncode != 0 or not written.is_file():
            words = "".join(last).lower()
            if any(word in words for word in ("huggingface", "connection", "max retries", "localentrynotfound", "offline", "timed out")):
                print("The speech model could not be downloaded (the internet is slow or off). Captions were SKIPPED. Everything else is done. Run the command again when the internet is better.")
            else:
                print("The captions could not be made. Captions were SKIPPED. Everything else is done. The message above says why.")
            return None
        shutil.copy(written, made)
    if offset:  # the branded video starts with the intro: captions (made from the original) move forward by its length
        made.write_text(shift_vtt(made.read_text(encoding="utf-8"), offset), encoding="utf-8")
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import make_captions

    if make_captions.check_files([str(made)]) != 0:
        print("These captions have lines that are too long, so I did NOT upload them. Make them again with:  python tools/make_captions.py --force <video.mp4>")
        return None
    if not upload:
        print(f"Captions made: {made} (not uploaded, because of --no-upload)")
        return None
    problem = upload_one(made, f"captions/{lesson_id}.vtt", "text/vtt")
    if problem:
        print(f"The captions could not be uploaded ({problem}). Run the command again.")
        return None
    return f"{R2_PUBLIC}/captions/{lesson_id}.vtt"


# The value after an option such as --scene 0.1
def option(args: list, name: str, default):
    return args[args.index(name) + 1] if name in args and args.index(name) + 1 < len(args) else default


def main(args: list) -> int:
    words = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] not in ("--scene", "--videos-dir", "--output-dir"))]
    if len(words) != 1:
        print("Usage, from the project root:   python tools/prepare_video.py ml-m1-l1     (the lesson id from content.json)")
        return 1
    lesson_id = words[0]
    if not re.fullmatch(r"[A-Za-z0-9_-]+", lesson_id):
        print("The lesson id may only have letters, numbers, - and _ (for example ml-m1-l1).")
        return 1
    upload = "--no-upload" not in args
    videos_dir = Path(option(args, "--videos-dir", ROOT / "videos"))
    folder = Path(option(args, "--output-dir", ROOT / "hls-output")) / lesson_id
    problems = check_tools(need_wrangler=upload)
    if problems:
        print("\n\n".join(problems))
        return 1
    temp = Path(tempfile.mkdtemp(prefix="skillstair-video-"))
    try:
        video = find_video(lesson_id, videos_dir, temp)
        info = probe(video)
        print(f"The video is {clock(info['duration'])} long, {info['height']}p, {'with' if info['audio'] else 'WITHOUT'} sound.")
        original, intro_seconds = video, 0.0
        if "--no-brand" not in args:
            video, intro_seconds = brand_video(original, info, lesson_id, videos_dir)
            info = probe(video)
            print(f"The branded video is {clock(info['duration'])} long.")
        make_hls(video, folder, info)
        if upload:
            upload_all(plan_uploads(lesson_id, folder))
        # slides and captions are found on the ORIGINAL lesson, then moved forward by the intro's length
        starts = shift_starts(find_slides(original, float(option(args, "--scene", SCENE_LEVEL)), info["duration"]), intro_seconds)
        captions = None if "--no-captions" in args else captions_step(original, lesson_id, folder, videos_dir, upload, intro_seconds)
    finally:
        shutil.rmtree(temp, ignore_errors=True)  # the temporary download (a folder this program made)
    print(f"\n==== Ready: lesson {lesson_id} ====")
    if upload:
        print(f'Streaming link (hls_url):   {R2_PUBLIC}/hls/{lesson_id}/master.m3u8')
    else:
        print(f"Streaming files made in {folder} (not uploaded, because of --no-upload).")
    print(f"Captions link (captions_url): {captions}" if captions else "Captions link: none (see the message above).")
    print(f"\nSlides found: {format_slides(starts, info['duration'])}")
    print("\nPaste into this lesson in backend/content.json (rename each chapter title yourself: \"Slide 1\" is only a placeholder), then run python seed.py:\n")
    lines = [f'"hls_url": "{R2_PUBLIC}/hls/{lesson_id}/master.m3u8",'] if upload else []
    if captions:
        lines.append(f'"captions_url": "{captions}",')
    print("\n".join(lines) + ("\n" if lines else "") + '"chapters": ' + chapters_json(starts))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
