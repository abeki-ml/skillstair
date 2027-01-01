import hashlib
import json
from pathlib import Path

from sqlalchemy.exc import OperationalError

from database import Chapter, ChapterProgress, Project, QuizQuestion, SessionLocal, Track, clear_static, create_tables


# Finds a row by "lookup" (or makes it), then sets ALL its fields, so a changed file always wins. Safe to run many times.
# It never deletes anything. If you pass a list as "report", it gets "new", "updated" or "same" added to it.
def upsert(db, model, lookup, values, report=None):
    row = db.query(model).filter_by(**lookup).first()
    is_new = row is None
    row = row or model(**lookup)
    for key, value in values.items():
        setattr(row, key, value)
    changed = is_new or db.is_modified(row)
    db.add(row)
    db.flush()
    if report is not None:
        report.append("new" if is_new else "updated" if changed else "same")
    return row


# Saves a list of quiz questions (from content.json) for a chapter, or for the final quiz
def save_quiz(db, track_id, chapter_id, questions):
    for i, q in enumerate(questions, start=1):
        upsert(db, QuizQuestion, {"track_id": track_id, "chapter_id": chapter_id, "position": i},
               {"question": q["question"], "options": q["options"], "correct": q["answer"], "explanation": q.get("explanation", "")})


# Says if the lesson in content.json is finished: it needs a video link and a quick check
def is_ready(lesson):
    return bool(lesson.get("video_url")) and bool(lesson.get("quiz"))


# The chapters of a video as written in content.json: [{"start": seconds, "title": "..."}]. Returns the good list, and a list of problems (nothing invented).
# A chapter needs a start (seconds, 0 or more) and a title; the starts must go up; the first chapter should start at 0.
def check_chapters(chapters):
    if not chapters:
        return [], []
    if not isinstance(chapters, list):
        return [], ["chapters must be a list like [{\"start\": 0, \"title\": \"Intro\"}]."]
    good, problems, last = [], [], -1
    for i, chapter in enumerate(chapters, start=1):
        start = chapter.get("start") if isinstance(chapter, dict) else None
        title = chapter.get("title") if isinstance(chapter, dict) else None
        if isinstance(start, bool) or not isinstance(start, (int, float)) or start < 0 or not isinstance(title, str) or not title.strip():
            problems.append(f"chapter {i} needs a start (seconds, 0 or more) and a title.")
        elif start <= last:
            problems.append(f"chapter {i} starts at {start}s, but the one before starts at {last}s. Starts must go up.")
        else:
            good.append({"start": start, "title": title.strip()})
            last = start
    if good and good[0]["start"] != 0:
        problems.append("the first chapter should start at 0 seconds.")
    return good, problems


# Checks one lesson of content.json and returns a list of friendly warnings (nothing is changed)
def lesson_warnings(lesson):
    warnings = []
    if lesson.get("status") == "ready" and not lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} says "ready" but has no video_url, so learners will see "coming soon".')
    if lesson.get("status") == "ready" and not lesson.get("quiz"):
        warnings.append(f'{lesson["id"]} says "ready" but has no quiz questions.')
    if lesson.get("status") != "ready" and lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} has a video_url but its status is not "ready". The video WILL show to learners (the status word is only a note for you).')
    if lesson.get("hls_url") and not lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} has an hls_url but no video_url. Keep the MP4 link too: it is the fallback when streaming fails, and "Download for offline" uses it.')
    if lesson.get("chapters") and not lesson.get("hls_url") and not lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} has chapters but no video, so they will not show.')
    for problem in check_chapters(lesson.get("chapters"))[1]:
        warnings.append(f'{lesson["id"]}: {problem}')
    return warnings


# Loads backend/content.json into the database. Run it again after you change the file.
# For every lesson (found by its id, like ml-m1-l4): new lessons are added, old ones get ALL their fields updated.
# Nothing is ever deleted, so learners' progress and quiz results stay. Running it twice gives the same result.
def seed():
    create_tables()
    content = json.loads((Path(__file__).parent / "content.json").read_text(encoding="utf-8"))
    summary, warnings = [], []
    with SessionLocal() as db:
        for t in content["tracks"]:
            fields = {k: t.get(k, "") for k in ("title", "status", "level", "device", "summary")}
            # How many questions one final quiz shows is kept with the track's other rules
            rules = {**t.get("certificate_rules", {}), "final_quiz_questions": t.get("final_quiz_spec", {}).get("questions")}
            upsert(db, Track, {"id": t["slug"]}, {**fields, "rules": rules})

            position = 0
            for module in t.get("modules", []):
                report = []
                for lesson in module["lessons"]:
                    position += 1
                    warnings += lesson_warnings(lesson)
                    chapter = upsert(db, Chapter, {"code": lesson["id"]}, {
                        "track_id": t["slug"], "module": module["title"], "position": position, "title": lesson["title"],
                        "video_url": lesson["video_url"], "duration_min": lesson["duration_min"], "practice_task": lesson["practice_task"],
                        "transcript": lesson.get("transcript", ""), "video_url_low": lesson.get("video_url_low", ""), "captions_url": lesson.get("captions_url", ""),
                        "hls_url": lesson.get("hls_url", ""), "video_chapters": check_chapters(lesson.get("chapters"))[0]}, report)
                    save_quiz(db, t["slug"], chapter.id, lesson["quiz"])
                    old = db.query(QuizQuestion).filter(QuizQuestion.chapter_id == chapter.id, QuizQuestion.position > len(lesson["quiz"])).count()
                    if old:
                        warnings.append(f'{lesson["id"]} still has {old} old quiz question(s) in the database that are no longer in content.json (left alone, nothing is deleted).')
                summary.append((t["title"], module, report, sum(is_ready(lesson) for lesson in module["lessons"])))

            for p in t.get("projects", []):
                upsert(db, Project, {"track_id": t["slug"], "position": p["order"]}, {
                    "title": p["title"], "brief": p["brief"], "suggested_data": p.get("suggested_data", ""), "milestones": p["milestones"],
                    "unlock_after": p["unlocks_after"], "pass_percent": p.get("pass_percent"), "marking": p.get("marking")})
            save_quiz(db, t["slug"], None, t.get("final_quiz", []))
        db.commit()
    clear_static()
    return {"version": content.get("version"), "summary": summary, "warnings": warnings}


# Where the public course file goes: the website serves it as /course.json (fast, from the CDN, no backend needed)
COURSE_FILE = Path(__file__).resolve().parent.parent / "frontend" / "public" / "course.json"


# Builds the PUBLIC course content from the database: tracks, lessons (video links, practice task) and quiz questions WITHOUT the right answers, and the project titles
# (the backend checks answers; the explanations and right answers only come back after a learner tries). Nothing personal is in it.
# "version" changes whenever the content changes, so the website knows when its saved copy is old.
def build_course_file(content_version=None):
    with SessionLocal() as db:
        questions: dict = {}
        for q in db.query(QuizQuestion).filter(QuizQuestion.chapter_id.isnot(None)).order_by(QuizQuestion.chapter_id, QuizQuestion.position):
            questions.setdefault(q.chapter_id, []).append({"id": q.id, "question": q.question, "options": q.options})
        tracks = []
        for track in db.query(Track).order_by(Track.id):
            lessons = []
            for c in db.query(Chapter).filter_by(track_id=track.id).order_by(Chapter.position):
                lessons.append({"id": c.id, "code": c.code, "module": c.module, "position": c.position, "title": c.title, "duration_min": c.duration_min,
                                "video_url": c.video_url, "video_url_low": c.video_url_low, "captions_url": c.captions_url, "hls_url": c.hls_url, "chapters": c.video_chapters or [],
                                "practice_task": c.practice_task,
                                "questions": questions.get(c.id, [])})
            projects = [{"position": p.position, "title": p.title, "capstone": p.marking is not None} for p in db.query(Project).filter_by(track_id=track.id).order_by(Project.position)]
            tracks.append({"id": track.id, "title": track.title, "status": track.status, "level": track.level, "device": track.device, "summary": track.summary, "lessons": lessons, "projects": projects})
    body = json.dumps(tracks, sort_keys=True, separators=(",", ":"))
    return {"version": f"{content_version}-{hashlib.sha1(body.encode()).hexdigest()[:8]}", "tracks": tracks}


# Writes the public course file (compact JSON). Returns the file's version.
def write_course_file(content_version=None, path=COURSE_FILE):
    course = build_course_file(content_version)
    path.write_text(json.dumps(course, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return course["version"]


# After the course file is written: draws the poster picture of every new or changed lesson (tools/make_posters.py, which needs Chrome, ffmpeg and a built website).
# It never stops the seed: when something is missing it only says what to do. Returns the lines to print.
def make_posters_note(script=Path(__file__).resolve().parent.parent / "tools" / "make_posters.py"):
    import subprocess
    import sys
    try:
        done = subprocess.run([sys.executable, str(script)], capture_output=True, text=True, timeout=900)
    except Exception as err:  # a missing script, a timeout... the seed itself is already done
        return [f"Posters were not drawn ({type(err).__name__}). Run later: python tools/make_posters.py"]
    return [line for line in (done.stdout + done.stderr).splitlines() if line.strip()]


# Prints what seed() did, then re-reads the database to prove it holds the lessons (not just what we tried to write)
def print_report(result):
    print(f'content.json version {result["version"]}')
    title = None
    for track, module, report, ready in result["summary"]:
        if track != title:
            title = track
            print(f"\n{track}")
        print(f'  Module {module.get("order", "?")}: {len(module["lessons"])} lessons, {ready} ready'
              f'  (new {report.count("new")}, updated {report.count("updated")}, unchanged {report.count("same")})')
    with SessionLocal() as db:
        lessons = db.query(Chapter).order_by(Chapter.position).all()
        progress_rows = db.query(ChapterProgress).count()
    with_video = [c.code for c in lessons if c.video_url]
    print(f"\nIn the database now: {len(lessons)} lessons, {len(with_video)} with a video: " + ", ".join(with_video))
    print(f"Learner progress rows: {progress_rows} (never touched by the seed).")
    for warning in result["warnings"]:
        print("WARNING:", warning)


if __name__ == "__main__":
    try:
        result = seed()
    except OperationalError:
        raise SystemExit("Could not reach the database. Check your internet, then run python seed.py again. Nothing was changed.")
    print_report(result)
    print(f"Public course file written: {COURSE_FILE.relative_to(COURSE_FILE.parents[2])} (version {write_course_file(result['version'])}). Commit it with your other changes so the website serves it.")
    print("\nLesson posters (the picture shown before a video plays):")
    for line in make_posters_note():
        print(" ", line)
    print("\nSeed done. If the backend is already running, wait up to a minute (it keeps a short memory of the course) or restart it.")
