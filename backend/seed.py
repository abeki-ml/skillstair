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


# Checks one lesson of content.json and returns a list of friendly warnings (nothing is changed)
def lesson_warnings(lesson):
    warnings = []
    if lesson.get("status") == "ready" and not lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} says "ready" but has no video_url, so learners will see "coming soon".')
    if lesson.get("status") == "ready" and not lesson.get("quiz"):
        warnings.append(f'{lesson["id"]} says "ready" but has no quiz questions.')
    if lesson.get("status") != "ready" and lesson.get("video_url"):
        warnings.append(f'{lesson["id"]} has a video_url but its status is not "ready". The video WILL show to learners (the status word is only a note for you).')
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
            upsert(db, Track, {"id": t["slug"]}, {**fields, "rules": t.get("certificate_rules", {})})

            position = 0
            for module in t.get("modules", []):
                report = []
                for lesson in module["lessons"]:
                    position += 1
                    warnings += lesson_warnings(lesson)
                    chapter = upsert(db, Chapter, {"code": lesson["id"]}, {
                        "track_id": t["slug"], "module": module["title"], "position": position, "title": lesson["title"],
                        "video_url": lesson["video_url"], "duration_min": lesson["duration_min"], "practice_task": lesson["practice_task"],
                        "transcript": lesson.get("transcript", ""), "video_url_low": lesson.get("video_url_low", ""), "captions_url": lesson.get("captions_url", "")}, report)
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
    print("\nSeed done. If the backend is already running, wait up to a minute (it keeps a short memory of the course) or restart it.")
