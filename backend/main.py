from collections import Counter
from contextlib import asynccontextmanager
from contextvars import ContextVar
import io
import re
import secrets
import time
import unicodedata
from urllib.parse import quote
from datetime import date, datetime, timedelta, timezone
from math import ceil
from typing import Annotated, Literal

import ai
import httpx
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import StreamingResponse
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, or_, text
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

from database import ENV_FILE, AdminActivity, AiLimitHit, Announcement, AnnouncementDismissal, Certificate, Chapter, ChapterProgress, ChatMessage, Cv, Opportunity, Portfolio, PortfolioSlug, Profile, Project, ProjectProgress, QuizAttempt, QuizQuestion, SavedOpportunity, SessionLocal, Track, TrackInterest, clear_static, create_tables, get_db, now, settings, static


# Runs once when the server starts: make sure the tables exist, and say in the log whether the settings file and the AI are ready
@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    print(f"Settings file: {ENV_FILE} ({'found' if ENV_FILE.exists() else 'NOT FOUND'}). AI: {'ready, model ' + settings.groq_model if ai.ai_ready() else 'NOT set up, empty: ' + ', '.join(ai.ai_missing())}.")
    yield


app = FastAPI(lifespan=lifespan)

# The website addresses allowed to call this API, from the ALLOWED_ORIGINS setting (separated by commas, like "https://skillstair.pages.dev,http://localhost:5173").
# Spaces and a slash at the end of an address are ignored, because a browser never sends that slash.
def read_allowed_origins(text: str):
    return [address.strip().rstrip("/") for address in text.split(",") if address.strip()]


# Only our own website may call this API from a browser. max_age: the browser may remember the "yes you may" answer for 2 hours, so it asks less often.
app.add_middleware(
    CORSMiddleware,
    allow_origins=read_allowed_origins(settings.allowed_origins),
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=7200,
)

# Answers are sent compressed (gzip), which makes them much smaller on slow internet
app.add_middleware(GZipMiddleware, minimum_size=500)

# "View as learner" (for admins). The website sends the header "X-View-As: learner" and this request then treats the admin like a normal learner:
# the lesson locks apply, project locks apply, and the admin routes are refused. The header can only TAKE AWAY power, it can never give any.
viewing_as_learner: ContextVar[bool] = ContextVar("viewing_as_learner", default=False)


# "Test mode" (for admins). The website sends the header "X-Test-Mode: on" or "complete". current_user only listens to it for an admin.
# In Test mode NOTHING about progress is written to the database: quizzes and lessons are marked but not saved, and "complete" only SHOWS
# everything as finished. So turning it off (or "Reset my test progress") leaves the admin's real progress exactly as it was.
test_header: ContextVar[str] = ContextVar("test_header", default="")


@app.middleware("http")
async def read_view_as(request: Request, call_next):
    viewing_as_learner.set(request.headers.get("X-View-As", "").lower() == "learner")
    test_header.set(request.headers.get("X-Test-Mode", "").lower())
    return await call_next(request)


# ---------- Speed: cache headers and a response time report ----------

# How the browser and the CDN may keep an answer. Things everybody sees the same (the track list, the first page's samples, certificate checks) may be kept for a minute.
# Everything personal is "private, no-store": no shared cache ever keeps it, and the browser does not keep a copy either.
PUBLIC_CACHE = "public, max-age=60, s-maxage=60, stale-while-revalidate=300"
PRIVATE_CACHE = "private, no-store"


# The Cache-Control words for a request
def cache_control_for(method: str, path: str):
    public = path.startswith(("/api/public/", "/api/verify/")) or path == "/api/tracks"
    return PUBLIC_CACHE if method == "GET" and public else PRIVATE_CACHE


# How long each kind of request took: "GET /api/learn" -> [how many, total milliseconds, slowest]. Lives in memory (one number set for each running server), reset at restart.
response_times: dict = {}


# Times every API request, and puts the Cache-Control header on its answer
@app.middleware("http")
async def time_and_cache(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        if "cache-control" not in response.headers:
            response.headers["Cache-Control"] = cache_control_for(request.method, request.url.path)
        route = request.scope.get("route")
        key = f"{request.method} {route.path if route else request.url.path}"
        millis = (time.perf_counter() - started) * 1000
        count, total, slowest = response_times.get(key, (0, 0.0, 0.0))
        response_times[key] = (count + 1, total + millis, max(slowest, millis))
    return response


# True when this person may act as an admin right now (an admin who switched to "View as learner" may not)
def is_admin_now(user: Profile):
    return bool(user.is_admin) and not viewing_as_learner.get()


# Supabase publishes its public keys here; we use them to check login tokens
jwks = jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")


# ---------- Login ----------


# This request's Test mode for this person: "" (off, always for learners), "on" or "complete" (set by current_user)
def test_mode_of(user: Profile):
    return getattr(user, "test_mode", "")


# Checks the login token sent by the website and returns what it says about the user
def read_token(request: Request):
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise HTTPException(401, "Please sign in first.")
    token = header[7:]
    try:
        key = jwks.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["ES256", "RS256"], audience="authenticated")
    except jwt.PyJWTError:
        raise HTTPException(401, "Your sign-in ran out. Please sign in again.")


# The name and photo a login brings with it. An email sign-up sends "full_name"; Google sends "full_name" or "name" and "avatar_url" or "picture".
# The photo must be a web address (https) and not too long; anything else is ignored.
def identity_of(claims: dict):
    meta = claims.get("user_metadata") or {}
    name = str(meta.get("full_name") or meta.get("name") or "").strip()[:120]
    photo = str(meta.get("avatar_url") or meta.get("picture") or "")
    return name, photo if photo.startswith("https://") and len(photo) <= 500 else ""


# True when this login came from Google (Supabase writes how the learner signed in in "amr") in the last 5 minutes
def just_signed_in_with_google(claims: dict):
    return any(step.get("method") == "oauth" and time.time() - float(step.get("timestamp") or 0) < 300 for step in claims.get("amr") or [] if isinstance(step, dict))


# Every private route uses this: finds (or creates) the profile of the logged-in user.
# A new profile takes the name and photo from the login (this is how a Google name and photo arrive). An existing profile only fills an EMPTY name, and an empty photo
# only right after a Google sign-in (so a learner who removed their photo does not get it back later).
def current_user(claims: dict = Depends(read_token), db: Session = Depends(get_db)):
    profile = db.get(Profile, claims["sub"])
    name, photo = identity_of(claims)
    if not profile:
        profile = Profile(id=claims["sub"], full_name=name, avatar_url=photo)
        db.add(profile)
        try:
            db.commit()
        except IntegrityError:
            # Another request from the same new learner made the profile a moment ago: use that one
            db.rollback()
            profile = db.get(Profile, claims["sub"])
    if profile.disabled:
        raise HTTPException(403, "This account has been paused. Please contact Skillstair if you think this is a mistake.")
    if (name and not profile.full_name) or (photo and not profile.avatar_url and just_signed_in_with_google(claims)):
        profile.full_name = profile.full_name or name
        profile.avatar_url = profile.avatar_url or (photo if just_signed_in_with_google(claims) else "")
        db.commit()
    profile.test_mode = test_header.get() if is_admin_now(profile) and test_header.get() in ("on", "complete") else ""
    return profile


# Admin routes use this: only admins pass
def admin_user(user: Profile = Depends(current_user)):
    if not is_admin_now(user):
        raise HTTPException(403, "Only admins can open this." if not user.is_admin else "Only admins can open this. You're viewing as a learner, so switch back in your profile menu.")
    return user


# ---------- Basics ----------


# Tells hosting services the server is alive, and whether the AI is set up (never the key itself)
@app.get("/api/health")
def health():
    return {"status": "ok", "ai_configured": ai.ai_ready(), "ai_model": settings.groq_model, "ai_missing": ai.ai_missing()}


# Admin only: the average and slowest answer time of each kind of request since the server started (slowest average first)
@app.get("/api/health/speed")
def speed_report(user: Profile = Depends(admin_user)):
    rows = [{"endpoint": key, "calls": count, "average_ms": round(total / count, 1), "slowest_ms": round(slowest, 1)} for key, (count, total, slowest) in response_times.items()]
    return {"endpoints": sorted(rows, key=lambda row: row["average_ms"], reverse=True)}


# All tracks (shown on the Choose track screen), with real numbers from our data: how many lessons, how many minutes in all, and the titles of the projects
@app.get("/api/tracks")
def list_tracks(db: Session = Depends(get_db)):
    def load():
        # The total time is only given when EVERY lesson of the track has a length (otherwise the sum would be too small and untrue)
        lessons = {track_id: (count, int(minutes or 0) if timed == count else 0) for track_id, count, timed, minutes in db.query(Chapter.track_id, func.count(Chapter.id), func.count(Chapter.duration_min), func.sum(Chapter.duration_min)).group_by(Chapter.track_id)}
        modules = dict(db.query(Chapter.track_id, func.count(func.distinct(Chapter.module))).group_by(Chapter.track_id).all())
        videos = dict(db.query(Chapter.track_id, func.count(Chapter.id)).filter(or_(Chapter.video_url != "", Chapter.hls_url != "")).group_by(Chapter.track_id).all())
        projects: dict[str, list[str]] = {}
        for project in db.query(Project).order_by(Project.track_id, Project.position):
            projects.setdefault(project.track_id, []).append(project.title)
        rows = []
        for t in db.query(Track).order_by(Track.status, Track.title):
            row = {c: getattr(t, c) for c in ("id", "title", "status", "level", "device", "summary")}
            row.update({"modules": modules.get(t.id, 0), "videos": videos.get(t.id, 0), "lessons": lessons.get(t.id, (0, 0))[0], "minutes": lessons.get(t.id, (0, 0))[1], "projects": projects.get(t.id, [])})
            rows.append(row)
        return rows
    return static("tracks", load)


# ---------- Me ----------

AVATAR_BUCKET = "avatars"  # the Supabase Storage bucket for profile photos (the website uses the same name)


class ProfileIn(BaseModel):
    full_name: str | None = None
    portfolio_public: bool | None = None
    data_saver: bool | None = None
    goal: str | None = None
    hours_per_week: int | None = None  # 0 clears it
    avatar_url: str | None = None  # the photo address ('' removes the photo)


class TrackIn(BaseModel):
    track_id: str


# The profile as the website needs it
def profile_json(user: Profile):
    return {"id": user.id, "full_name": user.full_name, "track_id": user.track_id, "is_admin": is_admin_now(user), "admin_account": bool(user.is_admin), "portfolio_public": user.portfolio_public,
            "data_saver": user.data_saver, "goal": user.goal, "hours_per_week": user.hours_per_week, "avatar_url": user.avatar_url,
            "created_at": user.created_at.isoformat() if user.created_at else None, "test_mode": test_mode_of(user)}


# Who am I?
@app.get("/api/me")
def get_me(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return {**profile_json(user), "notify_tracks": notify_tracks(db, user)}


# Change my name, my settings (data saver, goal, study hours) or turn my public portfolio on or off
@app.put("/api/me")
def update_me(body: ProfileIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if body.full_name is not None:
        name = " ".join(body.full_name.split())
        if not 2 <= len(name) <= 60:
            raise HTTPException(400, "Your name needs 2 to 60 characters.")
        # The certificate and its public check page print this name, so it stays as it was when the certificate was issued
        if name != user.full_name and db.query(Certificate).filter_by(user_id=user.id).first():
            raise HTTPException(400, "Your name is printed on your certificate, so it can't be changed here. Contact Skillstair if it is wrong.")
        user.full_name = name
    if body.portfolio_public is not None:
        user.portfolio_public = body.portfolio_public
    if body.data_saver is not None:
        user.data_saver = body.data_saver
    if body.goal is not None:
        user.goal = body.goal.strip()[:300]
    if body.avatar_url is not None:
        # Only a photo inside the learner's own folder of the avatars bucket is accepted (or "" to remove it)
        own_folder = f"{settings.supabase_url.rstrip('/')}/storage/v1/object/public/{AVATAR_BUCKET}/{user.id}/"
        if body.avatar_url and (not body.avatar_url.startswith(own_folder) or ".." in body.avatar_url or len(body.avatar_url) > 500):
            raise HTTPException(400, "We can't use that photo address.")
        user.avatar_url = body.avatar_url
    if body.hours_per_week is not None:
        if not 0 <= body.hours_per_week <= 168:
            raise HTTPException(400, "Study hours per week should be between 0 and 168.")
        user.hours_per_week = body.hours_per_week or None
    db.commit()
    return profile_json(user)


# The ids of the coming-soon tracks this learner asked to hear about
def notify_tracks(db: Session, user: Profile):
    return [row.track_id for row in db.query(TrackInterest).filter(TrackInterest.user_id == user.id).order_by(TrackInterest.created_at)]


# "Notify me when it's ready" on a track that is coming soon. Saved once for each learner and track; tapping again changes nothing.
@app.post("/api/tracks/{track_id}/notify")
def notify_me(track_id: str, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    track = db.get(Track, track_id)
    if not track:
        raise HTTPException(404, "Hmm, we can't find that track.")
    if track.status == "active":
        raise HTTPException(400, "This track is open already. You can start it now.")
    if db.query(TrackInterest).filter(TrackInterest.user_id == user.id, TrackInterest.track_id == track_id).first():
        return {"saved": True, "already": True}
    db.add(TrackInterest(user_id=user.id, track_id=track_id))
    try:
        db.commit()
    except IntegrityError:
        # Two taps arrived together: the other one saved it first, which is fine
        db.rollback()
        return {"saved": True, "already": True}
    return {"saved": True, "already": False}


# Admin: how many learners asked to be told when each track is ready
@app.get("/api/admin/interest")
def track_interest(user: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    counts = {track_id: count for track_id, count in db.query(TrackInterest.track_id, func.count(TrackInterest.id)).group_by(TrackInterest.track_id)}
    tracks = db.query(Track).filter(Track.status != "active").all()
    rows = [{"track_id": t.id, "title": t.title, "count": counts.get(t.id, 0)} for t in tracks]
    return sorted(rows, key=lambda row: (-row["count"], row["title"]))


# Choose the track to learn (only tracks that are open)
@app.put("/api/me/track")
def choose_track(body: TrackIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    track = db.get(Track, body.track_id)
    if not track:
        raise HTTPException(404, "Hmm, we can't find that track.")
    if track.status != "active":
        raise HTTPException(400, "This track is coming soon. Pick another one for now.")
    user.track_id = track.id
    db.commit()
    return profile_json(user)


# ---------- Learning ----------


class QuizIn(BaseModel):
    answers: dict[int, int]  # question id -> the option the learner picked


# Rows read from the database for course content are detached, so they can be kept in memory and shared between requests
def detach(db: Session, rows):
    for row in rows:
        db.expunge(row)
    return rows


# The chapters of a track in order (kept in memory)
def track_chapters(db: Session, track_id: str | None):
    return static(("chapters", track_id), lambda: detach(db, db.query(Chapter).filter_by(track_id=track_id).order_by(Chapter.position).all()))


# One track (kept in memory)
def get_track(db: Session, track_id: str | None):
    if not track_id:
        return None
    found = static(("track", track_id), lambda: detach(db, [t for t in [db.get(Track, track_id)] if t]))
    return found[0] if found else None


# The projects of a track in order (kept in memory)
def track_projects(db: Session, track_id: str | None):
    return static(("projects", track_id), lambda: detach(db, db.query(Project).filter_by(track_id=track_id).order_by(Project.position).all()))


# The quiz questions of one chapter in order (kept in memory)
def chapter_questions(db: Session, chapter_id: int):
    return static(("questions", chapter_id), lambda: detach(db, db.query(QuizQuestion).filter_by(chapter_id=chapter_id).order_by(QuizQuestion.position).all()))


# The ids of the chapters that have a quick check (kept in memory)
def quiz_chapter_ids(db: Session):
    return static("quiz-chapters", lambda: {row[0] for row in db.query(QuizQuestion.chapter_id).filter(QuizQuestion.chapter_id.isnot(None)).distinct()})


# The learner's finished-chapter rows. Read once per request and then reused (db.info lives as long as the request).
def my_progress(db: Session, user: Profile):
    key = ("progress", user.id)
    if test_mode_of(user) == "complete":
        # Pretend rows for every lesson. They are never added to the database.
        return [ChapterProgress(user_id=user.id, chapter_id=c.id, completed_at=now()) for c in track_chapters(db, user.track_id)]
    if key not in db.info:
        db.info[key] = db.query(ChapterProgress).filter_by(user_id=user.id).all()
    return db.info[key]


# The learner's project work as {project id: {milestone: row}}. Read once per request and then reused.
def my_project_rows(db: Session, user: Profile):
    key = ("project-rows", user.id)
    if test_mode_of(user) == "complete":
        # Pretend every milestone is done and reviewed with full marks. They are never added to the database.
        return {p.id: {i: ProjectProgress(user_id=user.id, project_id=p.id, milestone=i, status="reviewed" if i == len(p.milestones) - 1 else "done",
                                          submission="Test mode example", score=100) for i in range(len(p.milestones))} for p in track_projects(db, user.track_id)}
    if key not in db.info:
        rows: dict = {}
        for r in db.query(ProjectProgress).filter_by(user_id=user.id):
            rows.setdefault(r.project_id, {})[r.milestone] = r
        db.info[key] = rows
    return db.info[key]


# The learner's chapters in order, the ids they finished, and which ones they may open
def chapter_state(db: Session, user: Profile):
    chapters = track_chapters(db, user.track_id)
    done = {row.chapter_id for row in my_progress(db, user)}
    return chapters, done, open_ids_of(db, user, chapters, done)


# Learners go in order: a chapter opens when the one before it is done, and after a project lesson the project must be sent too (approval is not needed).
# A chapter with no video and no quick check yet has nothing to finish, so it does not hold the next one back.
# A finished chapter always stays open. Admins may open every chapter (unless they chose "View as learner").
def open_ids_of(db: Session, user: Profile, chapters: list, done: set):
    if is_admin_now(user):
        return {c.id for c in chapters}
    waiting = waiting_on_project(db, user, chapters, done)
    open_ids: set = set()
    before = None  # the chapter before this one
    for c in chapters:
        passed = before is None or before.id in done or (before.id in open_ids and nothing_to_finish(db, before))
        if c.id in done or (passed and c.id not in waiting):
            open_ids.add(c.id)
        before = c
    return open_ids


# True when a chapter has no video and no quick check yet
def nothing_to_finish(db: Session, chapter: Chapter):
    return not has_video(chapter) and chapter.id not in quiz_chapter_ids(db)


# The lessons that wait for a project to be sent: {chapter id: the project}. It is the lesson right after the project's lesson.
# The capstone never holds lessons back (it is only needed for the certificate).
def waiting_on_project(db: Session, user: Profile, chapters: list, done: set):
    waiting: dict = {}
    if is_admin_now(user):
        return waiting
    for project in track_projects(db, user.track_id):
        if project.marking is not None or was_sent(final_row(db, user, project)):
            continue
        at = next((i for i, c in enumerate(chapters) if c.code == project.unlock_after), None)
        if at is not None and chapters[at].id not in done and nothing_to_finish(db, chapters[at]):
            continue  # the project lesson cannot be finished yet, so its project cannot be sent yet either
        if at is not None and at + 1 < len(chapters) and chapters[at + 1].id not in done:
            waiting[chapters[at + 1].id] = project
    return waiting


# The learner's row for the LAST milestone of a project (the one that is sent for review), or None
def final_row(db: Session, user: Profile, project: Project):
    return my_project_rows(db, user).get(project.id, {}).get(len(project.milestones) - 1)


# True when the project has been sent for review at least once
def was_sent(row: ProjectProgress | None):
    return bool(row) and row.status in ("submitted", "reviewed", "rejected")


# True when an admin approved it (the capstone also needs its pass mark)
def is_approved(row: ProjectProgress | None, project: Project):
    return bool(row) and row.status == "reviewed" and (not project.pass_percent or (row.score or 0) >= project.pass_percent)


# How many times the project has been sent (rows saved before attempts were counted were sent once)
def tries_used(row: ProjectProgress | None):
    return max(row.attempts or 0, 1) if was_sent(row) else 0


# Progress in whole percent: done / total x 100, with .5 rounded up (the same as JavaScript Math.round)
def percent_of(done: int, total: int):
    return (done * 200 + total) // (total * 2) if total else 0


# True when the lesson has a video to watch (without one the website shows the Skillstair poster in its place)
def has_video(chapter: Chapter):
    return bool(chapter.video_url or chapter.hls_url)


# How many lessons the learner has finished in every track they have studied: {track id: number}. The Tracks page shows it.
def done_by_track(db: Session, user: Profile):
    track_of = static("chapter-tracks", lambda: {chapter_id: track_id for chapter_id, track_id in db.query(Chapter.id, Chapter.track_id)})
    return dict(Counter(track_of[row.chapter_id] for row in my_progress(db, user) if row.chapter_id in track_of))


# "Module 2 · Lesson 3" for every lesson of a track: {chapter id: (module number, lesson number in that module)}. Modules are counted in the order they appear.
def numbers_of(chapters: list):
    numbers: dict = {}
    module_number, lesson_number, last = 0, 0, None
    for c in chapters:
        if c.module != last:
            module_number, lesson_number, last = module_number + 1, 0, c.module
        lesson_number += 1
        numbers[c.id] = (module_number, lesson_number)
    return numbers


# The course outline for the lesson page: progress, and the lessons grouped by module with their state (done, open or locked)
def outline_of(db: Session, chapters: list, done: set, open_ids: set, waiting: dict):
    with_quiz = quiz_chapter_ids(db)
    mine = done & {c.id for c in chapters}
    numbers = numbers_of(chapters)
    modules = []
    for c in chapters:
        if not modules or modules[-1]["title"] != c.module:
            modules.append({"title": c.module, "number": numbers[c.id][0], "lessons": []})
        state = "done" if c.id in done else "open" if c.id in open_ids else "locked"
        modules[-1]["lessons"].append({"id": c.id, "title": c.title, "position": c.position, "minutes": c.duration_min, "ready": has_video(c), "has_quiz": c.id in with_quiz, "state": state, "project_first": waiting[c.id].title if c.id in waiting else "",
                                       "module_number": numbers[c.id][0], "lesson_number": numbers[c.id][1]})
    for module in modules:
        module["done"] = sum(lesson["state"] == "done" for lesson in module["lessons"])
        module["complete"] = module["done"] == len(module["lessons"])
    return {"done": len(mine), "total": len(chapters), "percent": percent_of(len(mine), len(chapters)), "modules": modules}


# What a lesson just finished means: did it complete its module, or the whole course? (used for the celebrations)
def finished_flags(chapters: list, chapter: Chapter, done_now: set):
    module_ids = {c.id for c in chapters if c.module == chapter.module}
    return {"module_done": module_ids <= done_now, "module": chapter.module, "course_done": {c.id for c in chapters} <= done_now}


# The days the learner finished a chapter
def study_days(db: Session, user: Profile):
    return {row.completed_at.date() for row in my_progress(db, user)}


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
    track = get_track(db, user.track_id)
    chapters, done, open_ids = chapter_state(db, user)
    mine = done & {c.id for c in chapters}  # finished lessons of THIS track only
    days = study_days(db, user)
    monday = date.today() - timedelta(days=date.today().weekday())
    nxt = next((c for c in chapters if c.id not in done), None)
    waiting = waiting_on_project(db, user, chapters, done)
    blocker = waiting.get(nxt.id) if nxt else None

    numbers = numbers_of(chapters)
    steps = []
    for c in chapters:
        if not steps or steps[-1]["title"] != c.module:
            steps.append({"kind": "module", "title": c.module, "chapters": []})
        steps[-1]["chapters"].append(
            {"id": c.id, "title": c.title, "position": c.position, "done": c.id in done, "open": c.id in open_ids, "ready": has_video(c), "duration_min": c.duration_min,
             "module_number": numbers[c.id][0], "lesson_number": numbers[c.id][1], "project_first": waiting[c.id].title if c.id in waiting else ""})
    # Each project sits after the module that holds its unlock chapter
    for project in track_projects(db, user.track_id):
        code_module = next((c.module for c in chapters if c.code == project.unlock_after), None)
        at = max((i for i, st in enumerate(steps) if st["title"] == code_module), default=len(steps) - 1)
        steps.insert(at + 1, {"kind": "project", **project_summary(db, user, project, chapters, done)})
    for step in [st for st in steps if st["kind"] == "module"]:
        step["done"] = sum(c["done"] for c in step["chapters"])
        step["total"] = len(step["chapters"])
        step["status"] = "done" if step["done"] == step["total"] else "current" if nxt and any(c["id"] == nxt.id for c in step["chapters"]) else "locked"

    return {
        "track": {"id": track.id, "title": track.title},
        "done_by_track": done_by_track(db, user),
        "done": len(mine), "total": len(chapters),
        "needed": ceil(len(chapters) * track.rules.get("chapters_done_percent", 80) / 100),
        "percent": percent_of(len(mine), len(chapters)),
        "streak": streak_of(days),
        "studied_today": date.today() in days,
        "week": [monday + timedelta(days=i) in days for i in range(5)],
        "next": {"id": nxt.id, "title": nxt.title, "module": nxt.module, "position": nxt.position, "ready": has_video(nxt), "duration_min": nxt.duration_min,
                 "module_number": numbers[nxt.id][0], "lesson_number": numbers[nxt.id][1],
                 "project": {"id": blocker.id, "title": blocker.title} if blocker else None} if nxt else None,
        "steps": steps,
    }


# Finds a chapter of the learner's track that they are allowed to open
def open_chapter(db: Session, user: Profile, chapter_id: int):
    chapters, done, open_ids = chapter_state(db, user)
    chapter = next((c for c in chapters if c.id == chapter_id), None)
    if not chapter:
        raise HTTPException(404, "Hmm, we can't find that lesson.")
    if chapter.id not in open_ids:
        project = waiting_on_project(db, user, chapters, done).get(chapter.id)
        if project and chapters[chapters.index(chapter) - 1].id in done:
            raise HTTPException(403, f"Send your project \"{project.title}\" first. Then this lesson opens.")
        raise HTTPException(403, "Pass the quick check on the lesson before this one first. Then this one opens.")
    return chapter, chapters, done


# The quick check pass mark: 2 right out of 3 (for any number of questions, two thirds rounded up)
def pass_mark(total: int):
    return ceil(total * 2 / 3)


# A quick check shows this many questions. A lesson may have more: the learner's device picks which ones, and picks again on every try.
QUICK_CHECK_SIZE = 3


# Returns the questions this learner was shown (the ones they answered). Stops when the answers are not exactly `size` real questions of this quiz.
def answered_questions(questions: list, answers: dict[int, int], size: int):
    shown = [q for q in questions if q.id in answers]
    if len(shown) != size or len(answers) != size or any(not 0 <= answers[q.id] < len(q.options) for q in shown):
        raise HTTPException(400, "Answer every question first, then check.")
    return shown


# The questions of one chapter, with the learner's last answers (the right answers show only after an attempt)
def quiz_for(db: Session, user: Profile, chapter: Chapter):
    attempt = db.query(QuizAttempt).filter_by(user_id=user.id, chapter_id=chapter.id).first()
    return review_of(chapter_questions(db, chapter.id), attempt.answers if attempt else {})


# ALL the questions of a quick check (the device picks from them), and the score. Only the questions answered in the last try carry the answer and the explanation.
def review_of(questions: list, saved: dict):
    size = min(QUICK_CHECK_SIZE, len(questions))
    shown = [q for q in questions if str(q.id) in saved]
    if not size or len(shown) != size:
        shown = []  # not tried yet
    tried = {q.id for q in shown}
    review = [{"id": q.id, "question": q.question, "options": q.options, "chosen": saved[str(q.id)] if q.id in tried else None,
               "correct_index": q.correct if q.id in tried else None, "explanation": q.explanation if q.id in tried else None} for q in questions]
    right = sum(q.correct == saved[str(q.id)] for q in shown) if tried else None
    return review, {"need": pass_mark(size), "right": right, "total": size}


# One chapter: video, quick check (with the last result) and practice task. The transcript is NOT sent to the browser: only Ask Steppy reads it (on the server).
@app.get("/api/chapters/{chapter_id}")
def get_chapter(chapter_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, chapters, done = open_chapter(db, user, chapter_id)
    questions, quiz = quiz_for(db, user, chapter)
    after = [c for c in chapters if c.position == chapter.position + 1]
    before = [c for c in chapters if c.position == chapter.position - 1]
    # The project this lesson leads to (if any), so the page can offer "Start your project"
    project = next((p for p in track_projects(db, chapter.track_id) if p.unlock_after == chapter.code), None)
    row = project and final_row(db, user, project)
    lead = {"id": project.id, "title": project.title, "sent": was_sent(row), "needed": project.marking is None and not is_admin_now(user) and not was_sent(row)} if project else None
    return {"id": chapter.id, "code": chapter.code, "title": chapter.title, "course": get_track(db, chapter.track_id).title, "module": chapter.module, "position": chapter.position, "total": len(chapters),
            "module_number": numbers_of(chapters)[chapter.id][0], "lesson_number": numbers_of(chapters)[chapter.id][1],
            "video_url": chapter.video_url, "video_url_low": chapter.video_url_low, "captions_url": chapter.captions_url, "hls_url": chapter.hls_url, "chapters": chapter.video_chapters or [], "duration_min": chapter.duration_min, "practice_task": chapter.practice_task,
            "done": chapter.id in done, "test_mode": bool(test_mode_of(user)), "questions": questions, "quiz": quiz, "next_id": after[0].id if after else None,
            "previous_id": before[0].id if before else None, "project": lead,
            "outline": outline_of(db, chapters, done, open_ids_of(db, user, chapters, done), waiting_on_project(db, user, chapters, done))}


# "Talk to a mentor": a WhatsApp link with a ready message that names the lesson (the one open, or else the learner's next one) and nothing else about them.
# Signed-in learners only, so the number is never in the website's files. With no number set, the answer is empty and the website shows nothing.
@app.get("/api/mentor")
def mentor(lesson_id: int | None = None, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    number = re.sub(r"\D", "", settings.mentor_whatsapp_number)
    if not number:
        return {}
    lesson = db.get(Chapter, lesson_id) if lesson_id else learn(user, db).get("next")
    title = (lesson["title"] if isinstance(lesson, dict) else lesson.title) if lesson else ""
    message = "Hello, I'd like to talk to a mentor about " + (f'the lesson "{title}" on Skillstair.' if title else "Skillstair.")
    return {"url": f"https://wa.me/{number}?text={quote(message)}", "hours": settings.mentor_hours.strip()}


# Everything the main screens need in ONE answer (so the website makes one request instead of five).
# The keys are the website's own request paths: the website puts each answer in its memory under that path.
@app.get("/api/bootstrap")
def bootstrap(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    path = learn(user, db)
    answers = {"/api/me": profile_json(user), "/api/learn": path, "/api/projects": list_projects(user, db),
               "/api/opportunities?limit=3": list_opportunities(limit=3, user=user, db=db)}
    if path.get("next") and not path["next"]["project"]:
        answers[f"/api/chapters/{path['next']['id']}"] = get_chapter(path["next"]["id"], user, db)
    return answers


# Marks the whole quick check. Retakes are unlimited. Passing is saved, and that opens the next lesson.
@app.post("/api/chapters/{chapter_id}/quiz")
def submit_quiz(chapter_id: int, body: QuizIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, chapters, done = open_chapter(db, user, chapter_id)
    questions = chapter_questions(db, chapter.id)
    if not questions:
        raise HTTPException(400, "This lesson doesn't have a quick check.")
    shown = answered_questions(questions, body.answers, min(QUICK_CHECK_SIZE, len(questions)))
    right = sum(q.correct == body.answers[q.id] for q in shown)
    attempt = db.query(QuizAttempt).filter_by(user_id=user.id, chapter_id=chapter.id).first()
    if not attempt or test_mode_of(user):
        attempt = QuizAttempt(user_id=user.id, track_id=chapter.track_id, chapter_id=chapter.id, answers={})
        if not test_mode_of(user):
            db.add(attempt)
    attempt.answers = {str(qid): chosen for qid, chosen in body.answers.items()}
    attempt.score = round(right / len(shown) * 100)
    passed = right >= pass_mark(len(shown))
    first_pass = passed and chapter.id not in done
    if not test_mode_of(user):
        if first_pass:
            db.add(ChapterProgress(user_id=user.id, chapter_id=chapter.id))
        db.commit()
    review, quiz = review_of(questions, attempt.answers)
    after = [c for c in chapters if c.position == chapter.position + 1]
    flags = finished_flags(chapters, chapter, done | {chapter.id}) if first_pass else {"module_done": False, "course_done": False}
    return {"passed": passed, "first_pass": first_pass, "quiz": quiz, "questions": review, "next_id": after[0].id if after else None, **flags}


# Marks a chapter without a quick check as done (it needs a video). Chapters with a quick check are finished by passing it.
@app.post("/api/chapters/{chapter_id}/done")
def mark_done(chapter_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapter, chapters, done = open_chapter(db, user, chapter_id)
    first_time = chapter.id not in done
    if first_time:
        if chapter_questions(db, chapter.id):
            raise HTTPException(400, "Pass the quick check first. Then you can finish this lesson.")
        if not chapter.video_url:
            raise HTTPException(400, "This lesson has no video to finish yet.")
        if not test_mode_of(user):
            db.add(ChapterProgress(user_id=user.id, chapter_id=chapter.id))
            db.commit()
    after = [c for c in chapters if c.position == chapter.position + 1]
    flags = finished_flags(chapters, chapter, done | {chapter.id}) if first_time else {"module_done": False, "course_done": False}
    return {"done": True, "first_pass": first_time, "next_id": after[0].id if after else None, **flags}


# ---------- Projects and the Project Coach ----------


class SubmissionIn(BaseModel):
    submission: str


class MessageIn(BaseModel):
    message: str


CAPSTONE_TRIES = 3  # how many times the capstone may be sent for review


# Short facts about one project for this learner: status, steps done, score, the reason it was sent back, and whether it can be sent (again)
def project_summary(db: Session, user: Profile, project: Project, chapters: list, done: set):
    rows = my_project_rows(db, user).get(project.id, {})
    last = final_row(db, user, project)
    unlock = next((c for c in chapters if c.code == project.unlock_after), None)
    unlocked = is_admin_now(user) or bool(rows) or (unlock is not None and unlock.id in done)
    if not was_sent(last):
        status = "progress" if rows else "open" if unlocked else "locked"
    elif last.status == "submitted":
        status = "submitted"  # shown as "Pending"
    else:
        status = "reviewed" if is_approved(last, project) else "rejected"  # shown as "Completed" or "Changes needed"
    capstone = project.marking is not None
    left = max(0, CAPSTONE_TRIES - tries_used(last)) if capstone else None
    return {"id": project.id, "position": project.position, "title": project.title, "status": status, "steps_done": len(rows),
            "steps_total": len(project.milestones), "score": last.score if last else None, "pass_percent": project.pass_percent,
            "capstone": capstone, "unlocked": unlocked, "tries_left": left, "reason": last.feedback if status == "rejected" else "",
            "can_submit": status not in ("submitted", "reviewed") and left != 0,
            "unlock_text": f"Finish Lesson\u00a0{unlock.position} first, then this opens." if unlock else ""}


# Finds a project of the learner's track
def find_project(db: Session, user: Profile, project_id: int):
    project = db.get(Project, project_id)
    if not project or project.track_id != user.track_id:
        raise HTTPException(404, "Hmm, we can't find that project.")
    return project


# The 3 projects of the learner's track
@app.get("/api/projects")
def list_projects(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapters, done, _ = chapter_state(db, user)
    return [project_summary(db, user, p, chapters, done) for p in track_projects(db, user.track_id)]


# One project: brief, milestones with the learner's work, marking and the coach chat
@app.get("/api/projects/{project_id}")
def get_project(project_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project = find_project(db, user, project_id)
    chapters, done, _ = chapter_state(db, user)
    summary = project_summary(db, user, project, chapters, done)
    if not summary["unlocked"]:
        raise HTTPException(403, summary["unlock_text"] or "Finish the earlier lessons first, then this project opens.")
    rows = my_project_rows(db, user).get(project.id, {})
    milestones = [{"title": m, "status": rows[i].status if i in rows else "todo", "submission": rows[i].submission if i in rows else ""} for i, m in enumerate(project.milestones)]
    messages = db.query(ChatMessage).filter_by(user_id=user.id, kind="coach", project_id=project.id).order_by(ChatMessage.id).all()
    # "Continue lessons": the first lesson not finished yet (None when all are done)
    next_lesson = next((c.id for c in chapters if c.id not in done), None)
    return {**summary, "next_lesson_id": next_lesson, "brief": project.brief, "suggested_data": project.suggested_data, "marking": project.marking, "milestones": milestones,
            "current": next((i for i, m in enumerate(milestones) if m["status"] == "todo"), len(milestones) - 1),
            "messages": [{"role": m.role, "content": m.content} for m in messages]}


# Saves the learner's work (text or a link) for one milestone. The last milestone sends it for review.
@app.put("/api/projects/{project_id}/milestones/{number}")
def save_milestone(project_id: int, number: int, body: SubmissionIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project = find_project(db, user, project_id)
    detail = get_project(project_id, user, db)  # refuses a locked project
    if test_mode_of(user):
        raise HTTPException(400, "Test mode doesn't save project work. Turn Test mode off to submit.")
    text = body.submission.strip()
    rows = {r.milestone: r for r in db.query(ProjectProgress).filter_by(user_id=user.id, project_id=project.id)}
    if not 0 <= number < len(project.milestones):
        raise HTTPException(404, "Hmm, we can't find that milestone.")
    if number > 0 and (number - 1) not in rows:
        raise HTTPException(400, "Finish the earlier milestone first, then this one opens.")
    if not text or len(text) > 5000:
        raise HTTPException(400, "Write a short note or paste a link (up to 5000 characters).")
    if detail["status"] == "reviewed":
        raise HTTPException(400, "This project is approved already, so it can't be changed.")
    if detail["status"] == "submitted":
        raise HTTPException(400, "Your project is waiting for review, so it can't be changed yet.")
    if not detail["can_submit"]:
        raise HTTPException(400, f"You've used all {CAPSTONE_TRIES} tries for the capstone.")
    row = rows.get(number)
    final = number == len(project.milestones) - 1
    used = tries_used(row) if final else 0
    if not row:
        row = ProjectProgress(user_id=user.id, project_id=project.id, milestone=number)
        db.add(row)
    row.submission = text
    row.score = None  # a new version has no score until it is reviewed
    row.status = "submitted" if final else "done"
    if final:
        row.attempts, row.feedback = used + 1, ""
    db.commit()
    db.info.pop(("project-rows", user.id), None)
    return get_project(project_id, user, db)


# Checks a message to the Project Coach (the project must be open to the learner) and gives back what the coach needs
def check_coach_message(project_id: int, body: MessageIn, db: Session, user: Profile):
    project = find_project(db, user, project_id)
    detail = get_project(project_id, user, db)
    text = body.message.strip()
    if not text or len(text) > 6000:
        raise HTTPException(400, "Type a message first (up to 6000 characters).")
    return project, db.get(Track, user.track_id).title, detail["current"], text


# The Project Coach answers a message about the current milestone, all at once
@app.post("/api/projects/{project_id}/coach")
def ask_coach(project_id: int, body: MessageIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project, track_title, step, text = check_coach_message(project_id, body, db, user)
    return {"reply": ai.coach(db, user, project, track_title, step, text)}


# The same, but the answer arrives piece by piece while it is written
@app.post("/api/projects/{project_id}/coach/stream")
def ask_coach_stream(project_id: int, body: MessageIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project, track_title, step, text = check_coach_message(project_id, body, db, user)
    messages = ai.coach_messages(db, user, project, track_title, step, text)
    question_id = ai.reserve_question(db, user, "coach", text, project.id)  # counted now, before the answer starts
    return StreamingResponse(ai.coach_stream(user.id, project.id, question_id, messages, SessionLocal), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ---------- Opportunities ----------

TYPES = ["Grant", "Internship", "Job", "Training", "Event", "Scholarship"]  # Scholarship is only kept for older listings (new ones use Grant)


class OpportunityIn(BaseModel):
    title: str
    organisation: str
    type: str
    location: str = ""
    deadline: date | None = None
    event_date: date | None = None  # events only
    event_time: str = ""  # events only, for example "10:00 am"
    official_link: str
    track_id: str | None = None
    description: str = ""
    how_checked: str
    status: str = "draft"
    tags: str = ""  # words separated by commas (optional)


# The tags of an opportunity as a list ("remote, beginner" -> ["remote", "beginner"]); the same word twice is kept once
def tags_of(text_: str):
    tags: list = []
    for tag in (text_ or "").split(","):
        tag = tag.strip()
        if tag and tag.lower() not in [t.lower() for t in tags]:
            tags.append(tag)
    return tags


# An opportunity as the website needs it
def opportunity_json(o: Opportunity, track_id: str | None, saved: set):
    return {"id": o.id, "title": o.title, "organisation": o.organisation, "type": o.type, "location": o.location,
            "deadline": o.deadline.isoformat() if o.deadline else None, "deadline_text": f"{o.deadline.day} {o.deadline:%b}" if o.deadline else "",
            "event_date": o.event_date.isoformat() if o.event_date else None, "event_time": o.event_time,
            "event_text": f"{o.event_date.day} {o.event_date:%b %Y}{', ' + o.event_time if o.event_time else ''}" if o.event_date else "",
            "official_link": o.official_link, "description": o.description, "flyer_url": o.flyer_url, "track_id": o.track_id,
            "matches_track": o.track_id is not None and o.track_id == track_id, "saved": o.id in saved, "tags": tags_of(o.tags)}


# Published opportunities that have not passed: the deadline is not over, and an event has not happened yet
def visible_opportunities(db: Session):
    return db.query(Opportunity).filter(Opportunity.status == "published", or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today()),
                                        or_(Opportunity.event_date.is_(None), Opportunity.event_date >= date.today()))


# The ids of the opportunities this learner saved
def saved_ids(db: Session, user: Profile):
    return {r.opportunity_id for r in db.query(SavedOpportunity).filter_by(user_id=user.id)}


# Opportunities for learners: search and filters. Your track comes first, then the closest deadline.
@app.get("/api/opportunities")
def list_opportunities(search: str = "", type: str = "", remote: bool = False, closing_soon: bool = False, limit: int = 100,
                       user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    found = visible_opportunities(db).all()
    word = search.strip().lower()
    found = [o for o in found if (not word or word in f"{o.title} {o.organisation} {o.description}".lower())
             and (not type or o.type.lower() == type.lower() or (type.lower() == "grant" and o.type == "Scholarship"))
             and (not remote or "remote" in o.location.lower())
             and (not closing_soon or (o.deadline and o.deadline <= date.today() + timedelta(days=14)))]
    found.sort(key=lambda o: (o.track_id != user.track_id, o.deadline is None, o.deadline or date.max))
    saved = saved_ids(db, user)
    return [opportunity_json(o, user.track_id, saved) for o in found[:limit]]


# One opportunity
@app.get("/api/opportunities/{opportunity_id}")
def get_opportunity(opportunity_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    o = visible_opportunities(db).filter(Opportunity.id == opportunity_id).first()
    if not o:
        raise HTTPException(404, "Hmm, we can't find that opportunity. It may have closed.")
    return {**opportunity_json(o, user.track_id, saved_ids(db, user)), "how_checked": o.how_checked}


# Save an opportunity for later
@app.post("/api/opportunities/{opportunity_id}/save")
def save_opportunity(opportunity_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    get_opportunity(opportunity_id, user, db)
    if opportunity_id not in saved_ids(db, user):
        db.add(SavedOpportunity(user_id=user.id, opportunity_id=opportunity_id))
        db.commit()
    return {"saved": True}


# Remove it from saved
@app.delete("/api/opportunities/{opportunity_id}/save")
def unsave_opportunity(opportunity_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    db.query(SavedOpportunity).filter_by(user_id=user.id, opportunity_id=opportunity_id).delete()
    db.commit()
    return {"saved": False}


# ---------- Admin: opportunities ----------


# Stops a bad form before it reaches the database
def check_opportunity(body: OpportunityIn, db: Session):
    if not body.title.strip() or not body.organisation.strip():
        raise HTTPException(400, "Please fill in the title and the organisation.")
    if body.type not in TYPES:
        raise HTTPException(400, "Choose a type from the list.")
    if not body.official_link.startswith("https://"):
        raise HTTPException(400, "The official link must start with https://")
    if not body.how_checked.strip():
        raise HTTPException(400, "Please write how you checked this opportunity.")
    if body.status not in ("draft", "published"):
        raise HTTPException(400, "The status must be draft or published.")
    if body.type == "Event" and not (body.event_date and body.location.strip()):
        raise HTTPException(400, "For an event, please add the date and the location (or write Online).")
    if body.track_id and not db.get(Track, body.track_id):
        raise HTTPException(400, "Choose a track from the list.")


# Copies the form fields onto an opportunity row
def fill_opportunity(o: Opportunity, body: OpportunityIn):
    for field in ("title", "organisation", "type", "location", "deadline", "official_link", "description", "how_checked", "status"):
        setattr(o, field, getattr(body, field))
    o.tags = ", ".join(tag[:24] for tag in tags_of(body.tags)[:8])
    is_event = body.type == "Event"
    o.event_date = body.event_date if is_event else None
    o.event_time = body.event_time.strip()[:30] if is_event else ""
    o.track_id = body.track_id or None


# An opportunity with the admin-only fields too
def admin_json(o: Opportunity):
    gone = (o.deadline is not None and o.deadline < date.today()) or (o.event_date is not None and o.event_date < date.today())
    return {**opportunity_json(o, None, set()), "how_checked": o.how_checked, "status": o.status, "expired": gone, "tags_text": o.tags}


# All opportunities, drafts too
@app.get("/api/admin/opportunities")
def admin_list(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    return [admin_json(o) for o in db.query(Opportunity).order_by(Opportunity.id.desc())]


# Add an opportunity
@app.post("/api/admin/opportunities")
def admin_add(body: OpportunityIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    check_opportunity(body, db)
    o = Opportunity()
    fill_opportunity(o, body)
    db.add(o)
    log_admin(db, admin, "Published an opportunity" if body.status == "published" else "Saved an opportunity as a draft", body.title)
    db.commit()
    return admin_json(o)


# Change an opportunity (also used to publish and unpublish)
@app.put("/api/admin/opportunities/{opportunity_id}")
def admin_edit(opportunity_id: int, body: OpportunityIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    o = db.get(Opportunity, opportunity_id)
    if not o:
        raise HTTPException(404, "Hmm, we can't find that opportunity.")
    check_opportunity(body, db)
    before = o.status
    fill_opportunity(o, body)
    log_admin(db, admin, "Published an opportunity" if body.status == "published" and before != "published" else "Unpublished an opportunity" if body.status == "draft" and before == "published" else "Edited an opportunity", body.title)
    db.commit()
    return admin_json(o)


# Delete an opportunity (and the "saved" marks learners made on it)
@app.delete("/api/admin/opportunities/{opportunity_id}")
def admin_delete(opportunity_id: int, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    o = db.get(Opportunity, opportunity_id)
    if not o:
        raise HTTPException(404, "Hmm, we can't find that opportunity.")
    log_admin(db, admin, "Deleted an opportunity", o.title)
    db.query(SavedOpportunity).filter_by(opportunity_id=o.id).delete()
    db.delete(o)
    db.commit()
    return {"deleted": True}


# Upload the flyer picture (the image itself is the request body) to Supabase Storage
@app.put("/api/admin/opportunities/{opportunity_id}/flyer")
async def admin_flyer(opportunity_id: int, request: Request, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    o = db.get(Opportunity, opportunity_id)
    kind = request.headers.get("content-type", "")
    image = await request.body()
    if not o:
        raise HTTPException(404, "Hmm, we can't find that opportunity.")
    if kind not in ("image/jpeg", "image/png", "image/webp") or not image or len(image) > 5_000_000:
        raise HTTPException(400, "Choose a JPG, PNG or WebP picture under 5 MB.")
    if not settings.supabase_service_role_key:
        raise HTTPException(503, "Picture upload isn't ready yet. Please try again later.")
    name = f"flyer-{o.id}-{int(now().timestamp())}.{kind.split('/')[1]}"
    headers = {"Authorization": f"Bearer {settings.supabase_service_role_key}", "Content-Type": kind, "x-upsert": "true"}
    try:
        httpx.post(f"{settings.supabase_url}/storage/v1/object/{settings.flyer_bucket}/{name}", headers=headers, content=image, timeout=30).raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, "We couldn't upload that picture. Try again?")
    o.flyer_url = f"{settings.supabase_url}/storage/v1/object/public/{settings.flyer_bucket}/{name}"
    log_admin(db, admin, "Uploaded a flyer", o.title)
    db.commit()
    return admin_json(o)


# ---------- The AI Guide ("Ask Steppy") ----------

CONTEXT_LIMIT = 6000  # characters of facts sent with every message (keeps us inside Groq's limits)

# Words in a question that mean "look at our opportunities", and which kind the learner wants
OPPORTUNITY_WORDS = ("opportunit", "grant", "scholarship", "fellowship", "funding", "internship", "intern", "job", "vacanc", "hiring", "training", "bootcamp",
                     "event", "hackathon", "meetup", "conference", "summit", "webinar", "workshop", "apply", "deadline")
TYPE_WORDS = {
    "Grant": ("grant", "funding", "fellowship", "scholarship"),
    "Internship": ("internship", "intern"),
    "Job": ("job", "vacanc", "hiring"),
    "Training": ("training", "bootcamp", "workshop"),
    "Event": ("event", "hackathon", "meetup", "conference", "summit", "webinar", "workshop"),
}


# Takes out the characters that could close or fake our data tags, and cuts long text at a word
def tidy(text: str, limit: int):
    text = " ".join(str(text or "").replace("<", " ").replace(">", " ").split())
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + "..."


# The opportunities to put in the Guide's facts: what the learner asks for (type, place), newest first, at most 10.
# Only published ones that have not passed, straight from our database.
def guide_opportunities(db: Session, recent_questions: list):
    asked = " ".join(recent_questions).lower()
    if not any(word in asked for word in OPPORTUNITY_WORDS):
        return None  # the learner is not asking about opportunities
    found = visible_opportunities(db).order_by(Opportunity.created_at.desc(), Opportunity.id.desc()).all()
    wanted = {t for t, words in TYPE_WORDS.items() if any(word in asked for word in words)}
    if "Grant" in wanted:
        wanted.add("Scholarship")
    if wanted:
        found = [o for o in found if o.type in wanted]
    places = {word for o in found for word in re.split(r"[^a-z]+", o.location.lower()) if len(word) >= 3}
    asked_words = set(re.split(r"[^a-z]+", asked))
    in_places = places & asked_words
    if in_places:
        found = [o for o in found if any(place in o.location.lower() for place in in_places)]
    return found[:10]


# ----- "Ask Steppy about this moment": what is said in the video around a time -----

CAPTIONS_BEFORE = 30  # seconds of captions before the moment that go to Steppy
CAPTIONS_AFTER = 15  # seconds after it


# "00:01:02.500" or "01:02.500" (a time in a .vtt caption file) as seconds
def vtt_seconds(stamp: str):
    parts = [float(p) for p in stamp.strip().replace(",", ".").split(":")]
    seconds = 0.0
    for part in parts:
        seconds = seconds * 60 + part
    return seconds


# Turns the text of a .vtt caption file into a list of (start seconds, end seconds, words)
def parse_captions(vtt: str):
    cues = []
    for block in vtt.replace("\r\n", "\n").split("\n\n"):
        lines = [line for line in block.split("\n") if line.strip()]
        at = next((i for i, line in enumerate(lines) if "-->" in line), None)
        if at is None:
            continue
        try:
            start, end = (vtt_seconds(part.split()[0]) for part in lines[at].split("-->"))
        except (ValueError, IndexError):
            continue
        words = re.sub(r"<[^>]*>", "", " ".join(lines[at + 1:]))
        if words.strip():
            cues.append((start, end, words.strip()))
    return cues


# Reads a lesson's caption file from its link (the link comes from content.json). Kept in memory for a minute.
# Gives an empty list when the lesson has no captions file or it cannot be read, so Steppy uses the transcript instead.
def caption_cues(url: str):
    if not (url or "").startswith(("http://", "https://")):
        return []

    # Downloads and reads the file (a problem is never an error for the learner)
    def read():
        try:
            response = httpx.get(url, timeout=5, follow_redirects=True)
            response.raise_for_status()
            return parse_captions(response.text[:500_000])
        except httpx.HTTPError:
            return []

    return static(("captions", url), read)


# A time as "3:20"
def clock(seconds: float):
    return f"{int(seconds) // 60}:{int(seconds) % 60:02d}"


# The words of the lesson around a time in the video: the captions from 30 seconds before to 15 seconds after.
# With no captions file, the lesson transcript is used instead (it has no times, so the place in it is an estimate).
def moment_text(chapter: Chapter, seconds: float):
    stamp = clock(seconds)
    cues = caption_cues(chapter.captions_url)
    if cues:
        said = [words for start, end, words in cues if end >= seconds - CAPTIONS_BEFORE and start <= seconds + CAPTIONS_AFTER]
        if not said:
            return f"The learner is at {stamp} in the video. Nobody speaks in the captions from 30 seconds before to 15 seconds after that moment."
        return (f"The learner is at {stamp} in the video. The captions from 30 seconds before to 15 seconds after that moment "
                f"(use these exact words): {tidy(' '.join(said), 1500)}")
    transcript = " ".join((chapter.transcript or "").split())
    if not transcript:
        return f"The learner is at {stamp} in the video, but this lesson has no captions or transcript yet. Say so honestly and help from the lesson title."
    total = (chapter.duration_min or 0) * 60
    if total:
        middle = int(len(transcript) * min(seconds / total, 1))
        part = transcript[max(0, middle - 600):middle + 300]
    else:
        part = transcript[:900]
    return (f"The learner is at {stamp} in the video. This lesson has no caption file with times, so here is the part of the lesson transcript "
            f"at about the same place (the place is an estimate): {tidy(part, 1500)}")


# Writes all the facts the Guide may use for this message. Smaller and smaller versions are tried until it fits the limit.
def guide_context(db: Session, user: Profile, recent_questions: list, lesson_id: int | None, video_time: float | None = None):
    chapters, done, open_ids = chapter_state(db, user)
    track = get_track(db, user.track_id)
    chosen = None
    if lesson_id:
        chosen = next((c for c in chapters if c.id == lesson_id and c.id in open_ids), None)
    on_now = chosen is not None
    finished = len(done & {c.id for c in chapters})
    lesson = chosen or next((c for c in chapters if c.id in open_ids and c.id not in done), None)
    titles = {c.id: c.title for c in chapters}
    attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == user.id, QuizAttempt.chapter_id.is_not(None)).order_by(QuizAttempt.id.desc()).limit(6).all()
    quizzes = "; ".join(f"{tidy(titles[a.chapter_id], 60)}: {a.score}%" for a in attempts if a.chapter_id in titles) or "none yet"
    projects = "; ".join(f"{tidy(p['title'], 50)} ({p['status']})" for p in list_projects(user=user, db=db)) if track else "none"
    tracks = "; ".join(f"{t['title']} ({'ready to start' if t['status'] == 'active' else 'coming soon, cannot be started yet'})" for t in list_tracks(db))
    opportunities = guide_opportunities(db, recent_questions)
    learner = (f"Name: {tidy(user.full_name.split()[0] if user.full_name else 'not given', 30)}. Goal: {tidy(user.goal, 200) or 'not given'}. "
               f"Hours per week: {user.hours_per_week or 'not given'}. Track: {track.title if track else 'none chosen yet'}. "
               f"Lessons done: {finished} of {len(chapters)}. Whole track finished: {'yes' if chapters and finished == len(chapters) else 'no'}. Quick-check results: {quizzes}. Projects: {projects}.")

    # Tries a long version first and shrinks it until it fits
    for transcript_chars, description_chars, how_many in ((1200, 120, 10), (500, 80, 8), (0, 0, 5), (0, 0, 2)):
        lines = [f"<learner>\n{learner}\n</learner>"]
        if lesson:
            text = (f"{'The lesson the learner has open now' if on_now else "The learner's current lesson (the next one to finish)"}: Lesson {lesson.position}, {tidy(lesson.title, 100)} "
                    f"(module: {tidy(lesson.module, 60)}). Practice task: {tidy(lesson.practice_task, 300) or 'none'}.")
            if transcript_chars and lesson.transcript:
                text += f"\nLesson transcript: {tidy(lesson.transcript, transcript_chars)}"
            lines.append(f"<lesson>\n{text}\n</lesson>")
            if on_now and video_time is not None:
                lines.append(f"<moment>\n{moment_text(lesson, video_time)}\n</moment>")
        lines.append(f"<tracks>\n{tracks}\n</tracks>")
        if opportunities is None:
            lines.append("<opportunities>\nNo list was loaded for this message. If the learner asks about grants, internships, jobs, training or events, "
                         "ask what they want and tell them you will look in our database. Do not name any opportunity now.\n</opportunities>")
        else:
            rows = []
            for o in opportunities[:how_many]:
                when = f" | event date: {o.event_date:%d %b %Y} {tidy(o.event_time, 20)}" if o.event_date else ""
                deadline = f"deadline: {o.deadline:%d %b %Y}" if o.deadline else "no deadline"
                rows.append(f"{tidy(o.title, 100)} | {o.type} | {tidy(o.organisation, 60)} | {tidy(o.location, 40) or 'location not stated'} | {deadline}{when}"
                            + (f" | {tidy(o.description, description_chars)}" if description_chars else ""))
            lines.append("<opportunities>\n" + ("\n".join(rows) if rows else "NOTHING in our database matches this request right now. Say this honestly.") + "\n</opportunities>")
        context = "\n".join(lines)
        if len(context) <= CONTEXT_LIMIT:
            break
    return context[:CONTEXT_LIMIT], (opportunities or [])[:how_many]


# The cards for the opportunities that are in the Guide's list
def card_json(o: Opportunity):
    return {"id": o.id, "title": o.title, "organisation": o.organisation, "type": o.type, "location": o.location,
            "deadline_text": f"{o.deadline.day} {o.deadline:%b}" if o.deadline else "",
            "event_text": f"{o.event_date.day} {o.event_date:%b %Y}{', ' + o.event_time if o.event_time else ''}" if o.event_date else ""}


# Everything one Guide answer needs, read from the database before the answer starts:
# the facts (context), the last 10 messages of this chat, and the opportunities that were in the facts
def guide_prepare(db: Session, user: Profile, text: str, lesson_id: int | None, video_time: float | None = None):
    old = db.query(ChatMessage).filter_by(user_id=user.id, kind="guide").order_by(ChatMessage.id.desc()).limit(10).all()
    history = [{"role": m.role, "content": m.content} for m in reversed(old)]
    questions = [text] + [m["content"] for m in history if m["role"] == "user"][-1:]
    context, found = guide_context(db, user, questions, lesson_id, video_time)
    return {"context": context, "history": history, "opportunities": [card_json(o) for o in found]}


class GuideIn(BaseModel):
    message: str
    lesson_id: int | None = None  # the lesson the learner has open (when asked from a lesson)
    video_time: float | None = Field(default=None, ge=0, le=86400)  # the second of the video the learner asks about ("Ask Steppy about this moment")


# Checks a Guide question before any AI work starts
def check_guide_question(body: GuideIn, db: Session, user: Profile):
    text = body.message.strip()
    if not text or len(text) > 6000:
        raise HTTPException(400, "Type your question first (up to 6000 characters).")
    ai.check_limit(db, user)
    return text


# Reads a voice note (the recording itself is the request body), for signed-in learners only. It stops reading as soon as it is too big.
async def read_voice(request: Request, user: Profile = Depends(current_user)):
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind not in ai.VOICE_TYPES:
        raise HTTPException(415, "This kind of recording is not supported. Please type your question.")
    audio = bytearray()
    async for piece in request.stream():
        audio.extend(piece)
        if len(audio) > ai.MAX_VOICE_BYTES:
            raise HTTPException(413, "That recording is too big. Try a shorter one.")
    if not ai.looks_like_audio(bytes(audio), kind):
        raise HTTPException(400, ai.VOICE_FAILED)
    return bytes(audio), kind


# Turns a voice note into text. The website then sends the words to Ask Steppy like a typed question. Nothing is saved here.
@app.post("/api/guide/transcribe")
def transcribe_voice(voice: tuple = Depends(read_voice), user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    ai.check_limit(db, user)  # no point listening if the learner cannot ask more questions this hour
    taken = ai.check_voice_limit(user.id)  # counted before the AI listens
    try:
        return {"text": ai.transcribe(*voice)}
    except HTTPException as error:
        if error.status_code != 422:  # 422 = it listened and heard no words. Anything else is our failure.
            ai.return_place(ai.voice_times, user.id, taken)
        raise


# The saved Guide chat. Each answer comes with the cards of the opportunities it names (only ones still open).
@app.get("/api/guide")
def guide_history(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    messages = db.query(ChatMessage).filter_by(user_id=user.id, kind="guide").order_by(ChatMessage.id).all()
    open_now = [card_json(o) for o in visible_opportunities(db)] if any(m.role == "assistant" for m in messages) else []
    return [{"role": m.role, "content": m.content, **({"cards": ai.cards_for(m.content, open_now)} if m.role == "assistant" else {})} for m in messages]


# Ask the Guide a question and get the whole answer at once
@app.post("/api/guide")
def ask_guide(body: GuideIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    text = check_guide_question(body, db, user)
    return ai.guide(db, user, text, guide_prepare(db, user, text, body.lesson_id, body.video_time))


# Ask the Guide a question and get the answer piece by piece while it is written
@app.post("/api/guide/stream")
def ask_guide_stream(body: GuideIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    text = check_guide_question(body, db, user)
    prep = guide_prepare(db, user, text, body.lesson_id, body.video_time)
    question_id = ai.reserve_question(db, user, "guide", text)  # counted now, before the answer starts
    return StreamingResponse(ai.guide_stream(user.id, question_id, text, prep, SessionLocal), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ---------- Final quiz, certificate, portfolio ----------


class QuizIn(BaseModel):
    answers: dict[int, int]


class ReviewIn(BaseModel):
    decision: Literal["approve", "reject"]
    score: int | None = None  # needed to approve the capstone
    reason: str = Field(default="", max_length=1000)  # needed to reject


# The final quiz questions of a track
def final_questions(db: Session, track_id: str):
    return db.query(QuizQuestion).filter_by(track_id=track_id, chapter_id=None).order_by(QuizQuestion.position).all()


# How many questions one final quiz shows (final_quiz_spec.questions in content.json), or all of them when that is not set
def final_quiz_size(track: Track, questions: list):
    return min(track.rules.get("final_quiz_questions") or len(questions), len(questions))


# The best final quiz score of a learner (None if they never tried)
def best_quiz_score(db: Session, user: Profile):
    if test_mode_of(user) == "complete":
        return 100
    scores = [a.score for a in db.query(QuizAttempt).filter_by(user_id=user.id, track_id=user.track_id, chapter_id=None)]
    return max(scores) if scores else None


# How many more lessons this learner must finish before the final quiz opens (the same share the certificate needs). Admins are never locked out.
def final_quiz_lessons_left(db: Session, user: Profile, track: Track):
    if is_admin_now(user):
        return 0
    chapters, done, _ = chapter_state(db, user)
    need = ceil(len(chapters) * track.rules.get("chapters_done_percent", 80) / 100)
    return max(0, need - len(done & {c.id for c in chapters}))


# The final quiz: ALL its questions (without the answers), how many of them to show ("size"; the learner's device picks which), and the best score
@app.get("/api/final-quiz")
def get_final_quiz(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    track = db.get(Track, user.track_id) if user.track_id else None
    if not track:
        raise HTTPException(400, "Pick a track first, then we can go on.")
    left = final_quiz_lessons_left(db, user, track)
    questions = [] if left else [{"id": q.id, "question": q.question, "options": q.options} for q in final_questions(db, track.id)]
    return {"lessons_left": left, "questions": questions, "size": final_quiz_size(track, questions), "pass_percent": track.rules.get("final_quiz_pass_percent", 60), "best": best_quiz_score(db, user)}


# Marks the final quiz and saves the try. The right answers are shown only for a passing try. Retakes are allowed; the best score counts.
@app.post("/api/final-quiz")
def submit_final_quiz(body: QuizIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    questions = final_questions(db, user.track_id)
    if not questions:
        raise HTTPException(400, "The final quiz is coming soon.")
    track = db.get(Track, user.track_id)
    if final_quiz_lessons_left(db, user, track):
        raise HTTPException(403, "Finish more lessons first. Then the final quiz opens.")
    shown = answered_questions(questions, body.answers, final_quiz_size(track, questions))
    review = [{"id": q.id, "chosen": body.answers.get(q.id), "correct_index": q.correct, "explanation": q.explanation, "correct": body.answers.get(q.id) == q.correct} for q in shown]
    score = round(sum(r["correct"] for r in review) / len(shown) * 100)
    best = best_quiz_score(db, user)
    if not test_mode_of(user):
        db.add(QuizAttempt(user_id=user.id, track_id=user.track_id, answers={str(k): v for k, v in body.answers.items()}, score=score))
        db.commit()
    if score < track.rules.get("final_quiz_pass_percent", 60):
        review = []  # a failed try only learns its score: no answers to copy, and no right/wrong to work them out from
    return {"score": score, "best": score if best is None else max(best, score), "review": review}


# The capstone score from the admin's review (None until it is reviewed)
def capstone_score(db: Session, user: Profile):
    if test_mode_of(user) == "complete":
        return 100
    for project in db.query(Project).filter(Project.track_id == user.track_id, Project.marking.is_not(None)):
        last = db.query(ProjectProgress).filter_by(user_id=user.id, project_id=project.id, milestone=len(project.milestones) - 1, status="reviewed").first()
        return last.score if last else None


# What is printed on the certificate of a track: the skills (finished modules) and the titles of the approved projects. Never the learner's own work or scores.
def certificate_work(db: Session, user: Profile, track_id: str):
    done = {row.chapter_id for row in my_progress(db, user)}
    modules = {}
    for c in track_chapters(db, track_id):
        modules.setdefault(c.module, []).append(c.id in done)
    return {"skills": [m for m, flags in modules.items() if all(flags)],
            "projects": [p.title for p in track_projects(db, track_id) if is_approved(final_row(db, user, p), p)]}


# The certificate rules, the learner's progress against them, and the certificate if earned
def certificate_status(db: Session, user: Profile):
    track = db.get(Track, user.track_id) if user.track_id else None
    if not track:
        raise HTTPException(400, "Pick a track first, then we can go on.")
    rules = track.rules
    chapters, done, _ = chapter_state(db, user)
    percent = round(len(done & {c.id for c in chapters}) / len(chapters) * 100) if chapters else 0
    quiz, capstone = best_quiz_score(db, user), capstone_score(db, user)
    projects = track_projects(db, user.track_id)
    approved = sum(is_approved(final_row(db, user, p), p) for p in projects)
    checks = [
        {"label": "Projects approved", "value": approved, "need": len(projects), "count": True},
        {"label": "Lessons finished", "value": percent, "need": rules.get("chapters_done_percent", 80)},
        {"label": "Final quiz passed", "value": quiz, "need": rules.get("final_quiz_pass_percent", 60)},
        {"label": "Capstone project", "value": capstone, "need": rules.get("capstone_pass_percent", 70)},
    ]
    earned = all(c["value"] is not None and c["value"] >= c["need"] for c in checks)
    cert = db.query(Certificate).filter_by(user_id=user.id).first()
    shown = {"id": cert.id, "date": cert.issued_at.date().isoformat()} if cert else None
    if test_mode_of(user) == "complete":
        # A preview of the real design: no row in the database, so the check page cannot confirm it
        shown = {"id": "PREVIEW", "date": date.today().isoformat(), "preview": True}
    return {"checks": checks, "earned": earned, "track": track.title, "name": user.full_name, "certificate": shown,
            **certificate_work(db, user, track.id)}


# My certificate and how close I am
@app.get("/api/certificate")
def get_certificate(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return certificate_status(db, user)


# The letters and numbers a certificate ID is made of: no 0, 1, I, O (they look alike when read aloud or printed small). 32 symbols
CERTIFICATE_SYMBOLS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"


# A new random certificate ID like SKL-7K3M-9QXD-4T2P: 12 symbols from the secure random generator = 60 bits, so nobody can guess or count through them.
# (Older IDs, with 8 symbols, stay valid.)
def new_certificate_id(db: Session):
    while True:
        symbols = "".join(secrets.choice(CERTIFICATE_SYMBOLS) for _ in range(12))
        code = f"SKL-{symbols[:4]}-{symbols[4:8]}-{symbols[8:]}"
        if not db.get(Certificate, code):
            return code


# Get my certificate (only when all the rules are met)
@app.post("/api/certificate")
def issue_certificate(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    status = certificate_status(db, user)
    if test_mode_of(user) and not status["certificate"]:
        raise HTTPException(400, "Test mode never creates a real certificate. Turn it off first.")
    if test_mode_of(user):
        return status
    if not status["earned"]:
        raise HTTPException(400, "You're not quite there yet. Finish all the certificate steps first.")
    if not status["certificate"]:
        if not user.full_name.strip():
            raise HTTPException(400, "Add your full name in your profile first. It is printed on your certificate.")
        db.add(Certificate(id=new_certificate_id(db), user_id=user.id, track_id=user.track_id))
        db.commit()
    return certificate_status(db, user)


# Anyone can check a certificate: only what is printed on it (name, track, date, skills, approved project titles). Never an email, a user id, scores or their work.
@app.get("/api/verify/{certificate_id}")
def verify_certificate(certificate_id: str, db: Session = Depends(get_db)):
    code = certificate_id.strip().upper()
    cert = db.get(Certificate, code) if len(code) <= 40 else None
    if not cert:
        raise HTTPException(404, "We couldn't find this certificate. Check the ID and try again.")
    owner = db.get(Profile, cert.user_id)
    return {"valid": True, "name": owner.full_name, "track": db.get(Track, cert.track_id).title, "date": cert.issued_at.date().isoformat(),
            **certificate_work(db, owner, cert.track_id)}


# ---------- Public (no login): used by the first page ----------


LANDING_TRACK = "machine-learning"  # the first page is about this track (Welcome.tsx uses the same one)


# The lesson the first page shows: lesson 1 of the landing track (or of the first open track, if that one is not open)
def landing_lesson(db: Session):
    return db.query(Chapter).join(Track, Track.id == Chapter.track_id).filter(Track.status == "active").order_by(Track.id != LANDING_TRACK, Track.id, Chapter.position).first()


# One real quick-check question (the first question of lesson 1 of the first open track), so a visitor can try it before signing up. Nothing is saved.
@app.get("/api/public/sample-question")
def sample_question(db: Session = Depends(get_db)):
    chapter = landing_lesson(db)
    question = chapter and db.query(QuizQuestion).filter_by(chapter_id=chapter.id).order_by(QuizQuestion.position).first()
    if not question:
        raise HTTPException(404, "There's no sample question yet.")
    # "demo_answers": the right option of the first 3 questions of this ONE lesson's quick check, in order, so the first page's demo can answer it the way a learner would.
    # It is only this free sample lesson; every other lesson's answers stay protected.
    everything = db.query(QuizQuestion).filter_by(chapter_id=chapter.id).order_by(QuizQuestion.position).limit(QUICK_CHECK_SIZE).all()
    return {"lesson": chapter.title, "track": db.get(Track, chapter.track_id).title, "question": question.question, "options": question.options,
            "correct": question.correct, "explanation": question.explanation, "demo_answers": [q.correct for q in everything]}


# Lesson 1 of the first open track is open to everybody, so a visitor can WATCH it before signing up.
# Only the title, the video and the captions are given. Never a quick check or its answers, never another lesson (there is no way to ask for one).
@app.get("/api/public/first-lesson")
def first_lesson(db: Session = Depends(get_db)):
    chapter = landing_lesson(db)
    if not chapter:
        raise HTTPException(404, "Lesson 1 isn't ready yet.")
    module_number, lesson_number = numbers_of(track_chapters(db, chapter.track_id))[chapter.id]
    return {"code": chapter.code, "title": chapter.title, "track": db.get(Track, chapter.track_id).title, "module": chapter.module, "duration_min": chapter.duration_min,
            "module_number": module_number, "lesson_number": lesson_number, "video_url": chapter.video_url, "video_url_low": chapter.video_url_low, "captions_url": chapter.captions_url}


# The latest real opportunities (at most 8): published, not expired. Only the title, kind and dates, never the private notes.
@app.get("/api/public/opportunities")
def public_opportunities(db: Session = Depends(get_db)):
    found = visible_opportunities(db).order_by(Opportunity.created_at.desc(), Opportunity.id.desc()).limit(8).all()
    return [{k: v for k, v in opportunity_json(o, None, set()).items() if k in ("id", "title", "type", "organisation", "deadline_text", "event_text")} for o in found]


# What a portfolio shows: name, track, skills (finished modules), reviewed projects, certificate
def portfolio_of(db: Session, user: Profile):
    chapters, done, _ = chapter_state(db, user)
    modules = {}
    for c in chapters:
        modules.setdefault(c.module, []).append(c.id in done)
    projects = []
    for p in track_projects(db, user.track_id):
        last = my_project_rows(db, user).get(p.id, {}).get(len(p.milestones) - 1)
        if is_approved(last, p):
            projects.append({"id": str(p.id), "title": p.title, "brief": p.brief, "submission": last.submission, "capstone": p.marking is not None, "score": last.score})
    track = get_track(db, user.track_id)
    # In "complete" Test mode there is no certificate code to link to (the certificate is only a sample)
    cert = None if test_mode_of(user) == "complete" else db.query(Certificate).filter_by(user_id=user.id).first()
    return {"id": user.id, "name": user.full_name, "avatar_url": user.avatar_url, "track": track.title if track else "", "public": user.portfolio_public,
            "skills": [m for m, flags in modules.items() if all(flags)], "projects": projects, "certificate_id": cert.id if cert else None}


# ---------- My CV (the builder) ----------
# Private: there is no user id in the address or the body. Both routes use only the id from the login, so nobody can ask for another person's CV.
# The backend never writes into a CV: the screen fills in the name, certificate and approved projects, and it is saved only when the learner saves.

CV_NOT_SET_UP = "The CV builder isn't set up yet. Please try again later."


# The base of every part of a CV: spaces at the start and end of a text are removed
class CvPart(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class CvContact(CvPart):
    name: str = Field("", max_length=80)
    email: str = Field("", max_length=120)
    phone: str = Field("", max_length=40)
    location: str = Field("", max_length=100)  # the city
    linkedin: str = Field("", max_length=300)
    github: str = Field("", max_length=300)
    portfolio: str = Field("", max_length=300)


class CvEducation(CvPart):
    school: str = Field("", max_length=120)
    course: str = Field("", max_length=120)
    qualification: str = Field("", max_length=120)
    start: str = Field("", max_length=30)
    end: str = Field("", max_length=30)
    details: str = Field("", max_length=600)


class CvExperience(CvPart):
    role: str = Field("", max_length=120)
    organisation: str = Field("", max_length=120)
    start: str = Field("", max_length=30)
    end: str = Field("", max_length=30)
    details: str = Field("", max_length=600)


class CvProject(CvPart):
    title: str = Field("", max_length=120)
    link: str = Field("", max_length=300)
    tools: str = Field("", max_length=200)
    details: str = Field("", max_length=600)
    result: str = Field("", max_length=300)


class CvSkill(CvPart):
    name: str = Field("", max_length=60)


class CvLanguage(CvPart):
    name: str = Field("", max_length=60)
    level: str = Field("", max_length=40)


class CvLink(CvPart):
    label: str = Field("", max_length=60)
    address: str = Field("", max_length=300)


class CvCertificate(CvPart):
    name: str = Field("", max_length=120)
    issuer: str = Field("", max_length=120)
    year: str = Field("", max_length=30)
    link: str = Field("", max_length=300)


class CvAward(CvPart):
    title: str = Field("", max_length=120)
    year: str = Field("", max_length=30)
    details: str = Field("", max_length=600)


class CvLeadership(CvPart):
    role: str = Field("", max_length=120)
    organisation: str = Field("", max_length=120)
    details: str = Field("", max_length=600)


# The whole CV. The lists keep the order the learner put them in. At most 20 entries in a list (40 skills).
class CvIn(CvPart):
    contact: CvContact = Field(default_factory=CvContact)
    summary: str = Field("", max_length=1000)
    education: list[CvEducation] = Field(default_factory=list, max_length=20)
    experience: list[CvExperience] = Field(default_factory=list, max_length=20)
    projects: list[CvProject] = Field(default_factory=list, max_length=20)
    skills: list[CvSkill] = Field(default_factory=list, max_length=40)
    languages: list[CvLanguage] = Field(default_factory=list, max_length=20)
    certificates: list[CvCertificate] = Field(default_factory=list, max_length=20)
    awards: list[CvAward] = Field(default_factory=list, max_length=20)
    leadership: list[CvLeadership] = Field(default_factory=list, max_length=20)
    nysc: str = Field("", max_length=100)
    links: list[CvLink] = Field(default_factory=list, max_length=20)
    # What the screen has already filled in, so a deleted or reworded item is not added again
    filled: list[Annotated[str, Field(max_length=200)]] = Field(default_factory=list, max_length=100)


# The saved CV row of one learner (or nothing yet). Says so kindly when the table has not been made yet.
def cv_row(db: Session, user: Profile):
    try:
        return db.get(Cv, user.id)
    except ProgrammingError:
        db.rollback()
        raise HTTPException(503, CV_NOT_SET_UP)


# My CV. A learner who never saved one gets an empty CV.
@app.get("/api/cv")
def get_cv(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    row = cv_row(db, user)
    return CvIn.model_validate(row.content if row else {}).model_dump()


# Something that looks like a web address typed without "https://", for example "github.com/amina"
WEB_ADDRESS = re.compile(r"[^\s/:@?#]+\.[A-Za-z]{2,}(?::\d+)?(?:[/?#]\S*)?")


# Puts "https://" in front of a web address that was typed without it. Anything else is given back as it is. (CV.tsx does the same.)
def with_https(address: str):
    bare = re.sub(r"^https?://", "", address, flags=re.IGNORECASE)
    return "https://" + bare if bare != address or WEB_ADDRESS.fullmatch(address) else address


# Adds "https://" where it is missing and refuses anything that is not a web link. "boxes" are (entry, name of its link box).
def clean_links(boxes: list):
    for item, field in boxes:
        address = with_https(getattr(item, field))
        if address and (not address.startswith("https://") or len(address) > 300):
            raise HTTPException(400, f"That doesn't look like a web link (check \"{address[:60]}\").")
        setattr(item, field, address)


# Saves my whole CV (adding, editing, deleting and reordering all end here)
@app.put("/api/cv")
def save_cv(body: CvIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    # Links are clickable on the CV, so only real https:// addresses are kept (never "javascript:" or the like)
    boxes = [(item, "link") for item in [*body.projects, *body.certificates]] + [(link, "address") for link in body.links]
    clean_links(boxes + [(body.contact, name) for name in ("linkedin", "github", "portfolio")])
    row = cv_row(db, user)
    if not row:
        row = Cv(user_id=user.id)
        db.add(row)
    row.content, row.updated_at = body.model_dump(), now()
    db.commit()
    return row.content


# ---------- Portfolio details (the form) ----------
# The learner types a DRAFT. "Publish" copies it (with their approved Skillstair work) into "published", and only that copy is public.
# Every private route uses the id from the login, so nobody can reach another learner's portfolio or pictures.

PORTFOLIO_BUCKET = "portfolio"  # a PRIVATE Supabase Storage bucket: only this backend reads and writes it
PORTFOLIO_NOT_SET_UP = "The portfolio form isn't set up yet. Please try again later."
MAX_PICTURE_BYTES = 2 * 1024 * 1024
MAX_PICTURES = 40  # files one learner may keep
MAX_SLUGS = 10  # link names one learner may use up, so nobody can collect names
PICTURE_FAILED = "We couldn't upload that picture. Try again?"


class PortfolioProject(CvPart):
    title: str = Field("", max_length=120)
    problem: str = Field("", max_length=600)
    data: str = Field("", max_length=600)
    method: str = Field("", max_length=600)
    result: str = Field("", max_length=600)
    tools: str = Field("", max_length=200)
    screenshot: str = Field("", max_length=200)  # a file in the learner's own folder of the bucket ("" = none)
    code_link: str = Field("", max_length=300)
    live_link: str = Field("", max_length=300)


# The whole form. Every box can be left blank.
class PortfolioIn(CvPart):
    photo: str = Field("", max_length=200)  # "" = use the profile photo
    name: str = Field("", max_length=80)
    headline: str = Field("", max_length=120)
    story: str = Field("", max_length=1000)
    city: str = Field("", max_length=100)
    role_wanted: str = Field("", max_length=120)
    remote: bool = False
    onsite: bool = False
    internship: bool = False
    phone: str = Field("", max_length=40)  # phone, email and whatsapp are only ever filled by the learner
    email: str = Field("", max_length=120)
    whatsapp: str = Field("", max_length=40)
    linkedin: str = Field("", max_length=300)
    github: str = Field("", max_length=300)
    links: list[CvLink] = Field(default_factory=list, max_length=20)
    projects: list[PortfolioProject] = Field(default_factory=list, max_length=20)  # the learner's own projects, never "reviewed"
    approved: dict[Annotated[str, Field(max_length=12)], PortfolioProject] = Field(default_factory=dict, max_length=20)  # extra words for approved projects, by project id
    skills: list[CvSkill] = Field(default_factory=list, max_length=40)
    experience: list[CvExperience] = Field(default_factory=list, max_length=20)
    volunteering: list[CvExperience] = Field(default_factory=list, max_length=20)
    education: list[CvEducation] = Field(default_factory=list, max_length=20)
    certificates: list[CvCertificate] = Field(default_factory=list, max_length=20)
    awards: list[CvAward] = Field(default_factory=list, max_length=20)
    languages: list[CvLanguage] = Field(default_factory=list, max_length=20)


class SlugIn(BaseModel):
    slug: str = Field(max_length=60)


class TakeDownIn(BaseModel):
    taken_down: bool
    reason: str = Field("", max_length=300)


# The portfolio row of one learner, or nothing. "needed" = the form asks, so say kindly when the tables have not been made yet.
def portfolio_row(db: Session, user_id: str, needed: bool = True):
    try:
        return db.get(Portfolio, user_id)
    except ProgrammingError:
        db.rollback()
        if needed:
            raise HTTPException(503, PORTFOLIO_NOT_SET_UP)
        return None


# A link name from a person's name: "Adébáyọ̀ Ọlá" becomes "adebayo-ola"
def slug_of(name: str, fallback: str = "learner"):
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:36].strip("-") or fallback


# A link name nobody has used: the name itself, else name-2, name-3 ...
def free_slug(db: Session, name: str):
    base = slug_of(name)
    slug, number = base, 1
    while db.get(PortfolioSlug, slug):
        number += 1
        slug = f"{base}-{number}"
    return slug


# The learner's row, made on the first save or upload (with its link name)
def my_row(db: Session, user: Profile):
    row = portfolio_row(db, user.id)
    if row:
        return row
    slug = free_slug(db, user.full_name)
    row = Portfolio(user_id=user.id, slug=slug, draft=first_draft(db, user))
    db.add_all([row, PortfolioSlug(slug=slug, user_id=user.id)])
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Please try that again.")
    return row


# The first draft, filled from the saved CV so nothing is typed twice. Phone and email are NOT copied (WhatsApp is not in the CV).
def first_draft(db: Session, user: Profile):
    try:
        saved = db.get(Cv, user.id)
    except ProgrammingError:
        db.rollback()
        saved = None
    cv = CvIn.model_validate(saved.content if saved else {})
    contact = cv.contact
    approved = {p["title"].lower() for p in portfolio_of(db, user)["projects"]}
    links = [link.model_dump() for link in cv.links]
    if contact.portfolio:
        links.append({"label": "Website", "address": contact.portfolio})
    return PortfolioIn.model_validate({
        "name": contact.name or user.full_name[:80], "story": cv.summary, "city": contact.location, "linkedin": contact.linkedin, "github": contact.github,
        "links": links[:20],
        "projects": [{"title": p.title, "method": p.details, "result": p.result, "tools": p.tools, "code_link": p.link} for p in cv.projects if p.title.lower() not in approved],
        "skills": [i.model_dump() for i in cv.skills], "experience": [i.model_dump() for i in cv.experience], "education": [i.model_dump() for i in cv.education],
        # The Skillstair certificate is added by itself, so a copy of it in the CV is not repeated
        "certificates": [i.model_dump() for i in cv.certificates if i.issuer.lower() != "skillstair"],
        "awards": [i.model_dump() for i in cv.awards], "languages": [i.model_dump() for i in cv.languages],
    }).model_dump()


# ---- Pictures ----


# One connection to Supabase Storage is kept open and used again (opening a new one for every call made public portfolios slow)
storage_client = httpx.Client(timeout=30, limits=httpx.Limits(max_keepalive_connections=5, keepalive_expiry=60))
# Picture links made in the last 9 minutes: {the files: (when, the links)}. A visitor who opens the next page gets the same links at once.
LINKS_KEPT_FOR = 9 * 60
kept_links: dict = {}


# Calls Supabase Storage with the secret service key (only the backend has it)
def storage_request(method: str, path: str, **parts):
    key = settings.supabase_service_role_key
    if not key:
        raise HTTPException(503, "Picture upload isn't ready yet. Please try again later.")
    headers = {"apikey": key, "Authorization": f"Bearer {key}", **parts.pop("headers", {})}
    response = storage_client.request(method, f"{settings.supabase_url.rstrip('/')}/storage/v1/{path}", headers=headers, **parts)
    response.raise_for_status()
    return response


# Links that open private pictures for one hour. A problem gives no links (the page still loads, without pictures).
def signed_urls(paths: list):
    if not paths:
        return {}
    clock_now = time.monotonic()
    for key in [key for key, (made, _) in list(kept_links.items()) if clock_now - made > LINKS_KEPT_FOR]:
        kept_links.pop(key, None)
    if tuple(paths) in kept_links:
        return kept_links[tuple(paths)][1]
    try:
        answer = storage_request("POST", f"object/sign/{PORTFOLIO_BUCKET}", json={"expiresIn": 3600, "paths": paths}).json()
    except (HTTPException, httpx.HTTPError, ValueError):
        return {}
    base = f"{settings.supabase_url.rstrip('/')}/storage/v1"
    links = {item["path"]: base + item["signedURL"] for item in answer if item.get("signedURL")}
    if len(links) == len(set(paths)):
        kept_links[tuple(paths)] = (clock_now, links)
    return links


# Every picture a draft or a published copy uses
def pictures_in(content: dict | None):
    content = content or {}
    content = content.get("details", content)
    entries = [*content.get("projects", []), *content.get("approved", {}).values()]
    return {path for path in [content.get("photo"), *[entry.get("screenshot") for entry in entries]] if path}


# Deletes files from the bucket. A failure is not the learner's problem: the next upload or publish sweeps them up.
def delete_pictures(paths):
    if not paths:
        return
    try:
        storage_request("DELETE", f"object/{PORTFOLIO_BUCKET}", json={"prefixes": sorted(paths)})
    except (HTTPException, httpx.HTTPError):
        print("Portfolio: some old pictures could not be deleted yet.")


# Deletes uploads that were never saved (older than an hour, used by neither draft nor published). Says how many files are left.
def sweep_pictures(user_id: str, used: set):
    try:
        files = storage_request("POST", f"object/list/{PORTFOLIO_BUCKET}", json={"prefix": user_id, "limit": 200}).json()
    except (HTTPException, httpx.HTTPError, ValueError):
        return 0
    old = datetime.now(timezone.utc) - timedelta(hours=1)
    unused = {f"{user_id}/{f['name']}" for f in files if f"{user_id}/{f['name']}" not in used
              and f.get("created_at") and datetime.fromisoformat(f["created_at"].replace("Z", "+00:00")) < old}
    delete_pictures(unused)
    return len(files) - len(unused)


# Checks that the bytes really are a JPG, PNG or WebP, and makes a NEW picture from the dots only, so location and camera data are gone
def clean_picture(data: bytes):
    try:
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as original:
            if original.width * original.height > 25_000_000:
                raise ValueError("too many dots")
            turned = ImageOps.exif_transpose(original)
            turned.thumbnail((1600, 1600))
            see_through = turned.convert("RGBA")
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        raise HTTPException(400, "Choose a JPG, PNG or WebP picture.")
    clean = Image.new("RGB", see_through.size, "white")
    clean.paste(see_through, mask=see_through.getchannel("A"))
    out = io.BytesIO()
    clean.save(out, "JPEG", quality=85)
    return out.getvalue()


# Cleans a picture and puts it in the learner's own folder
def store_picture(db: Session, user: Profile, data: bytes):
    row = my_row(db, user)
    picture = clean_picture(data)
    if sweep_pictures(user.id, pictures_in(row.draft) | pictures_in(row.published)) >= MAX_PICTURES:
        raise HTTPException(400, "You have too many pictures. Publish your portfolio or try again in an hour.")
    path = f"{user.id}/{secrets.token_hex(16)}.jpg"
    try:
        storage_request("POST", f"object/{PORTFOLIO_BUCKET}/{path}", headers={"Content-Type": "image/jpeg"}, content=picture)
    except httpx.HTTPError:
        raise HTTPException(503, PICTURE_FAILED)
    return {"path": path, "url": signed_urls([path]).get(path, "")}


# Upload one picture (the file itself is the request body). It stops reading as soon as it is too big.
@app.post("/api/my-portfolio/images")
async def upload_picture(request: Request, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    data = bytearray()
    async for piece in request.stream():
        data.extend(piece)
        if len(data) > MAX_PICTURE_BYTES:
            raise HTTPException(413, "That picture is too big. Choose one under 2 MB.")
    return await run_in_threadpool(store_picture, db, user, bytes(data))


# ---- Draft, link name, publish ----


# Everything the form needs
def my_portfolio_json(db: Session, user: Profile):
    row = portfolio_row(db, user.id)
    draft = PortfolioIn.model_validate(row.draft if row else first_draft(db, user)).model_dump()
    auto = portfolio_of(db, user)
    saved = cv_contact(db, user)
    return {"draft": draft, "images": signed_urls(sorted(pictures_in(draft))), "avatar_url": user.avatar_url,
            "auto": {"skills": auto["skills"], "certificate_id": auto["certificate_id"], "track": auto["track"],
                     "projects": [{**p, "reviewed": True} for p in auto["projects"]]},
            "cv_contact": saved, "slug": row.slug if row else free_slug(db, user.full_name), "public": user.portfolio_public,
            "published": bool(row and row.published), "changed": bool(row and row.published and row.published["details"] != draft),
            "taken_down": bool(row and row.taken_down), "takedown_reason": row.takedown_reason if row else ""}


# The phone and email of the saved CV, offered as "Copy from my CV" buttons
def cv_contact(db: Session, user: Profile):
    try:
        saved = db.get(Cv, user.id)
    except ProgrammingError:
        db.rollback()
        saved = None
    contact = (saved.content if saved else {}).get("contact", {})
    return {"phone": contact.get("phone", ""), "email": contact.get("email", "")}


@app.get("/api/my-portfolio")
def get_my_portfolio(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return my_portfolio_json(db, user)


# Saves the draft. Nothing public changes. Pictures that are no longer used anywhere are deleted.
@app.put("/api/my-portfolio")
def save_my_portfolio(body: PortfolioIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    entries = [*body.projects, *body.approved.values()]
    clean_links([(entry, name) for entry in entries for name in ("code_link", "live_link")] + [(link, "address") for link in body.links]
                + [(entry, "link") for entry in body.certificates] + [(body, "linkedin"), (body, "github")])
    # A picture must be a file this learner uploaded, in their own folder
    own = re.compile(re.escape(user.id) + r"/[0-9a-f]{32}\.jpg")
    if not all(own.fullmatch(path) for path in pictures_in(body.model_dump())):
        raise HTTPException(400, "We can't use that picture. Please upload it again.")
    row = my_row(db, user)
    before = pictures_in(row.draft)
    row.draft, row.updated_at = body.model_dump(), now()
    db.commit()
    delete_pictures(before - pictures_in(row.draft) - pictures_in(row.published))
    return {"draft": row.draft}


# Change my link name. The old ones keep working.
@app.put("/api/my-portfolio/slug")
def change_slug(body: SlugIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    slug = body.slug.strip().lower()
    if not 3 <= len(slug) <= 40 or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        raise HTTPException(400, "Use 3 to 40 small letters and numbers, with - between words.")
    row = my_row(db, user)
    taken = db.get(PortfolioSlug, slug)
    if taken and taken.user_id != user.id:
        raise HTTPException(409, "Someone already has that link. Try another one.")
    if not taken:
        if db.query(PortfolioSlug).filter_by(user_id=user.id).count() >= MAX_SLUGS:
            raise HTTPException(400, "You've changed your link too many times. Pick one you used before.")
        db.add(PortfolioSlug(slug=slug, user_id=user.id))
    row.slug = slug
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Someone already has that link. Try another one.")
    return {"slug": slug}


# Publish: copy the draft and today's approved work, and make the portfolio public
@app.post("/api/my-portfolio/publish")
def publish_portfolio(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if test_mode_of(user):
        raise HTTPException(400, "Turn Test mode off before you publish.")
    row = my_row(db, user)
    if row.taken_down:
        raise HTTPException(403, "An admin took this portfolio down, so it can't be published.")
    before = pictures_in(row.published)
    row.published = copy_of(db, user, row.draft)
    row.published_at = now()
    user.portfolio_public = True
    db.commit()
    delete_pictures(before - pictures_in(row.draft) - pictures_in(row.published))
    return my_portfolio_json(db, user)


# ---- What everyone sees ----


# The projects of a public page: approved ones first (only they are "reviewed"), then the learner's own. Empty ones are left out.
def public_projects(db: Session, owner: Profile, copy: dict, images: dict):
    details = copy["details"]
    words = ("problem", "data", "method", "result", "tools", "code_link", "live_link")
    # Copies published before projects carried their id are matched by title
    ids = {p.title: str(p.id) for p in track_projects(db, owner.track_id)} if any("id" not in p for p in copy["projects"]) else {}
    shown = []
    for project in copy["projects"]:
        extra = details["approved"].get(project.get("id") or ids.get(project["title"], ""), {})
        shown.append({"reviewed": True, "title": project["title"], "brief": project["brief"], "work": project["submission"] or "", "capstone": project["capstone"],
                      "screenshot": images.get(extra.get("screenshot"), ""), **{name: extra.get(name, "") for name in words}})
    for entry in details["projects"]:
        own = {"title": entry["title"], "screenshot": images.get(entry["screenshot"], ""), **{name: entry[name] for name in words}}
        if any(own.values()):
            shown.append({"reviewed": False, "brief": "", "work": "", "capstone": False, **own})
    # Each project gets its own page: /p/name/projects/<key>. Two projects with one title get -2, -3 ...
    used = set()
    for project in shown:
        base = slug_of(project["title"], "project")
        key, number = base, 1
        while key in used:
            number += 1
            key = f"{base}-{number}"
        used.add(key)
        project["key"] = key
    return shown


# Exactly what a public page shows, and nothing else: no ids, no file names, no empty entries. "copy" = what was published (or the draft, for the preview).
def public_page(db: Session, owner: Profile, copy: dict):
    details = copy["details"]
    images = signed_urls(sorted(pictures_in(copy)))
    skills = {}
    for name in [*copy["skills"], *[entry["name"] for entry in details["skills"]]]:
        if name:
            skills.setdefault(name.lower(), name)
    lists = ("links", "experience", "volunteering", "education", "certificates", "awards", "languages")
    return {"name": details["name"] or owner.full_name, "avatar_url": images.get(details["photo"]) or owner.avatar_url, "track": copy["track"],
            **{name: details[name] for name in ("headline", "story", "city", "role_wanted", "phone", "email", "whatsapp", "linkedin", "github")},
            "work_types": [label for key, label in (("remote", "Remote"), ("onsite", "On-site"), ("internship", "Internship")) if details[key]],
            **{name: [entry for entry in details[name] if any(entry.values())] for name in lists},
            "skills": list(skills.values()), "projects": public_projects(db, owner, copy, images), "certificate_id": copy["certificate_id"]}


# The draft (or empty details) together with today's approved work, in the shape that is published
def copy_of(db: Session, user: Profile, details: dict):
    auto = portfolio_of(db, user)
    return {"details": PortfolioIn.model_validate(details).model_dump(), "track": auto["track"], "skills": auto["skills"],
            "projects": auto["projects"], "certificate_id": auto["certificate_id"]}


# One public portfolio, for every kind of link. Private and taken-down ones look like they do not exist.
def shown_portfolio(db: Session, owner: Profile | None, row: Portfolio | None):
    if not owner or not owner.portfolio_public or (row and row.taken_down):
        raise HTTPException(404, "This portfolio is private, or it isn't here.")
    # Never published from the form: shows what a public portfolio always showed (name, skills, approved projects, certificate)
    return public_page(db, owner, row.published if row and row.published else copy_of(db, owner, {}))


# How my draft will look when published (private, changes nothing)
@app.get("/api/my-portfolio/preview")
def preview_portfolio(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    row = portfolio_row(db, user.id)
    return public_page(db, user, copy_of(db, user, row.draft if row else first_draft(db, user)))


# My own portfolio page (live, private)
@app.get("/api/portfolio")
def my_portfolio(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    row = portfolio_row(db, user.id, needed=False)
    return {**portfolio_of(db, user), "slug": row.slug if row else "", "published": bool(row and row.published), "taken_down": bool(row and row.taken_down)}


# The old public link, /portfolio/ID
@app.get("/api/portfolio/{user_id}")
def public_portfolio(user_id: str, db: Session = Depends(get_db)):
    owner = db.get(Profile, user_id)
    return shown_portfolio(db, owner, portfolio_row(db, user_id, needed=False) if owner else None)


# The readable link, /p/their-name (old names lead to the same person)
@app.get("/api/p/{slug}")
def public_portfolio_by_name(slug: str, db: Session = Depends(get_db)):
    # The link name, its owner and their portfolio in ONE question to the database (three questions one after the other were slower)
    try:
        found = (db.query(Profile, Portfolio).join(PortfolioSlug, PortfolioSlug.user_id == Profile.id).outerjoin(Portfolio, Portfolio.user_id == Profile.id)
                 .filter(PortfolioSlug.slug == slug.lower()[:60]).first())
    except ProgrammingError:
        db.rollback()
        found = None
    return shown_portfolio(db, *(found or (None, None)))


# Admin: take a portfolio down (hidden on every link) or put it back
@app.put("/api/admin/learners/{learner_id}/portfolio")
def admin_takedown(learner_id: str, body: TakeDownIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    p = db.get(Profile, learner_id)
    if not p:
        raise HTTPException(404, "Hmm, we can't find that learner.")
    if body.taken_down and not body.reason.strip():
        raise HTTPException(400, "Write why you are taking it down. The learner reads this.")
    row = my_row(db, p)
    row.taken_down, row.takedown_reason = body.taken_down, body.reason.strip() if body.taken_down else ""
    log_admin(db, admin, "Took a portfolio down" if body.taken_down else "Put a portfolio back", p.full_name or p.id)
    db.commit()
    return {"taken_down": row.taken_down}


# ---------- "Check my CV" ----------


# What the screen sends: the CV as it is now (saved or not) and, if the learner likes, a job advert
class CvReviewIn(BaseModel):
    cv: CvIn
    advert: str = Field("", max_length=4000)


# Simple checks done by code, not by AI. Gives back a list of things to look at.
def cv_checks(cv: dict):
    contact, found = cv["contact"], []
    for field, words in (("name", "your full name"), ("email", "an email address"), ("phone", "a phone number"), ("location", "your city")):
        if not contact[field]:
            found.append(f"Add {words} under Contact.")
    if contact["email"] and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", contact["email"]):
        found.append("Your email address looks wrong. Check it under Contact.")

    # Is anything written in this list?
    def written(section: str):
        return any(value for entry in cv[section] for value in entry.values())

    if not cv["summary"]:
        found.append("Add a short Summary.")
    if not written("education"):
        found.append("Add your Education.")
    if not written("experience") and not written("projects"):
        found.append("Add Experience or Projects, so there is work to show.")
    if not written("skills"):
        found.append("Add your Skills.")

    words = len(cv["summary"].split()) + sum(len(value.split()) for section in [*ai.CV_WRITING, *ai.CV_FACTS] for entry in cv[section] for value in entry.values())
    if words < 120:
        found.append(f"Your CV is short (about {words} words). Say more about what you did.")
    elif words > 700:
        found.append(f"Your CV is long (about {words} words). Try to keep it to two pages.")
    if len(cv["summary"].split()) > 80:
        found.append("Your Summary is long. A few short lines are enough.")
    for section, fields in ai.CV_WRITING.items():
        for number, entry in enumerate(cv[section], 1):
            if any(len(line.split()) > 30 for field in fields for line in entry[field].splitlines()):
                found.append(f"{section.title()}, entry {number}: one line is very long. Split it or cut it down.")
    return found


# Checks my CV: the code checks always come back; if the AI cannot help, its reason comes back with them. Nothing is saved.
@app.post("/api/cv/review")
def review_my_cv(body: CvReviewIn, user: Profile = Depends(current_user)):
    cv = body.cv.model_dump()
    answer = {"checks": cv_checks(cv), "suggestions": [], "keywords": [], "ai_problem": ""}
    try:
        answer.update(ai.review_cv(user.id, cv, body.advert.strip()))
    except HTTPException as error:
        answer["ai_problem"] = error.detail
    return answer


# ---------- Admin: project reviews ----------


# Projects that are waiting, approved or rejected, with the learner's work
@app.get("/api/admin/reviews")
def admin_reviews(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    result = []
    for p in db.query(Project).order_by(Project.id):
        last = len(p.milestones) - 1
        for row in db.query(ProjectProgress).filter(ProjectProgress.project_id == p.id, ProjectProgress.milestone == last, ProjectProgress.status.in_(["submitted", "reviewed", "rejected"])):
            work = db.query(ProjectProgress).filter_by(user_id=row.user_id, project_id=p.id).order_by(ProjectProgress.milestone).all()
            result.append({"id": row.id, "learner": db.get(Profile, row.user_id).full_name, "project": p.title, "marking": p.marking, "pass_percent": p.pass_percent,
                           "status": row.status, "score": row.score, "reason": row.feedback, "tries": tries_used(row) if p.marking is not None else None,
                           "work": [{"milestone": p.milestones[w.milestone], "submission": w.submission} for w in work]})
    return sorted(result, key=lambda item: item["status"] != "submitted")  # waiting ones first


# Approves or rejects a sent project. Approving the capstone needs a score at or above its pass mark; rejecting needs a reason.
@app.put("/api/admin/reviews/{row_id}")
def admin_review(row_id: int, body: ReviewIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    row = db.get(ProjectProgress, row_id)
    if not row or row.status not in ("submitted", "reviewed", "rejected"):
        raise HTTPException(404, "Hmm, we can't find that project.")
    project = db.get(Project, row.project_id)
    if body.score is not None and not 0 <= body.score <= 100:
        raise HTTPException(400, "The score must be between 0 and 100.")
    reason = body.reason.strip()
    if body.decision == "reject" and not reason:
        raise HTTPException(400, "Write why you're rejecting it, so the learner knows what to fix.")
    if body.decision == "approve" and project.pass_percent and (body.score is None or body.score < project.pass_percent):
        raise HTTPException(400, f"To approve the capstone, give a score of at least {project.pass_percent}. Below that, reject it with a reason.")
    row.attempts = tries_used(row)
    row.score = body.score
    row.status, row.feedback = ("reviewed", "") if body.decision == "approve" else ("rejected", reason)
    log_admin(db, admin, "Approved a project" if body.decision == "approve" else "Rejected a project", project.title)
    db.commit()
    return {"id": row.id, "status": row.status, "score": row.score}


# ---------- Admin: dashboard, learners, content, announcements, certificates, Ask Steppy, activity ----------
# EVERY route in this part (and the opportunities, reviews and speed routes above) uses Depends(admin_user), which checks is_admin on the server.
# A learner who types the address gets 403, a signed-out visitor 401. test_main.py walks through every /api/admin route to prove it.


# Writes down what an admin did (who, what, when). The caller commits, so the log line and the change are saved together or not at all.
# Only a short sentence and the name of the thing: never a learner's messages, passwords or private notes.
def log_admin(db: Session, admin: Profile, action: str, target: str = ""):
    db.add(AdminActivity(admin_id=admin.id, admin_name=admin.full_name or "Admin", action=action[:120], target=str(target)[:200]))


# The emails of some learners, read from Supabase's own users table (the "auth" schema; our database login can read it). Emails are not kept in our own tables.
# When that table cannot be read (for example SQLite in tests), the answer is empty and the admin pages simply show names.
def emails_of(db: Session, ids: list):
    if not ids:
        return {}
    try:
        marks = ", ".join(f":i{n}" for n in range(len(ids)))
        rows = db.execute(text(f"select cast(id as text), email from auth.users where cast(id as text) in ({marks})"), {f"i{n}": value for n, value in enumerate(ids)}).all()
    except Exception:
        db.rollback()
        return {}
    return {row[0]: row[1] for row in rows}


# The ids of learners whose email contains a word (used by the learner search)
def ids_with_email_like(db: Session, word: str):
    try:
        rows = db.execute(text("select cast(id as text) from auth.users where lower(email) like :word limit 200"), {"word": f"%{word}%"}).all()
    except Exception:
        db.rollback()
        return []
    return [row[0] for row in rows]


# The last `count` days, oldest first
def last_days(count: int):
    return [date.today() - timedelta(days=count - 1 - n) for n in range(count)]


# How many of each day (from a list of datetimes), for the charts
def per_day(moments: list, days: list):
    counts = {day: 0 for day in days}
    for moment in moments:
        if moment is not None and moment.date() in counts:
            counts[moment.date()] += 1
    return [{"day": day.isoformat(), "label": f"{day.day} {day:%b}", "count": counts[day]} for day in days]


# The dashboard: the numbers that tell you how learning is going
@app.get("/api/admin/dashboard")
def admin_dashboard(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    today = date.today()
    days = last_days(14)
    since = datetime.combine(days[0], datetime.min.time())
    midnight = datetime.combine(today, datetime.min.time())
    joined = [row[0] for row in db.query(Profile.created_at).filter(Profile.created_at >= since)]
    finished = [row[0] for row in db.query(ChapterProgress.completed_at).filter(ChapterProgress.completed_at >= since)]
    active = {row[0] for row in db.query(ChapterProgress.user_id).filter(ChapterProgress.completed_at >= midnight)}
    active |= {row[0] for row in db.query(QuizAttempt.user_id).filter(QuizAttempt.created_at >= midnight)}
    active |= {row[0] for row in db.query(ChatMessage.user_id).filter(ChatMessage.created_at >= midnight, ChatMessage.role == "user")}
    # Quick-check pass rate: an attempt passes when it reaches the pass mark of its lesson (2 of 3, as for learners)
    questions = {chapter_id: count for chapter_id, count in db.query(QuizQuestion.chapter_id, func.count(QuizQuestion.id)).filter(QuizQuestion.chapter_id.is_not(None)).group_by(QuizQuestion.chapter_id)}
    attempts = [(chapter_id, score) for chapter_id, score in db.query(QuizAttempt.chapter_id, QuizAttempt.score).filter(QuizAttempt.chapter_id.is_not(None)) if questions.get(chapter_id)]
    passed = sum(score >= pass_mark(questions[chapter_id]) for chapter_id, score in attempts)
    # Where learners stop: the furthest lesson each learner finished, when they have not finished EVERY lesson of that track (the real count, not the last lesson)
    chapters = {c.id: c for c in db.query(Chapter)}
    lessons_in = Counter(c.track_id for c in chapters.values())
    finished_in: Counter = Counter()
    furthest: dict = {}
    for user_id, chapter_id in db.query(ChapterProgress.user_id, ChapterProgress.chapter_id):
        chapter = chapters.get(chapter_id)
        if chapter:
            finished_in[(user_id, chapter.track_id)] += 1
        if chapter and (user_id not in furthest or chapter.position > furthest[user_id].position):
            furthest[user_id] = chapter
    stops: dict = {}
    for user_id, chapter in furthest.items():
        if finished_in[(user_id, chapter.track_id)] < lessons_in[chapter.track_id]:
            stops[chapter.id] = stops.get(chapter.id, 0) + 1
    where_stop = [{"title": chapters[cid].title, "module": chapters[cid].module, "learners": count} for cid, count in sorted(stops.items(), key=lambda item: -item[1])[:6]]
    return {"learners": db.query(Profile).count(), "new_today": sum(1 for m in joined if m and m.date() == today), "new_week": sum(1 for m in joined if m and m.date() > today - timedelta(days=7)),
            "active_today": len(active), "lessons_completed": db.query(ChapterProgress).count(), "certificates": db.query(Certificate).count(),
            "pass_rate": percent_of(passed, len(attempts)) if attempts else None, "attempts": len(attempts),
            "signups": per_day(joined, days), "completions": per_day(finished, days), "where_stop": where_stop}


# ---- Learners ----

# One learner as the admin list shows them
def learner_row(p: Profile, done: int, total: int, last_active, certificate, email):
    return {"id": p.id, "name": p.full_name or "(no name yet)", "email": email, "track_id": p.track_id, "joined": p.created_at.date().isoformat() if p.created_at else None,
            "lessons_done": done, "lessons_total": total, "percent": percent_of(done, total), "last_active": last_active.date().isoformat() if last_active else None,
            "certificate_id": certificate, "is_admin": p.is_admin, "disabled": p.disabled, "avatar_url": p.avatar_url}


# Search by name or email, 30 at a time
@app.get("/api/admin/learners")
def admin_learners(search: str = "", offset: int = 0, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    query = db.query(Profile)
    word = search.strip().lower()[:80]
    if word:
        query = query.filter(or_(func.lower(Profile.full_name).contains(word), Profile.id.in_(ids_with_email_like(db, word))))
    total = query.count()
    people = query.order_by(Profile.created_at.desc(), Profile.id).offset(max(offset, 0)).limit(30).all()
    ids = [p.id for p in people]
    progress = {user_id: (count, last) for user_id, count, last in db.query(ChapterProgress.user_id, func.count(ChapterProgress.id), func.max(ChapterProgress.completed_at)).filter(ChapterProgress.user_id.in_(ids)).group_by(ChapterProgress.user_id)}
    certificates = {c.user_id: c.id for c in db.query(Certificate).filter(Certificate.user_id.in_(ids))}
    sizes = {track_id: count for track_id, count in db.query(Chapter.track_id, func.count(Chapter.id)).group_by(Chapter.track_id)}
    emails = emails_of(db, ids)
    titles = {track_id: title for track_id, title in db.query(Track.id, Track.title)}
    rows = [learner_row(p, progress.get(p.id, (0, None))[0], sizes.get(p.track_id, 0), progress.get(p.id, (0, None))[1], certificates.get(p.id), emails.get(p.id)) for p in people]
    for row in rows:
        row["track"] = titles.get(row["track_id"], "")
    return {"total": total, "emails_known": bool(emails) or not ids, "learners": rows}


# One learner in detail: progress, XP, streak, certificate
@app.get("/api/admin/learners/{learner_id}")
def admin_learner(learner_id: str, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    p = db.get(Profile, learner_id)
    if not p:
        raise HTTPException(404, "Hmm, we can't find that learner.")
    chapters = track_chapters(db, p.track_id) if p.track_id else []
    rows = my_progress(db, p)
    done = {row.chapter_id for row in rows}
    modules: dict = {}
    for c in chapters:
        modules.setdefault(c.module, []).append(c.id in done)
    modules_done = sum(all(flags) for flags in modules.values())
    certificate = db.query(Certificate).filter_by(user_id=p.id).first()
    track = db.get(Track, p.track_id) if p.track_id else None
    last = max((row.completed_at for row in rows), default=None)
    row = learner_row(p, len(done & {c.id for c in chapters}), len(chapters), last, certificate.id if certificate else None, emails_of(db, [p.id]).get(p.id))
    folio = portfolio_row(db, p.id, needed=False)
    return {**row, "public": bool(p.portfolio_public), "taken_down": bool(folio and folio.taken_down), "slug": folio.slug if folio else "",
            "track": track.title if track else "", "modules_done": modules_done, "modules_total": len(modules), "xp": (len(done) * 10) + (modules_done * 50),
            "streak": streak_of({r.completed_at.date() for r in rows}), "quizzes_taken": db.query(QuizAttempt).filter_by(user_id=p.id).count(),
            "projects_reviewed": db.query(ProjectProgress).filter_by(user_id=p.id, status="reviewed").count(), "goal": p.goal, "hours_per_week": p.hours_per_week}


class FlagIn(BaseModel):
    value: bool


# Tells Supabase to stop (or allow again) this person's login. Returns True when Supabase did it.
def set_login_ban(learner_id: str, banned: bool):
    if not settings.supabase_service_role_key:
        return False
    headers = {"apikey": settings.supabase_service_role_key, "Authorization": f"Bearer {settings.supabase_service_role_key}"}
    try:
        httpx.put(f"{settings.supabase_url}/auth/v1/admin/users/{learner_id}", headers=headers, json={"ban_duration": "876000h" if banned else "none"}, timeout=15).raise_for_status()
    except httpx.HTTPError:
        return False
    return True


# How many admins can still sign in
def working_admins(db: Session):
    return db.query(Profile).filter(Profile.is_admin.is_(True), Profile.disabled.is_(False)).count()


# Pause or allow an account. A paused learner gets "This account has been paused" from every private route at once, and Supabase stops new logins.
@app.put("/api/admin/learners/{learner_id}/disabled")
def admin_disable(learner_id: str, body: FlagIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    p = db.get(Profile, learner_id)
    if not p:
        raise HTTPException(404, "Hmm, we can't find that learner.")
    if body.value and p.id == admin.id:
        raise HTTPException(400, "You can't pause your own account.")
    if body.value and p.is_admin and not p.disabled and working_admins(db) <= 1:
        raise HTTPException(400, "There must always be at least one working admin.")
    p.disabled = body.value
    log_admin(db, admin, "Paused an account" if body.value else "Allowed an account again", p.full_name or p.id)
    db.commit()
    return {"disabled": p.disabled, "login_blocked": set_login_ban(p.id, body.value)}


# Make someone an admin, or take it away (there must always be one admin left)
@app.put("/api/admin/learners/{learner_id}/admin")
def admin_make_admin(learner_id: str, body: FlagIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    p = db.get(Profile, learner_id)
    if not p:
        raise HTTPException(404, "Hmm, we can't find that learner.")
    if body.value and p.disabled:
        raise HTTPException(400, "This account is paused. Allow it again first.")
    if not body.value and p.is_admin and not p.disabled and working_admins(db) <= 1:
        raise HTTPException(400, "There must always be at least one admin. Make someone else an admin first.")
    p.is_admin = body.value
    log_admin(db, admin, "Made someone an admin" if body.value else "Removed admin rights", p.full_name or p.id)
    db.commit()
    return {"is_admin": p.is_admin}


# ---- Content status ----

# Every lesson of every track: is it ready, and what does it have (video, captions, stream, quiz). The thumbnail is checked by the page (the poster files are on the website).
@app.get("/api/admin/content")
def admin_content(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    quiz = {chapter_id: count for chapter_id, count in db.query(QuizQuestion.chapter_id, func.count(QuizQuestion.id)).filter(QuizQuestion.chapter_id.is_not(None)).group_by(QuizQuestion.chapter_id)}
    tracks = []
    for t in db.query(Track).order_by(Track.status, Track.title):
        chapters = track_chapters(db, t.id)
        numbers = numbers_of(chapters)
        lessons = [{"id": c.id, "code": c.code, "title": c.title, "module": c.module, "module_number": numbers[c.id][0], "lesson_number": numbers[c.id][1], "minutes": c.duration_min,
                    "video": bool(c.video_url), "captions": bool(c.captions_url), "hls": bool(c.hls_url), "quiz": quiz.get(c.id, 0), "ready": bool(c.video_url) and quiz.get(c.id, 0) > 0} for c in chapters]
        tracks.append({"id": t.id, "title": t.title, "status": t.status, "lessons": lessons, "ready": sum(item["ready"] for item in lessons)})
    return tracks


# ---- Notify me ----

# The learners who asked to be told when a track is ready
@app.get("/api/admin/interest/{track_id}")
def admin_interest_learners(track_id: str, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    rows = db.query(TrackInterest, Profile).join(Profile, Profile.id == TrackInterest.user_id).filter(TrackInterest.track_id == track_id).order_by(TrackInterest.created_at.desc()).all()
    emails = emails_of(db, [p.id for _, p in rows])
    return [{"id": p.id, "name": p.full_name or "(no name yet)", "email": emails.get(p.id), "asked_on": i.created_at.date().isoformat()} for i, p in rows]


# ---- Announcements ----

class AnnouncementIn(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    link: str = Field(default="", max_length=500)
    starts_on: date
    ends_on: date | None = None


# One announcement with its state: scheduled (starts later), live, or ended
def announcement_json(a: Announcement):
    today = date.today()
    state = "scheduled" if a.starts_on > today else "ended" if a.ends_on and a.ends_on < today else "live"
    return {"id": a.id, "text": a.text, "link": a.link, "starts_on": a.starts_on.isoformat(), "ends_on": a.ends_on.isoformat() if a.ends_on else None, "state": state}


# Stops a bad announcement before it reaches the database
def check_announcement(body: AnnouncementIn):
    if not body.text.strip():
        raise HTTPException(400, "Please write the announcement.")
    if body.link and not body.link.startswith("https://"):
        raise HTTPException(400, "The link must start with https://")
    if body.ends_on and body.ends_on < body.starts_on:
        raise HTTPException(400, "The end date can't be before the start date.")


@app.get("/api/admin/announcements")
def admin_announcements(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    return [announcement_json(a) for a in db.query(Announcement).order_by(Announcement.starts_on.desc(), Announcement.id.desc())]


@app.post("/api/admin/announcements")
def admin_announcement_add(body: AnnouncementIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    check_announcement(body)
    a = Announcement(text=body.text.strip(), link=body.link, starts_on=body.starts_on, ends_on=body.ends_on, created_by=admin.full_name)
    db.add(a)
    log_admin(db, admin, "Created an announcement", body.text.strip()[:60])
    db.commit()
    return announcement_json(a)


@app.put("/api/admin/announcements/{announcement_id}")
def admin_announcement_edit(announcement_id: int, body: AnnouncementIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    a = db.get(Announcement, announcement_id)
    if not a:
        raise HTTPException(404, "Hmm, we can't find that announcement.")
    check_announcement(body)
    a.text, a.link, a.starts_on, a.ends_on = body.text.strip(), body.link, body.starts_on, body.ends_on
    log_admin(db, admin, "Edited an announcement", a.text[:60])
    db.commit()
    return announcement_json(a)


@app.delete("/api/admin/announcements/{announcement_id}")
def admin_announcement_delete(announcement_id: int, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    a = db.get(Announcement, announcement_id)
    if not a:
        raise HTTPException(404, "Hmm, we can't find that announcement.")
    log_admin(db, admin, "Deleted an announcement", a.text[:60])
    db.query(AnnouncementDismissal).filter_by(announcement_id=a.id).delete()
    db.delete(a)
    db.commit()
    return {"deleted": True}


# For learners: the banners that are live now and that this learner has not dismissed (at most 3)
@app.get("/api/announcements")
def my_announcements(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    today = date.today()
    dismissed = {row.announcement_id for row in db.query(AnnouncementDismissal).filter_by(user_id=user.id)}
    live = db.query(Announcement).filter(Announcement.starts_on <= today, or_(Announcement.ends_on.is_(None), Announcement.ends_on >= today)).order_by(Announcement.id.desc()).all()
    return [{"id": a.id, "text": a.text, "link": a.link} for a in live if a.id not in dismissed][:3]


# A learner closes a banner (it does not come back for them)
@app.post("/api/announcements/{announcement_id}/dismiss")
def dismiss_announcement(announcement_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if db.get(Announcement, announcement_id) and not db.query(AnnouncementDismissal).filter_by(user_id=user.id, announcement_id=announcement_id).first():
        db.add(AnnouncementDismissal(user_id=user.id, announcement_id=announcement_id))
        db.commit()
    return {"dismissed": True}


# ---- Certificates, Ask Steppy, Activity ----

# Looks up a certificate by its ID: is it real, and whose is it
@app.get("/api/admin/certificates/{code}")
def admin_certificate(code: str, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    certificate = db.get(Certificate, code.strip().upper()[:40])
    if not certificate:
        return {"valid": False}
    p = db.get(Profile, certificate.user_id)
    track = db.get(Track, certificate.track_id)
    return {"valid": True, "id": certificate.id, "name": p.full_name if p else "", "email": emails_of(db, [certificate.user_id]).get(certificate.user_id), "learner_id": certificate.user_id,
            "track": track.title if track else "", "issued_on": certificate.issued_at.date().isoformat()}


# Ask Steppy in numbers: questions a day, and how often the hourly limit stopped someone. Never what anyone asked.
@app.get("/api/admin/steppy")
def admin_steppy(admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    days = last_days(14)
    since = datetime.combine(days[0], datetime.min.time())
    asked = db.query(ChatMessage.created_at, ChatMessage.user_id, ChatMessage.kind).filter(ChatMessage.role == "user", ChatMessage.created_at >= since).all()
    guide = [row[0] for row in asked if row[2] == "guide"]
    hits = db.query(AiLimitHit.created_at, AiLimitHit.user_id).filter(AiLimitHit.created_at >= since).all()
    return {"per_day": per_day(guide, days), "limit_hits_per_day": per_day([row[0] for row in hits], days), "questions": len(guide), "coach_questions": sum(row[2] == "coach" for row in asked),
            "learners_asking": len({row[1] for row in asked}), "limit_hits": len(hits), "learners_limited": len({row[1] for row in hits}), "limit_per_hour": settings.ai_limit_per_hour}


# The admin action log, newest first, 50 at a time
@app.get("/api/admin/activity")
def admin_activity(offset: int = 0, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    rows = db.query(AdminActivity).order_by(AdminActivity.id.desc()).offset(max(offset, 0)).limit(51).all()
    return {"more": len(rows) > 50, "items": [{"id": r.id, "who": r.admin_name, "action": r.action, "target": r.target, "when": r.created_at.isoformat()} for r in rows[:50]]}
