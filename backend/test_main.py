import os
import tempfile

# Test settings: a throwaway database, no real keys. Set before importing the app.
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import inspect  # noqa: E402

from database import Chapter, Project, QuizQuestion, SessionLocal, Track, create_tables, engine  # noqa: E402
from main import app  # noqa: E402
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
