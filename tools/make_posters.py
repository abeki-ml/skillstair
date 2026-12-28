"""Makes the poster picture of every lesson video. NOT part of the app itself: run it on your own laptop (seed.py also runs it for you).

Usage:   python tools/make_posters.py            (from the project folder; first run "npm run build" in frontend/ so frontend/dist exists)
         python tools/make_posters.py --force    (draw every poster again, even the ones that did not change)
Result:  frontend/public/posters/<lesson code>.webp  (1280 x 720, always under 40 KB)  and  frontend/public/posters/manifest.json

How it works: the website has a hidden page /poster/<lesson code> that draws the lesson thumbnail (the SAME drawing the lessons use, so a poster can never
look different from the thumbnail). This script serves frontend/dist on your laptop, opens that page in headless Chrome, takes a picture of it
and turns it into a small WebP with ffmpeg. Every word on a poster comes from frontend/public/course.json (written by seed.py from content.json).

It needs: Google Chrome (or Chromium) and ffmpeg on your laptop. If something is missing it says so and changes nothing.
A poster is only drawn again when its lesson (title, module, length) or the thumbnail design changed.
It never deletes anything: a poster of a lesson that was removed from content.json stays in the folder (it is tiny; delete it by hand if you like).
"""
import hashlib
import http.server
import json
import shutil
import subprocess
import sys
import tempfile
import threading
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "frontend" / "dist"
COURSE = ROOT / "frontend" / "public" / "course.json"
OUT = ROOT / "frontend" / "public" / "posters"
DESIGN_FILE = ROOT / "frontend" / "src" / "screens" / "Welcome.tsx"  # the thumbnail is drawn in this file: a change there redraws every poster
MAX_BYTES = 40 * 1024
QUALITIES = [82, 76, 70, 64, 58, 52, 46, 40, 34, 28]  # tried from the best picture down, until the file is small enough
CHROMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"]


# The lessons that get a poster: every lesson of the tracks that are open, with its module number and its number inside the module
# (counted the same way as the website counts them: modules in the order they appear, lessons inside the module).
def lessons_of(course: dict):
    found = []
    for track in course.get("tracks", []):
        if track.get("status") != "active":
            continue
        modules: list = []
        counts: dict = {}
        for lesson in track.get("lessons", []):
            if lesson["module"] not in modules:
                modules.append(lesson["module"])
            counts[lesson["module"]] = counts.get(lesson["module"], 0) + 1
            found.append({"code": lesson["code"], "title": lesson["title"], "module": lesson["module"], "module_number": modules.index(lesson["module"]) + 1,
                          "lesson_number": counts[lesson["module"]], "minutes": lesson.get("duration_min") or 0})
    return found


# A short fingerprint of what a poster shows. When it is the same as last time, the poster is not drawn again.
def fingerprint(lesson: dict, design: str):
    text = json.dumps([lesson["title"], lesson["module_number"], lesson["lesson_number"], lesson["minutes"], design])
    return hashlib.sha1(text.encode()).hexdigest()[:12]


# The fingerprint of the thumbnail design (the code that draws it)
def design_fingerprint():
    return hashlib.sha1(DESIGN_FILE.read_bytes()).hexdigest()[:12] if DESIGN_FILE.exists() else "unknown"


# The lessons whose poster is missing or old. `manifest` is {lesson code: fingerprint} from the last run.
def lessons_to_draw(lessons: list, manifest: dict, design: str, folder: Path, force=False):
    return [lesson for lesson in lessons if force or manifest.get(lesson["code"]) != fingerprint(lesson, design) or not (folder / f"{lesson['code']}.webp").exists()]


# Finds Chrome on this laptop (None when it is not installed)
def find_chrome():
    for name in CHROMES:
        found = shutil.which(name)
        if found:
            return found
    return None


# Turns the screenshot (PNG) into the smallest good WebP under 40 KB. Returns the size in bytes, or None when even the lowest quality is too big.
def to_webp(png: Path, webp: Path):
    for quality in QUALITIES:
        done = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(png), "-c:v", "libwebp", "-quality", str(quality), "-compression_level", "6", str(webp)], capture_output=True)
        if done.returncode == 0 and webp.exists() and webp.stat().st_size <= MAX_BYTES:
            return webp.stat().st_size
    return None


# A tiny web server for frontend/dist: any address that is not a file opens index.html (like Cloudflare does), and /course.json is the fresh course file.
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, course_file, **kwargs):
        self.course_file = course_file
        super().__init__(*args, **kwargs)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/course.json":
            body = Path(self.course_file).read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if not (Path(self.directory) / path.lstrip("/")).is_file():
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *args):
        pass


# Takes a picture of /poster/<code> with headless Chrome. Returns True when the picture was made.
def photograph(chrome: str, port: int, code: str, png: Path, profile: Path):
    command = [chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1280,720", "--virtual-time-budget=10000",
               f"--user-data-dir={profile}", f"--screenshot={png}", f"http://127.0.0.1:{port}/poster/{code}"]
    try:
        subprocess.run(command, capture_output=True, timeout=90)
    except subprocess.TimeoutExpired:
        return False
    return png.exists() and png.stat().st_size > 0


# Draws the posters that are missing or old. Returns (drawn codes, problems as text). Never raises for a missing Chrome, ffmpeg or dist: it explains instead.
def make_posters(force=False, dist=DIST, course_file=COURSE, out=OUT):
    if not course_file.exists():
        return [], [f"{course_file.name} is missing. Run seed.py first (it writes the course file)."]
    lessons = lessons_of(json.loads(course_file.read_text(encoding="utf-8")))
    manifest_file = out / "manifest.json"
    manifest = json.loads(manifest_file.read_text()) if manifest_file.exists() else {}
    todo = lessons_to_draw(lessons, manifest, design_fingerprint(), out, force)
    if not todo:
        return [], []
    chrome = find_chrome()
    if not chrome:
        return [], ["Google Chrome was not found, so the posters were not drawn. Install Chrome (or Chromium) and run: python tools/make_posters.py"]
    if not shutil.which("ffmpeg"):
        return [], ["ffmpeg was not found, so the posters were not drawn. Install ffmpeg and run: python tools/make_posters.py"]
    if not (dist / "index.html").exists():
        return [], ["The website is not built yet. Run: cd frontend && npm run build   then   python tools/make_posters.py"]
    out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(dist), course_file=str(course_file)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    drawn, problems = [], []
    design = design_fingerprint()
    try:
        with tempfile.TemporaryDirectory() as folder:
            for lesson in todo:
                code = lesson["code"]
                png = Path(folder) / f"{code}.png"
                if not photograph(chrome, server.server_address[1], code, png, Path(folder) / "profile"):
                    problems.append(f"{code}: Chrome could not take the picture.")
                    continue
                size = to_webp(png, out / f"{code}.webp")
                if size is None:
                    problems.append(f"{code}: the picture is still over 40 KB at the lowest quality.")
                    continue
                manifest[code] = fingerprint(lesson, design)
                drawn.append(code)
    finally:
        server.shutdown()
        manifest_file.write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding="utf-8")
    return drawn, problems


# Runs from the command line
def main():
    drawn, problems = make_posters(force="--force" in sys.argv)
    print(f"Posters drawn: {len(drawn)}" + (f" ({', '.join(drawn)})" if drawn else " (all up to date)" if not problems else ""))
    for problem in problems:
        print("PROBLEM:", problem)
    if drawn:
        print("Commit frontend/public/posters/ with your other changes so the website serves them.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
