import json
from pathlib import Path

from database import Chapter, Project, QuizQuestion, SessionLocal, Track, clear_static, create_tables


# Finds a row by "lookup" (or makes it), then sets its fields. Safe to run many times.
def upsert(db, model, lookup, values):
    row = db.query(model).filter_by(**lookup).first() or model(**lookup)
    for key, value in values.items():
        setattr(row, key, value)
    db.add(row)
    db.flush()
    return row


# Saves a list of quiz questions (from content.json) for a chapter, or for the final quiz
def save_quiz(db, track_id, chapter_id, questions):
    for i, q in enumerate(questions, start=1):
        upsert(db, QuizQuestion, {"track_id": track_id, "chapter_id": chapter_id, "position": i},
               {"question": q["question"], "options": q["options"], "correct": q["answer"], "explanation": q.get("explanation", "")})


# Loads backend/content.json into the database. Run it again after you change the file.
def seed():
    create_tables()
    content = json.loads((Path(__file__).parent / "content.json").read_text(encoding="utf-8"))
    with SessionLocal() as db:
        for t in content["tracks"]:
            fields = {k: t.get(k, "") for k in ("title", "status", "level", "device", "summary")}
            upsert(db, Track, {"id": t["slug"]}, {**fields, "rules": t.get("certificate_rules", {})})

            position = 0
            for module in t.get("modules", []):
                for lesson in module["lessons"]:
                    position += 1
                    chapter = upsert(db, Chapter, {"code": lesson["id"]}, {
                        "track_id": t["slug"], "module": module["title"], "position": position, "title": lesson["title"],
                        "video_url": lesson["video_url"], "duration_min": lesson["duration_min"], "practice_task": lesson["practice_task"],
                        "transcript": lesson.get("transcript", ""), "video_url_low": lesson.get("video_url_low", ""), "captions_url": lesson.get("captions_url", "")})
                    save_quiz(db, t["slug"], chapter.id, lesson["quiz"])

            for p in t.get("projects", []):
                upsert(db, Project, {"track_id": t["slug"], "position": p["order"]}, {
                    "title": p["title"], "brief": p["brief"], "suggested_data": p.get("suggested_data", ""), "milestones": p["milestones"],
                    "unlock_after": p["unlocks_after"], "pass_percent": p.get("pass_percent"), "marking": p.get("marking")})
            save_quiz(db, t["slug"], None, t.get("final_quiz", []))
        db.commit()
    clear_static()


if __name__ == "__main__":
    seed()
    print("Seed done.")
