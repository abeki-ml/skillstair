from contextlib import asynccontextmanager
from datetime import date, timedelta
from math import ceil

import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import Chapter, ChapterProgress, Profile, QuizAttempt, QuizQuestion, Track, create_tables, get_db, settings


# Runs once when the server starts: make sure the tables exist
@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    yield


app = FastAPI(lifespan=lifespan)

# Only our own website may call this API from a browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Supabase publishes its public keys here; we use them to check login tokens
jwks = jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")


# ---------- Login ----------


# Checks the login token sent by the website and returns what it says about the user
def read_token(request: Request):
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise HTTPException(401, "Please sign in.")
    token = header[7:]
    try:
        key = jwks.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["ES256", "RS256"], audience="authenticated")
    except jwt.PyJWTError:
        raise HTTPException(401, "Your login is not valid. Please sign in again.")


# Every private route uses this: finds (or creates) the profile of the logged-in user
def current_user(claims: dict = Depends(read_token), db: Session = Depends(get_db)):
    profile = db.get(Profile, claims["sub"])
    if not profile:
        name = (claims.get("user_metadata") or {}).get("full_name", "")
        profile = Profile(id=claims["sub"], full_name=name)
        db.add(profile)
        db.commit()
    return profile


# Admin routes use this: only admins pass
def admin_user(user: Profile = Depends(current_user)):
    if not user.is_admin:
        raise HTTPException(403, "Admins only.")
    return user


# ---------- Basics ----------


# Tells hosting services the server is alive
@app.get("/api/health")
def health():
    return {"status": "ok"}


# All tracks (shown on the Choose track screen)
@app.get("/api/tracks")
def list_tracks(db: Session = Depends(get_db)):
    tracks = db.query(Track).order_by(Track.status, Track.title).all()
    return [{c: getattr(t, c) for c in ("id", "title", "status", "level", "device", "summary")} for t in tracks]


# ---------- Me ----------


class ProfileIn(BaseModel):
    full_name: str | None = None
    portfolio_public: bool | None = None


class TrackIn(BaseModel):
    track_id: str


# The profile as the website needs it
def profile_json(user: Profile):
    return {"id": user.id, "full_name": user.full_name, "track_id": user.track_id, "is_admin": user.is_admin, "portfolio_public": user.portfolio_public}


# Who am I?
@app.get("/api/me")
def get_me(user: Profile = Depends(current_user)):
    return profile_json(user)


# Change my name or turn my public portfolio on or off
@app.put("/api/me")
def update_me(body: ProfileIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if body.full_name is not None:
        user.full_name = body.full_name.strip()[:100]
    if body.portfolio_public is not None:
        user.portfolio_public = body.portfolio_public
    db.commit()
    return profile_json(user)


# Choose the track to learn (only tracks that are open)
@app.put("/api/me/track")
def choose_track(body: TrackIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    track = db.get(Track, body.track_id)
    if not track:
        raise HTTPException(404, "We could not find that track.")
    if track.status != "active":
        raise HTTPException(400, "This track is coming soon. Please choose another one.")
    user.track_id = track.id
    db.commit()
    return profile_json(user)


# ---------- Learning ----------


class AnswerIn(BaseModel):
    question_id: int
    chosen: int


# The learner's chapters in order, the ids they finished, and which ones they may open
def chapter_state(db: Session, user: Profile):
    chapters = db.query(Chapter).filter_by(track_id=user.track_id).order_by(Chapter.position).all()
    done = {row.chapter_id for row in db.query(ChapterProgress).filter_by(user_id=user.id)}
    # Learners go in order. Admins may open every chapter.
    open_ids = {c.id for i, c in enumerate(chapters) if user.is_admin or i == 0 or chapters[i - 1].id in done}
    return chapters, done, open_ids


# The days the learner finished a chapter
def study_days(db: Session, user: Profile):
    rows = db.query(ChapterProgress).filter_by(user_id=user.id).all()
    return {row.completed_at.date() for row in rows}


# Days in a row (counting back from today or yesterday)
def streak_of(days: set):
    day = date.today() if date.today() in days else date.today() - timedelta(days=1)
    count = 0
    while day in days:
        count += 1
        day -= timedelta(days=1)
    return count


# The learning path: progress, next chapter, streak and the modules
@app.get("/api/learn")
def learn(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if not user.track_id:
        return {"track": None}
    track = db.get(Track, user.track_id)
    chapters, done, open_ids = chapter_state(db, user)
    days = study_days(db, user)
    monday = date.today() - timedelta(days=date.today().weekday())
    nxt = next((c for c in chapters if c.id not in done), None)

    steps = []
    for c in chapters:
        if not steps or steps[-1]["title"] != c.module:
            steps.append({"kind": "module", "title": c.module, "chapters": []})
        steps[-1]["chapters"].append(
            {"id": c.id, "title": c.title, "position": c.position, "done": c.id in done, "open": c.id in open_ids, "duration_min": c.duration_min})
    for step in steps:
        step["done"] = sum(c["done"] for c in step["chapters"])
        step["total"] = len(step["chapters"])
        step["status"] = "done" if step["done"] == step["total"] else "current" if nxt and any(c["id"] == nxt.id for c in step["chapters"]) else "locked"

    return {
        "track": {"id": track.id, "title": track.title},
        "done": len(done), "total": len(chapters),
        "needed": ceil(len(chapters) * track.rules.get("chapters_done_percent", 80) / 100),
        "percent": round(len(done) / len(chapters) * 100) if chapters else 0,
        "streak": streak_of(days),
        "week": [monday + timedelta(days=i) in days for i in range(5)],
        "next": {"id": nxt.id, "title": nxt.title, "module": nxt.module, "position": nxt.position} if nxt else None,
        "steps": steps,
    }


# Finds a chapter of the learner's track that they are allowed to open
def open_chapter(db: Session, user: Profile, chapter_id: int):
    chapters, done, open_ids = chapter_state(db, user)
    chapter = next((c for c in chapters if c.id == chapter_id), None)
    if not chapter:
        raise HTTPException(404, "We could not find that chapter.")
    if chapter.id not in open_ids:
        raise HTTPException(403, "Finish the chapter before this one first.")
    return chapter, chapters, done


# One chapter: video, practice task and quick check (answers are shown only after you answer)
@app.get("/api/chapters/{chapter_id}")
def get_chapter(chapter_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, chapters, done = open_chapter(db, user, chapter_id)
    attempt = db.query(QuizAttempt).filter_by(user_id=user.id, chapter_id=chapter.id).first()
    saved = attempt.answers if attempt else {}
    questions = []
    for q in db.query(QuizQuestion).filter_by(chapter_id=chapter.id).order_by(QuizQuestion.position):
        chosen = saved.get(str(q.id))
        questions.append({"id": q.id, "question": q.question, "options": q.options, "chosen": chosen,
                          "correct_index": q.correct if chosen is not None else None, "explanation": q.explanation if chosen is not None else None})
    after = [c for c in chapters if c.position == chapter.position + 1]
    return {"id": chapter.id, "title": chapter.title, "module": chapter.module, "position": chapter.position, "total": len(chapters),
            "video_url": chapter.video_url, "duration_min": chapter.duration_min, "practice_task": chapter.practice_task,
            "done": chapter.id in done, "questions": questions, "next_id": after[0].id if after else None}


# Saves one quick-check answer and says if it was right
@app.post("/api/chapters/{chapter_id}/answer")
def answer(chapter_id: int, body: AnswerIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, _, _ = open_chapter(db, user, chapter_id)
    question = db.get(QuizQuestion, body.question_id)
    if not question or question.chapter_id != chapter.id or not 0 <= body.chosen < len(question.options):
        raise HTTPException(400, "That answer does not match this question.")
    attempt = db.query(QuizAttempt).filter_by(user_id=user.id, chapter_id=chapter.id).first()
    if not attempt:
        attempt = QuizAttempt(user_id=user.id, track_id=chapter.track_id, chapter_id=chapter.id, answers={})
        db.add(attempt)
    attempt.answers = {**attempt.answers, str(question.id): body.chosen}
    right = sum(db.get(QuizQuestion, int(qid)).correct == pick for qid, pick in attempt.answers.items())
    attempt.score = round(right / db.query(QuizQuestion).filter_by(chapter_id=chapter.id).count() * 100)
    db.commit()
    return {"correct": body.chosen == question.correct, "correct_index": question.correct, "explanation": question.explanation}


# Marks the chapter done (only when the lesson has a video)
@app.post("/api/chapters/{chapter_id}/done")
def mark_done(chapter_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, chapters, done = open_chapter(db, user, chapter_id)
    if not chapter.video_url:
        raise HTTPException(400, "The video for this lesson is coming soon.")
    if chapter.id not in done:
        db.add(ChapterProgress(user_id=user.id, chapter_id=chapter.id))
        db.commit()
    after = [c for c in chapters if c.position == chapter.position + 1]
    return {"done": True, "next_id": after[0].id if after else None}
