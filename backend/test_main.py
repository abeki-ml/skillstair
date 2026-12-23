import os
import tempfile

# Test settings: a throwaway database, no real keys. Set before importing the app.
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import inspect  # noqa: E402

from database import Chapter, Profile, Project, QuizQuestion, SessionLocal, Track, create_tables, engine, get_db  # noqa: E402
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
