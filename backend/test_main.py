import os
import tempfile

# Test settings: a throwaway database, no real keys. Set before importing the app.
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import inspect  # noqa: E402

from database import Chapter, ChapterProgress, Profile, Project, QuizQuestion, SessionLocal, Track, create_tables, engine, get_db  # noqa: E402
from fastapi import Depends  # noqa: E402
from main import app, current_user  # noqa: E402
from seed import seed  # noqa: E402


# The health route answers {"status": "ok"}
def test_health():
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


# All the tables are made
def test_tables_are_made():
    create_tables()
    names = set(inspect(engine).get_table_names())
    wanted = {"profiles", "tracks", "chapters", "quiz_questions", "quiz_attempts", "chapter_progress", "projects",
              "project_progress", "chat_messages", "opportunities", "saved_opportunities", "certificates"}
    assert wanted <= names


# Seeding loads content.json, and running it twice adds nothing new
def test_seed_loads_content_once():
    seed()
    seed()
    with SessionLocal() as db:
        assert db.query(Track).count() == 5
        assert db.query(Track).filter_by(status="active").count() == 1
        assert db.query(Chapter).count() == 41
        assert db.query(Project).count() == 3
        assert db.query(QuizQuestion).filter(QuizQuestion.chapter_id.is_not(None)).count() == 6


# ---------- Stage 3: login and track ----------


# Pretends a user is logged in (so tests need no real Supabase token)
def login_as(user_id, admin=False):
    def fake(db=Depends(get_db)):
        profile = db.get(Profile, user_id) or Profile(id=user_id, full_name="Test " + user_id)
        profile.is_admin = admin
        db.add(profile)
        db.commit()
        return profile
    app.dependency_overrides[current_user] = fake
    return TestClient(app)


# Puts the real login check back
def logout():
    app.dependency_overrides.clear()


# No token means 401
def test_no_token_is_401():
    logout()
    assert TestClient(app).get("/api/me").status_code == 401


# A bad token means 401
def test_bad_token_is_401():
    logout()
    response = TestClient(app).get("/api/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401


# A learner can choose an open track, but not a coming-soon or unknown one
def test_choose_track():
    seed()
    client = login_as("u1")
    assert client.put("/api/me/track", json={"track_id": "machine-learning"}).json()["track_id"] == "machine-learning"
    assert client.put("/api/me/track", json={"track_id": "data-analysis"}).status_code == 400
    assert client.put("/api/me/track", json={"track_id": "nope"}).status_code == 404
    assert client.get("/api/me").json()["track_id"] == "machine-learning"
    logout()


# ---------- Stage 4: learning ----------


# Gives chapters 1 and 2 a video link, and returns the ids of chapters 1, 2, 3 (as plain numbers)
def prepare_chapters():
    seed()
    with SessionLocal() as db:
        first = db.query(Chapter).order_by(Chapter.position).limit(3).all()
        for chapter in first[:2]:
            chapter.video_url = "https://example.com/video.mp4"
        db.commit()
        return [c.id for c in first]


# Progress is saved per user
def test_progress_is_per_user():
    one, two, _ = prepare_chapters()
    alice = login_as("alice")
    alice.put("/api/me/track", json={"track_id": "machine-learning"})
    assert alice.post(f"/api/chapters/{one}/done").json()["next_id"] == two
    assert alice.get("/api/learn").json()["done"] == 1
    bob = login_as("bob")
    bob.put("/api/me/track", json={"track_id": "machine-learning"})
    assert bob.get("/api/learn").json()["done"] == 0
    logout()


# Learners go in order, a chapter without video cannot be finished, admins can open anything
def test_order_and_video_rules():
    one, two, three = prepare_chapters()
    carol = login_as("carol")
    carol.put("/api/me/track", json={"track_id": "machine-learning"})
    assert carol.get(f"/api/chapters/{two}").status_code == 403
    assert carol.post(f"/api/chapters/{two}/done").status_code == 403
    carol.post(f"/api/chapters/{one}/done")
    carol.post(f"/api/chapters/{two}/done")
    assert carol.post(f"/api/chapters/{three}/done").status_code == 400
    dan = login_as("dan", admin=True)
    dan.put("/api/me/track", json={"track_id": "machine-learning"})
    assert dan.get(f"/api/chapters/{three}").status_code == 200
    logout()


# A quick-check answer is saved, and the right answer is shown only after answering
def test_quick_check_answers():
    one, _, _ = prepare_chapters()
    erin = login_as("erin")
    erin.put("/api/me/track", json={"track_id": "machine-learning"})
    question = erin.get(f"/api/chapters/{one}").json()["questions"][0]
    assert question["chosen"] is None and question["correct_index"] is None
    result = erin.post(f"/api/chapters/{one}/answer", json={"question_id": question["id"], "chosen": 0}).json()
    assert result["correct"] is True
    assert erin.get(f"/api/chapters/{one}").json()["questions"][0]["chosen"] == 0
    assert erin.post(f"/api/chapters/{one}/answer", json={"question_id": question["id"], "chosen": 9}).status_code == 400
    logout()


# ---------- Stage 5: projects and the Project Coach ----------


# Marks every chapter up to (and including) a lesson code as finished for a user
def finish_up_to(user_id, code):
    seed()
    with SessionLocal() as db:
        db.merge(Profile(id=user_id, full_name=user_id, track_id="machine-learning"))
        db.flush()
        stop = db.query(Chapter).filter_by(code=code).one().position
        for chapter in db.query(Chapter).filter(Chapter.position <= stop):
            db.add(ChapterProgress(user_id=user_id, chapter_id=chapter.id))
        db.commit()


# A project is locked until its chapter is done, and locked projects cannot be opened
def test_project_unlock():
    seed()
    frank = login_as("frank")
    frank.put("/api/me/track", json={"track_id": "machine-learning"})
    projects = frank.get("/api/projects").json()
    assert [p["status"] for p in projects] == ["locked"] * 3
    assert frank.get(f"/api/projects/{projects[0]['id']}").status_code == 403
    finish_up_to("grace", "ml-m3-l5")
    grace = login_as("grace")
    assert grace.get("/api/projects").json()[0]["status"] == "open"
    logout()


# Milestones go in order, work is saved per user, and the last one goes for review
def test_milestones():
    finish_up_to("heidi", "ml-m3-l5")
    heidi = login_as("heidi")
    pid = heidi.get("/api/projects").json()[0]["id"]
    assert heidi.put(f"/api/projects/{pid}/milestones/1", json={"submission": "x"}).status_code == 400
    assert heidi.put(f"/api/projects/{pid}/milestones/0", json={"submission": "  "}).status_code == 400
    detail = heidi.put(f"/api/projects/{pid}/milestones/0", json={"submission": "I read the brief"}).json()
    assert detail["milestones"][0]["status"] == "done" and detail["current"] == 1
    for n in range(1, 6):
        detail = heidi.put(f"/api/projects/{pid}/milestones/{n}", json={"submission": "done"}).json()
    assert detail["status"] == "submitted"
    finish_up_to("ivan", "ml-m3-l5")
    ivan = login_as("ivan")
    assert ivan.get(f"/api/projects/{pid}").json()["milestones"][0]["status"] == "todo"
    logout()


# The coach answers (AI mocked), keeps the chat, and the hourly limit works
def test_coach(monkeypatch):
    import ai
    monkeypatch.setattr(ai, "ask_groq", lambda messages, tools=None: {"content": "Which column would you check first?"})
    finish_up_to("judy", "ml-m3-l5")
    judy = login_as("judy")
    pid = judy.get("/api/projects").json()[0]["id"]
    assert judy.post(f"/api/projects/{pid}/coach", json={"message": "Help me start"}).json()["reply"].startswith("Which column")
    assert len(judy.get(f"/api/projects/{pid}").json()["messages"]) == 2
    monkeypatch.setattr(ai.settings, "ai_limit_per_hour", 1)
    assert judy.post(f"/api/projects/{pid}/coach", json={"message": "again"}).status_code == 429
    logout()


# When Groq is down the learner gets a friendly 503, not a crash
def test_coach_when_ai_is_down(monkeypatch):
    import ai, httpx
    monkeypatch.setattr(ai.settings, "groq_api_key", "x")
    monkeypatch.setattr(ai.httpx, "post", lambda *a, **k: (_ for _ in ()).throw(httpx.ConnectError("down")))
    finish_up_to("karl", "ml-m3-l5")
    karl = login_as("karl")
    pid = karl.get("/api/projects").json()[0]["id"]
    response = karl.post(f"/api/projects/{pid}/coach", json={"message": "hi"})
    assert response.status_code == 503 and "busy" in response.json()["detail"]
    logout()
