from contextlib import asynccontextmanager
from datetime import date, timedelta
from math import ceil

import ai
import httpx
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import Chapter, ChapterProgress, ChatMessage, Opportunity, Profile, Project, ProjectProgress, QuizAttempt, QuizQuestion, SavedOpportunity, Track, create_tables, get_db, now, settings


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
    # Each project sits after the module that holds its unlock chapter
    for project in db.query(Project).filter_by(track_id=user.track_id).order_by(Project.position):
        code_module = next((c.module for c in chapters if c.code == project.unlock_after), None)
        at = max((i for i, st in enumerate(steps) if st["title"] == code_module), default=len(steps) - 1)
        steps.insert(at + 1, {"kind": "project", **project_summary(db, user, project, chapters, done)})
    for step in [st for st in steps if st["kind"] == "module"]:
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


# ---------- Projects and the Project Coach ----------


class SubmissionIn(BaseModel):
    submission: str


class MessageIn(BaseModel):
    message: str


# Short facts about one project for this learner: status, steps done, score, unlock note
def project_summary(db: Session, user: Profile, project: Project, chapters: list, done: set):
    rows = {r.milestone: r for r in db.query(ProjectProgress).filter_by(user_id=user.id, project_id=project.id)}
    last = rows.get(len(project.milestones) - 1)
    unlock = next((c for c in chapters if c.code == project.unlock_after), None)
    unlocked = user.is_admin or (unlock is not None and unlock.id in done)
    status = last.status if last and last.status in ("submitted", "reviewed") else "progress" if rows else "open" if unlocked else "locked"
    return {"id": project.id, "position": project.position, "title": project.title, "status": status, "steps_done": len(rows),
            "steps_total": len(project.milestones), "score": last.score if last else None, "pass_percent": project.pass_percent,
            "capstone": project.marking is not None, "unlocked": unlocked, "unlock_text": f"Unlocks after chapter {unlock.position}" if unlock else ""}


# Finds a project of the learner's track
def find_project(db: Session, user: Profile, project_id: int):
    project = db.get(Project, project_id)
    if not project or project.track_id != user.track_id:
        raise HTTPException(404, "We could not find that project.")
    return project


# The 3 projects of the learner's track
@app.get("/api/projects")
def list_projects(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    chapters, done, _ = chapter_state(db, user)
    projects = db.query(Project).filter_by(track_id=user.track_id).order_by(Project.position).all()
    return [project_summary(db, user, p, chapters, done) for p in projects]


# One project: brief, milestones with the learner's work, marking and the coach chat
@app.get("/api/projects/{project_id}")
def get_project(project_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project = find_project(db, user, project_id)
    chapters, done, _ = chapter_state(db, user)
    summary = project_summary(db, user, project, chapters, done)
    if not summary["unlocked"]:
        raise HTTPException(403, summary["unlock_text"] or "This project is locked.")
    rows = {r.milestone: r for r in db.query(ProjectProgress).filter_by(user_id=user.id, project_id=project.id)}
    milestones = [{"title": m, "status": rows[i].status if i in rows else "todo", "submission": rows[i].submission if i in rows else ""} for i, m in enumerate(project.milestones)]
    messages = db.query(ChatMessage).filter_by(user_id=user.id, kind="coach", project_id=project.id).order_by(ChatMessage.id).all()
    return {**summary, "brief": project.brief, "suggested_data": project.suggested_data, "marking": project.marking, "milestones": milestones,
            "current": next((i for i, m in enumerate(milestones) if m["status"] == "todo"), len(milestones) - 1),
            "messages": [{"role": m.role, "content": m.content} for m in messages]}


# Saves the learner's work (text or a link) for one milestone. The last milestone sends it for review.
@app.put("/api/projects/{project_id}/milestones/{number}")
def save_milestone(project_id: int, number: int, body: SubmissionIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project = find_project(db, user, project_id)
    get_project(project_id, user, db)
    text = body.submission.strip()
    rows = {r.milestone: r for r in db.query(ProjectProgress).filter_by(user_id=user.id, project_id=project.id)}
    if not 0 <= number < len(project.milestones):
        raise HTTPException(404, "We could not find that milestone.")
    if number > 0 and (number - 1) not in rows:
        raise HTTPException(400, "Finish the milestone before this one first.")
    if not text or len(text) > 5000:
        raise HTTPException(400, "Write a short note or paste a link (up to 5000 characters).")
    row = rows.get(number)
    if row and row.status == "reviewed":
        raise HTTPException(400, "This milestone was already reviewed, so it cannot be changed.")
    if not row:
        row = ProjectProgress(user_id=user.id, project_id=project.id, milestone=number)
        db.add(row)
    row.submission = text
    row.status = "submitted" if number == len(project.milestones) - 1 else "done"
    db.commit()
    return get_project(project_id, user, db)


# The Project Coach answers a message about the current milestone
@app.post("/api/projects/{project_id}/coach")
def ask_coach(project_id: int, body: MessageIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    project = find_project(db, user, project_id)
    detail = get_project(project_id, user, db)
    text = body.message.strip()
    if not text or len(text) > 6000:
        raise HTTPException(400, "Write a message (up to 6000 characters).")
    return {"reply": ai.coach(db, user, project, db.get(Track, user.track_id).title, detail["current"], text)}


# ---------- Opportunities ----------

TYPES = ["Job", "Internship", "Event", "Scholarship", "Training"]


class OpportunityIn(BaseModel):
    title: str
    organisation: str
    type: str
    location: str = ""
    deadline: date | None = None
    official_link: str
    track_id: str | None = None
    description: str = ""
    how_checked: str
    status: str = "draft"


# An opportunity as the website needs it
def opportunity_json(o: Opportunity, track_id: str | None, saved: set):
    return {"id": o.id, "title": o.title, "organisation": o.organisation, "type": o.type, "location": o.location,
            "deadline": o.deadline.isoformat() if o.deadline else None, "deadline_text": f"{o.deadline.day} {o.deadline:%b}" if o.deadline else "",
            "official_link": o.official_link, "description": o.description, "flyer_url": o.flyer_url, "track_id": o.track_id,
            "matches_track": o.track_id is not None and o.track_id == track_id, "saved": o.id in saved}


# Published opportunities that have not passed their deadline
def visible_opportunities(db: Session):
    return db.query(Opportunity).filter(Opportunity.status == "published", or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today()))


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
             and (not type or o.type.lower() == type.lower())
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
        raise HTTPException(404, "We could not find this opportunity. It may have closed.")
    return opportunity_json(o, user.track_id, saved_ids(db, user))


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
    if body.track_id and not db.get(Track, body.track_id):
        raise HTTPException(400, "Choose a track from the list.")


# Copies the form fields onto an opportunity row
def fill_opportunity(o: Opportunity, body: OpportunityIn):
    for field in ("title", "organisation", "type", "location", "deadline", "official_link", "description", "how_checked", "status"):
        setattr(o, field, getattr(body, field))
    o.track_id = body.track_id or None


# An opportunity with the admin-only fields too
def admin_json(o: Opportunity):
    return {**opportunity_json(o, None, set()), "how_checked": o.how_checked, "status": o.status}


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
    db.commit()
    return admin_json(o)


# Change an opportunity (also used to publish and unpublish)
@app.put("/api/admin/opportunities/{opportunity_id}")
def admin_edit(opportunity_id: int, body: OpportunityIn, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    o = db.get(Opportunity, opportunity_id)
    if not o:
        raise HTTPException(404, "We could not find this opportunity.")
    check_opportunity(body, db)
    fill_opportunity(o, body)
    db.commit()
    return admin_json(o)


# Upload the flyer picture (the image itself is the request body) to Supabase Storage
@app.put("/api/admin/opportunities/{opportunity_id}/flyer")
async def admin_flyer(opportunity_id: int, request: Request, admin: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    o = db.get(Opportunity, opportunity_id)
    kind = request.headers.get("content-type", "")
    image = await request.body()
    if not o:
        raise HTTPException(404, "We could not find this opportunity.")
    if kind not in ("image/jpeg", "image/png", "image/webp") or not image or len(image) > 5_000_000:
        raise HTTPException(400, "Please upload a JPG, PNG or WebP picture under 5 MB.")
    if not settings.supabase_service_role_key:
        raise HTTPException(503, "Picture upload is not set up yet.")
    name = f"flyer-{o.id}-{int(now().timestamp())}.{kind.split('/')[1]}"
    headers = {"Authorization": f"Bearer {settings.supabase_service_role_key}", "Content-Type": kind, "x-upsert": "true"}
    try:
        httpx.post(f"{settings.supabase_url}/storage/v1/object/{settings.flyer_bucket}/{name}", headers=headers, content=image, timeout=30).raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, "We could not upload the picture. Please try again.")
    o.flyer_url = f"{settings.supabase_url}/storage/v1/object/public/{settings.flyer_bucket}/{name}"
    db.commit()
    return admin_json(o)


# ---------- The AI Guide ----------


# The Guide's tools. Each one reads only this learner's data and our own database.
def guide_tools(db: Session, user: Profile):
    def search_opportunities(query: str = "", type: str = ""):
        found = list_opportunities(search=query, type=type, limit=8, user=user, db=db)
        return [{"id": o["id"], "title": o["title"], "organisation": o["organisation"], "type": o["type"], "location": o["location"],
                 "deadline": o["deadline"], "official_link": o["official_link"], "fits_my_track": o["matches_track"]} for o in found]

    def get_my_progress():
        data = learn(user=user, db=db)
        return {k: data.get(k) for k in ("track", "done", "total", "needed", "streak", "next")}

    def get_track_info():
        track = db.get(Track, user.track_id)
        if not track:
            return {"error": "The learner has not chosen a track yet."}
        modules = {}
        for c in db.query(Chapter).filter_by(track_id=track.id):
            modules[c.module] = modules.get(c.module, 0) + 1
        return {"title": track.title, "level": track.level, "summary": track.summary, "modules_and_chapter_counts": modules, "certificate_rules": track.rules}

    def get_my_projects():
        return [{k: p[k] for k in ("title", "status", "steps_done", "steps_total", "unlock_text")} for p in list_projects(user=user, db=db)]

    return {f.__name__: f for f in (search_opportunities, get_my_progress, get_track_info, get_my_projects)}


# The saved Guide chat
@app.get("/api/guide")
def guide_history(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    messages = db.query(ChatMessage).filter_by(user_id=user.id, kind="guide").order_by(ChatMessage.id).all()
    return [{"role": m.role, "content": m.content} for m in messages]


# Ask the Guide a question
@app.post("/api/guide")
def ask_guide(body: MessageIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    text = body.message.strip()
    if not text or len(text) > 2000:
        raise HTTPException(400, "Write a question (up to 2000 characters).")
    return ai.guide(db, user, text, guide_tools(db, user))
