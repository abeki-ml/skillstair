import os
import tempfile

import pytest

# Test settings: a throwaway database, no real keys. Set before importing the app.
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"

from datetime import date, timedelta  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import inspect, text  # noqa: E402

from database import Chapter, ChapterProgress, Profile, Project, ProjectProgress, QuizAttempt, QuizQuestion, SessionLocal, Track, clear_static, create_tables, engine, get_db  # noqa: E402
from fastapi import Depends  # noqa: E402
from main import app, current_user  # noqa: E402
from seed import seed  # noqa: E402


# The health route answers {"status": "ok"}
# Every test starts with an empty in-memory copy of the course content (tests change the database directly)
@pytest.fixture(autouse=True)
def fresh_memory():
    clear_static()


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
        assert db.query(Track).count() == 6
        assert db.query(Track).filter_by(status="active").count() == 2
        assert db.query(Chapter).filter_by(track_id="machine-learning").count() == 41
        assert db.query(Chapter).filter_by(track_id="sample-course").count() == 3
        assert db.query(Project).count() == 3
        assert db.query(QuizQuestion).filter(QuizQuestion.chapter_id.is_not(None)).count() == 15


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
        first = db.query(Chapter).filter_by(track_id="machine-learning").order_by(Chapter.position).limit(3).all()
        for chapter in first[:2]:
            chapter.video_url = "https://example.com/video.mp4"
        db.commit()
        return [c.id for c in first]


# The answers for a chapter's quick check: every right, or the first `wrong` of them wrong
def answers_for(chapter_id, wrong=0):
    with SessionLocal() as db:
        questions = db.query(QuizQuestion).filter_by(chapter_id=chapter_id).order_by(QuizQuestion.position).all()
        return {q.id: (q.correct + 1) % len(q.options) if i < wrong else q.correct for i, q in enumerate(questions)}


# Passes the quick check of one chapter (the learner must already be allowed to open it)
def pass_quiz(client, chapter_id):
    return client.post(f"/api/chapters/{chapter_id}/quiz", json={"answers": answers_for(chapter_id)}).json()


# Progress is saved per user
def test_progress_is_per_user():
    one, two, _ = prepare_chapters()
    alice = login_as("alice")
    alice.put("/api/me/track", json={"track_id": "machine-learning"})
    assert pass_quiz(alice, one)["next_id"] == two
    assert alice.get("/api/learn").json()["done"] == 1
    bob = login_as("bob")
    bob.put("/api/me/track", json={"track_id": "machine-learning"})
    assert bob.get("/api/learn").json()["done"] == 0
    logout()


# Learners go in order, a chapter without a quick check needs a video, admins can open anything
def test_order_and_video_rules():
    one, two, three = prepare_chapters()
    carol = login_as("carol")
    carol.put("/api/me/track", json={"track_id": "machine-learning"})
    assert carol.get(f"/api/chapters/{two}").status_code == 403
    assert carol.post(f"/api/chapters/{two}/done").status_code == 403
    pass_quiz(carol, one)
    pass_quiz(carol, two)
    assert carol.post(f"/api/chapters/{three}/done").status_code == 400
    dan = login_as("dan", admin=True)
    dan.put("/api/me/track", json={"track_id": "machine-learning"})
    assert dan.get(f"/api/chapters/{three}").status_code == 200
    logout()


# The next lesson stays locked until the quick check is passed (2 of 3), and "done" cannot be used to skip it
def test_next_lesson_locked_until_quiz_passed():
    one, two, _ = prepare_chapters()
    erin = login_as("erin")
    erin.put("/api/me/track", json={"track_id": "machine-learning"})
    first = erin.get(f"/api/chapters/{one}").json()
    assert first["quiz"]["need"] == 2 and first["quiz"]["right"] is None
    assert first["questions"][0]["correct_index"] is None
    assert erin.get(f"/api/chapters/{two}").status_code == 403
    assert erin.post(f"/api/chapters/{one}/done").status_code == 400
    result = erin.post(f"/api/chapters/{one}/quiz", json={"answers": answers_for(one, wrong=2)}).json()
    assert result["passed"] is False and result["quiz"]["right"] == 1
    assert erin.get(f"/api/chapters/{two}").status_code == 403
    assert erin.post(f"/api/chapters/{one}/quiz", json={"answers": {}}).status_code == 400
    assert erin.get(f"/api/chapters/{two}").status_code == 403
    logout()


# 2 of 3 passes, the pass is saved, and the next lesson opens
def test_passing_unlocks_next_lesson():
    one, two, _ = prepare_chapters()
    finn = login_as("finn")
    finn.put("/api/me/track", json={"track_id": "machine-learning"})
    result = finn.post(f"/api/chapters/{one}/quiz", json={"answers": answers_for(one, wrong=1)}).json()
    assert result["passed"] is True and result["quiz"]["right"] == 2
    assert result["questions"][0]["explanation"] and result["questions"][0]["correct_index"] is not None
    assert finn.get(f"/api/chapters/{two}").status_code == 200
    with SessionLocal() as db:
        assert db.query(ChapterProgress).filter_by(user_id="finn", chapter_id=one).count() == 1
    again = finn.get(f"/api/chapters/{one}").json()
    assert again["done"] is True and again["quiz"]["right"] == 2
    logout()


# A learner can retake the quick check as often as they like, and a later bad try does not undo a pass
def test_unlimited_retakes():
    one, two, _ = prepare_chapters()
    gina = login_as("gina")
    gina.put("/api/me/track", json={"track_id": "machine-learning"})
    for _ in range(4):
        assert gina.post(f"/api/chapters/{one}/quiz", json={"answers": answers_for(one, wrong=3)}).json()["passed"] is False
    assert gina.get(f"/api/chapters/{two}").status_code == 403
    assert pass_quiz(gina, one)["passed"] is True
    assert gina.post(f"/api/chapters/{one}/quiz", json={"answers": answers_for(one, wrong=3)}).json()["passed"] is False
    assert gina.get(f"/api/chapters/{two}").status_code == 200
    with SessionLocal() as db:
        assert db.query(QuizAttempt).filter_by(user_id="gina", chapter_id=one).count() == 1
        assert db.query(ChapterProgress).filter_by(user_id="gina", chapter_id=one).count() == 1
    logout()


# The ids of the 3 sample lessons, in order
def sample_ids():
    seed()
    with SessionLocal() as db:
        return [c.id for c in db.query(Chapter).filter_by(track_id="sample-course").order_by(Chapter.position)]


# The lesson page gets the outline (modules, lesson states, progress) and the transcript from the database
def test_outline_and_transcript():
    one, two, three = sample_ids()
    hana = login_as("hana")
    hana.put("/api/me/track", json={"track_id": "sample-course"})
    lesson = hana.get(f"/api/chapters/{one}").json()
    assert lesson["course"] == "Sample course (for testing)" and lesson["transcript"].startswith("Sample transcript") and lesson["previous_id"] is None and lesson["next_id"] == two
    outline = lesson["outline"]
    assert (outline["done"], outline["total"], outline["percent"]) == (0, 3, 0)
    assert len(outline["modules"]) == 1 and outline["modules"][0]["complete"] is False
    assert [l["state"] for l in outline["modules"][0]["lessons"]] == ["open", "locked", "locked"]
    assert outline["modules"][0]["lessons"][0]["has_quiz"] is True and outline["modules"][0]["lessons"][0]["minutes"] == 3
    pass_quiz(hana, one)
    after = hana.get(f"/api/chapters/{two}").json()
    assert after["previous_id"] == one and (after["outline"]["done"], after["outline"]["percent"]) == (1, 33)
    assert [l["state"] for l in after["outline"]["modules"][0]["lessons"]] == ["done", "open", "locked"]
    assert hana.get(f"/api/chapters/{three}").status_code == 403
    logout()


# Progress percent is rounded the same way everywhere (.5 goes up)
def test_percent_rounding():
    from main import percent_of
    assert [percent_of(d, 13) for d in (0, 2, 13)] == [0, 15, 100]
    assert percent_of(1, 8) == 13 and percent_of(1, 3) == 33 and percent_of(2, 3) == 67 and percent_of(0, 0) == 0


# Finishing the last lesson of a module earns the badge flag, finishing the course says so, and repeats do not celebrate again
def test_module_and_course_done_flags():
    one, two, three = sample_ids()
    ivy = login_as("ivy")
    ivy.put("/api/me/track", json={"track_id": "sample-course"})
    first = pass_quiz(ivy, one)
    assert first["first_pass"] is True and first["module_done"] is False and first["course_done"] is False
    assert pass_quiz(ivy, two)["module_done"] is False
    last = pass_quiz(ivy, three)
    assert last["module_done"] is True and last["course_done"] is True and last["module"] == "Sample module: your first steps"
    again = pass_quiz(ivy, three)
    assert again["first_pass"] is False and again["module_done"] is False and again["course_done"] is False
    assert ivy.get(f"/api/chapters/{three}").json()["outline"]["percent"] == 100
    assert ivy.get("/api/learn").json()["percent"] == 100
    logout()


# A lesson with no quick check but with a video is finished with Mark complete, and that also saves and unlocks
def test_mark_complete_for_a_lesson_without_a_quiz():
    one, two, three = sample_ids()
    with SessionLocal() as db:
        db.query(QuizQuestion).filter_by(chapter_id=two).delete()
        db.get(Chapter, two).video_url = "https://example.com/video.mp4"
        db.commit()
    jo = login_as("jo")
    jo.put("/api/me/track", json={"track_id": "sample-course"})
    pass_quiz(jo, one)
    result = jo.post(f"/api/chapters/{two}/done").json()
    assert result["done"] is True and result["first_pass"] is True and result["next_id"] == three
    assert jo.get(f"/api/chapters/{three}").status_code == 200
    assert jo.post(f"/api/chapters/{two}/done").json()["first_pass"] is False
    seed()
    logout()


# An older database without the transcript column gets it added when the tables are made
def test_old_chapters_table_gets_the_transcript_column():
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE chapters DROP COLUMN transcript"))
    assert "transcript" not in [c["name"] for c in inspect(engine).get_columns("chapters")]
    create_tables()
    assert "transcript" in [c["name"] for c in inspect(engine).get_columns("chapters")]


# Counts the database queries a request makes
def count_queries(call):
    from sqlalchemy import event
    seen = []
    def note(conn, cursor, statement, params, context, executemany):
        seen.append(statement)
    event.listen(engine, "before_cursor_execute", note)
    try:
        call()
    finally:
        event.remove(engine, "before_cursor_execute", note)
    return len(seen)


# Speed: the quiz answer does not re-read every chapter after saving (it used to make about 50 queries)
def test_quiz_makes_few_queries():
    one, two, three = sample_ids()
    kai = login_as("kai")
    kai.put("/api/me/track", json={"track_id": "sample-course"})
    kai.get(f"/api/chapters/{one}")
    assert count_queries(lambda: kai.post(f"/api/chapters/{one}/quiz", json={"answers": answers_for(one)})) <= 10
    logout()


# Speed: course content is kept in memory, so a second look at the learning path asks the database for much less
def test_course_content_is_kept_in_memory():
    one, _, _ = sample_ids()
    lea = login_as("lea")
    lea.put("/api/me/track", json={"track_id": "sample-course"})
    first = count_queries(lambda: lea.get("/api/learn"))
    second = count_queries(lambda: lea.get("/api/learn"))
    assert second < first and second <= 3
    seed()  # seeding clears the memory, so new content shows at once
    assert count_queries(lambda: lea.get("/api/learn")) == first
    logout()


# Speed: one request gives the main screens everything (me, path, projects, opportunities and the next lesson)
def test_bootstrap_gives_the_main_screens_in_one_answer():
    one, two, three = sample_ids()
    mo = login_as("mo")
    mo.put("/api/me/track", json={"track_id": "sample-course"})
    answer = mo.get("/api/bootstrap").json()
    assert set(answer) == {"/api/me", "/api/learn", "/api/projects", "/api/opportunities?limit=3", f"/api/chapters/{one}"}
    assert answer["/api/learn"] == mo.get("/api/learn").json() and answer[f"/api/chapters/{one}"]["outline"]["total"] == 3
    logout()
    assert TestClient(app).get("/api/bootstrap").status_code == 401


# Speed: big answers are compressed, and the speed-up indexes exist
def test_gzip_and_indexes():
    one, _, _ = sample_ids()
    nia = login_as("nia")
    nia.put("/api/me/track", json={"track_id": "sample-course"})
    assert nia.get(f"/api/chapters/{one}", headers={"Accept-Encoding": "gzip"}).headers.get("content-encoding") == "gzip"
    names = {i["name"] for t in ("quiz_attempts", "quiz_questions", "chapters", "chat_messages") for i in inspect(engine).get_indexes(t)}
    assert {"ix_quiz_attempts_user_chapter", "ix_quiz_questions_chapter", "ix_chapters_track_position", "ix_chat_messages_user_kind_project"} <= names
    logout()


# ---------- Stage 5: projects and the Project Coach ----------


# Marks every chapter up to (and including) a lesson code as finished for a user
def finish_up_to(user_id, code):
    seed()
    with SessionLocal() as db:
        db.merge(Profile(id=user_id, full_name=user_id, track_id="machine-learning"))
        db.flush()
        stop = db.query(Chapter).filter_by(code=code).one().position
        for chapter in db.query(Chapter).filter(Chapter.track_id == "machine-learning", Chapter.position <= stop):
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


# ---------- Stage 6: opportunities and admin ----------


# A valid opportunity form (change fields with extra)
def form(**extra):
    return {"title": "Sample job", "organisation": "Sample company", "type": "Job", "location": "Remote, Nigeria", "deadline": None,
            "official_link": "https://example.com/job", "track_id": None, "description": "", "how_checked": "Opened the link", "status": "published", **extra}


# Non-admins get 403 on every admin route
def test_admin_routes_need_admin():
    learner = login_as("lena")
    assert learner.get("/api/admin/opportunities").status_code == 403
    assert learner.post("/api/admin/opportunities", json=form()).status_code == 403
    assert learner.put("/api/admin/opportunities/1/flyer", content=b"x", headers={"content-type": "image/png"}).status_code == 403
    logout()


# The form needs a check note, an https link and a known type
def test_admin_form_rules():
    admin = login_as("boss", admin=True)
    assert admin.post("/api/admin/opportunities", json=form(how_checked="  ")).status_code == 400
    assert admin.post("/api/admin/opportunities", json=form(official_link="http://example.com")).status_code == 400
    assert admin.post("/api/admin/opportunities", json=form(type="Party")).status_code == 400
    assert admin.post("/api/admin/opportunities", json=form()).status_code == 200
    logout()


# Learners see published ones only, expired ones are hidden, and their track comes first
def test_learner_sees_the_right_opportunities():
    seed()
    admin = login_as("boss2", admin=True)
    past = (date.today() - timedelta(days=1)).isoformat()
    soon = (date.today() + timedelta(days=3)).isoformat()
    later = (date.today() + timedelta(days=30)).isoformat()
    admin.post("/api/admin/opportunities", json=form(title="Draft one", status="draft"))
    admin.post("/api/admin/opportunities", json=form(title="Expired one", deadline=past))
    admin.post("/api/admin/opportunities", json=form(title="Later general", deadline=later))
    admin.post("/api/admin/opportunities", json=form(title="Sooner general", deadline=soon))
    admin.post("/api/admin/opportunities", json=form(title="My track", deadline=later, track_id="machine-learning"))
    learner = login_as("mia")
    learner.put("/api/me/track", json={"track_id": "machine-learning"})
    titles = [o["title"] for o in learner.get("/api/opportunities").json() if o["title"] != "Sample job"]
    assert titles == ["My track", "Sooner general", "Later general"]
    assert [o["title"] for o in learner.get("/api/opportunities?closing_soon=true").json()] == ["Sooner general"]
    assert learner.get("/api/opportunities?search=later").json()[0]["title"] == "Later general"
    logout()


# Saving and unsaving, and a draft cannot be opened by a learner
def test_save_and_drafts():
    admin = login_as("boss3", admin=True)
    draft = admin.post("/api/admin/opportunities", json=form(status="draft")).json()["id"]
    live = admin.post("/api/admin/opportunities", json=form()).json()["id"]
    learner = login_as("noah")
    assert learner.get(f"/api/opportunities/{draft}").status_code == 404
    assert learner.post(f"/api/opportunities/{live}/save").json() == {"saved": True}
    assert learner.get(f"/api/opportunities/{live}").json()["saved"] is True
    assert learner.delete(f"/api/opportunities/{live}/save").json() == {"saved": False}
    logout()


# The flyer goes to Supabase Storage (mocked) and its address is saved
def test_flyer_upload(monkeypatch):
    import main
    monkeypatch.setattr(main.settings, "supabase_service_role_key", "secret")
    monkeypatch.setattr(main.httpx, "post", lambda *a, **k: type("R", (), {"raise_for_status": lambda self: None})())
    admin = login_as("boss4", admin=True)
    oid = admin.post("/api/admin/opportunities", json=form()).json()["id"]
    assert admin.put(f"/api/admin/opportunities/{oid}/flyer", content=b"x", headers={"content-type": "text/plain"}).status_code == 400
    result = admin.put(f"/api/admin/opportunities/{oid}/flyer", content=b"image-bytes", headers={"content-type": "image/png"}).json()
    assert "/object/public/flyers/flyer-" in result["flyer_url"]
    logout()


# ---------- Stage 7: the AI Guide ----------


# Links that did not come from the tools are removed
def test_link_filter():
    import ai
    text = "Try https://real.example/job. Also https://invented.example/x and (https://real.example/job)."
    result = ai.clean_links(text, {"https://real.example/job"})
    assert "invented.example" not in result and "[link removed]" in result
    assert result.count("https://real.example/job") == 2


# The tools only return the logged-in user's own data, and only checked opportunities
def test_guide_tools_are_private():
    import main
    seed()
    one, two, _ = prepare_chapters()
    for uid, finish in (("tess", True), ("uma", False)):
        with SessionLocal() as db:
            db.merge(Profile(id=uid, full_name=uid, track_id="machine-learning"))
            if finish:
                db.flush()
                db.add(ChapterProgress(user_id=uid, chapter_id=one))
            db.commit()
    with SessionLocal() as db:
        tess = main.guide_tools(db, db.get(Profile, "tess"))
        uma = main.guide_tools(db, db.get(Profile, "uma"))
        assert tess["get_my_progress"]()["done"] == 1
        assert uma["get_my_progress"]()["done"] == 0
        titles = [o["title"] for o in tess["search_opportunities"]()]
        assert "Draft one" not in titles and "Expired one" not in titles


# The whole Guide flow (AI mocked): it asks for a tool, then answers with a made-up link that gets removed
def test_guide_flow(monkeypatch):
    import ai
    admin = login_as("boss5", admin=True)
    admin.post("/api/admin/opportunities", json=form(title="Guide Internship", type="Internship", official_link="https://real.example/apply"))
    answers = iter([
        {"role": "assistant", "content": None, "tool_calls": [{"id": "1", "type": "function", "function": {"name": "search_opportunities", "arguments": '{"query": "Guide"}'}}]},
        {"role": "assistant", "content": "Try Guide Internship: https://real.example/apply or https://fake.example/job"},
    ])
    monkeypatch.setattr(ai, "ask_groq", lambda messages, tools=None: next(answers))
    vera = login_as("vera")
    result = vera.post("/api/guide", json={"message": "Any internships?"}).json()
    assert "https://real.example/apply" in result["reply"] and "fake.example" not in result["reply"]
    assert result["cards"][0]["title"] == "Guide Internship"
    assert len(vera.get("/api/guide").json()) == 2
    logout()


# ---------- Stage 8: final quiz, certificate, portfolio ----------


# Adds 4 final quiz questions to the test database (the right answer is always option 0)
def add_final_quiz():
    seed()
    with SessionLocal() as db:
        if not db.query(QuizQuestion).filter_by(chapter_id=None).count():
            for i in range(4):
                db.add(QuizQuestion(track_id="machine-learning", chapter_id=None, position=i + 1, question=f"Question {i + 1}?", options=["right", "wrong"], correct=0))
            db.commit()
        return [q.id for q in db.query(QuizQuestion).filter_by(chapter_id=None).order_by(QuizQuestion.position)]


# Gives a learner every chapter and a reviewed capstone, so only the quiz is missing
def finish_everything(user_id, capstone=80):
    with SessionLocal() as db:
        last = db.query(Chapter).filter_by(track_id="machine-learning").order_by(Chapter.position.desc()).first().code
    finish_up_to(user_id, last)
    with SessionLocal() as db:
        project = db.query(Project).filter(Project.marking.is_not(None)).one()
        db.add(ProjectProgress(user_id=user_id, project_id=project.id, milestone=len(project.milestones) - 1, status="reviewed", submission="my repo link", score=capstone))
        db.commit()


# The final quiz is marked, retakes are allowed, and the best score counts
def test_final_quiz():
    ids = add_final_quiz()
    wendy = login_as("wendy")
    wendy.put("/api/me/track", json={"track_id": "machine-learning"})
    quiz = wendy.get("/api/final-quiz").json()
    assert len(quiz["questions"]) == 4 and "correct" not in quiz["questions"][0] and quiz["best"] is None
    assert wendy.post("/api/final-quiz", json={"answers": {ids[0]: 0, ids[1]: 1}}).json()["score"] == 25
    result = wendy.post("/api/final-quiz", json={"answers": {i: 0 for i in ids}}).json()
    assert result["score"] == 100 and result["best"] == 100
    assert wendy.post("/api/final-quiz", json={"answers": {ids[0]: 1}}).json()["best"] == 100
    logout()


# The certificate is refused until every rule is met, then issued with an ID that anyone can verify
def test_certificate_rules_and_verify():
    ids = add_final_quiz()
    finish_everything("xena", capstone=60)
    xena = login_as("xena")
    xena.post("/api/final-quiz", json={"answers": {i: 0 for i in ids}})
    assert xena.post("/api/certificate").status_code == 400
    with SessionLocal() as db:
        db.query(ProjectProgress).filter_by(user_id="xena").update({"score": 80})
        db.commit()
    result = xena.post("/api/certificate").json()
    code = result["certificate"]["id"]
    assert result["earned"] and code.startswith("SKL-")
    assert xena.post("/api/certificate").json()["certificate"]["id"] == code
    logout()
    public = TestClient(app).get(f"/api/verify/{code.lower()}").json()
    assert public["valid"] and public["track"] == "Machine Learning" and set(public) == {"valid", "name", "track", "date"}
    assert TestClient(app).get("/api/verify/SKL-NOPE").status_code == 404


# A private portfolio cannot be opened by others; it opens once the learner turns it on
def test_portfolio_privacy():
    finish_everything("yara")
    yara = login_as("yara")
    assert yara.get("/api/portfolio").json()["projects"][0]["title"] == "Credit risk prediction (capstone)"
    logout()
    anyone = TestClient(app)
    assert anyone.get("/api/portfolio/yara").status_code == 404
    login_as("yara").put("/api/me", json={"portfolio_public": True})
    logout()
    page = anyone.get("/api/portfolio/yara").json()
    assert page["name"] == "yara" and len(page["skills"]) == 7
    assert anyone.get("/api/portfolio/nobody").status_code == 404


# Only admins review projects, and a review sets the score
def test_project_reviews():
    finish_everything("zed", capstone=0)
    with SessionLocal() as db:
        db.query(ProjectProgress).filter_by(user_id="zed").update({"status": "submitted", "score": None})
        db.commit()
    assert login_as("plain").get("/api/admin/reviews").status_code == 403
    admin = login_as("boss6", admin=True)
    mine = [r for r in admin.get("/api/admin/reviews").json() if r["learner"] == "zed"]
    assert mine[0]["status"] == "submitted" and mine[0]["marking"]
    assert admin.put(f"/api/admin/reviews/{mine[0]['id']}", json={"score": 101}).status_code == 400
    assert admin.put(f"/api/admin/reviews/{mine[0]['id']}", json={"score": 75}).json()["status"] == "reviewed"
    logout()


# ---------- Data saver and captions ----------


# The data saver choice is saved in the profile (off by default), and study hours are checked
def test_data_saver_is_saved_in_the_profile():
    nia = login_as("nia")
    assert nia.get("/api/me").json()["data_saver"] is False
    assert nia.put("/api/me", json={"data_saver": True}).json()["data_saver"] is True
    assert nia.get("/api/me").json()["data_saver"] is True
    assert nia.put("/api/me", json={"portfolio_public": True}).json()["data_saver"] is True  # other changes keep it
    assert nia.put("/api/me", json={"hours_per_week": 500}).status_code == 400
    assert nia.put("/api/me", json={"goal": "Get a data job", "hours_per_week": 6}).json()["hours_per_week"] == 6
    logout()


# A lesson sends its optional 360p video and caption file only when content.json has them (empty otherwise)
def test_lesson_sends_low_video_and_captions():
    ids = prepare_chapters()
    with SessionLocal() as db:
        db.get(Chapter, ids[0]).video_url_low = "https://example.com/video-360.mp4"
        db.get(Chapter, ids[0]).captions_url = "https://example.com/video.vtt"
        db.commit()
    zed = login_as("zed", admin=True)
    one = zed.get(f"/api/chapters/{ids[0]}").json()
    assert one["video_url_low"].endswith("360.mp4") and one["captions_url"].endswith(".vtt")
    two = zed.get(f"/api/chapters/{ids[1]}").json()
    assert two["video_url_low"] == "" and two["captions_url"] == ""
    logout()


# Seeding reads the optional lesson fields (and a lesson without them still seeds)
def test_seed_reads_optional_video_fields(monkeypatch, tmp_path):
    import json
    import seed as seed_module
    content = json.loads((seed_module.Path(seed_module.__file__).parent / "content.json").read_text(encoding="utf-8"))
    lesson = content["tracks"][-1]["modules"][0]["lessons"][0]
    lesson["video_url_low"] = "https://example.com/low.mp4"
    lesson["captions_url"] = "https://example.com/c.vtt"
    (tmp_path / "content.json").write_text(json.dumps(content), encoding="utf-8")
    monkeypatch.setattr(seed_module, "__file__", str(tmp_path / "seed.py"))
    seed_module.seed()
    with SessionLocal() as db:
        chapter = db.query(Chapter).filter_by(code=lesson["id"]).one()
        assert chapter.video_url_low == "https://example.com/low.mp4" and chapter.captions_url == "https://example.com/c.vtt"
    monkeypatch.undo()
    seed()  # put the real content back (the new fields go back to empty)
    with SessionLocal() as db:
        assert db.query(Chapter).filter_by(code=lesson["id"]).one().video_url_low == ""


# Two requests from a brand-new learner at the same moment must not break (the second one finds the profile the first made)
def test_first_login_race_is_safe():
    import main
    with SessionLocal() as first, SessionLocal() as second:
        main.current_user({"sub": "racer"}, first)
        real_get = second.get
        seen = []
        def blind_once(model, key):
            seen.append(key)
            return None if len(seen) == 1 else real_get(model, key)
        second.get = blind_once
        assert main.current_user({"sub": "racer"}, second).id == "racer"


# ---------- Caption helper (tools/make_captions.py) ----------


# Loads the helper script (it is not part of the app, so it is loaded by its path)
def load_captions_tool():
    import importlib.util
    from pathlib import Path
    path = Path(__file__).parent.parent / "tools" / "make_captions.py"
    spec = importlib.util.spec_from_file_location("make_captions", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Captions have at most 2 rows of at most 42 characters, in time order, and keep every word
def test_caption_lines_fit_the_phone():
    tool = load_captions_tool()
    text = ("Machine learning lets a computer find patterns in examples instead of following fixed rules written by a person. "
            "For example, it can learn to spot spam. Pneumonoultramicroscopicsilicovolcanoconiosis is a very long word, and we never cut it.")
    words, now_s = [], 0.0
    for word in text.split():
        words.append((now_s, now_s + 0.3, " " + word))
        now_s += 0.35
    words[10:] = [(s + 2.0, e + 2.0, w) for s, e, w in words[10:]]  # a pause in the middle
    cues = tool.make_cues(words)
    assert len(cues) >= 3
    for start, end, rows in cues:
        assert 1 <= len(rows) <= 2 and end > start
        assert all(len(row) <= 42 or " " not in row for row in rows)  # only a single very long word may pass 42
        assert end - start <= 6.5
    assert [c[0] for c in cues] == sorted(c[0] for c in cues)
    assert " ".join(" ".join(rows) for _, _, rows in cues) == text
    vtt = tool.to_vtt(cues)
    assert vtt.startswith("WEBVTT\n\n00:00:00.000 --> ") and tool.timestamp(83.5) == "00:01:23.500"


# A video with no speech makes no file (and a missing library gives a friendly message)
def test_caption_tool_checks_its_input(tmp_path, capsys, monkeypatch):
    tool = load_captions_tool()
    monkeypatch.setattr("sys.argv", ["make_captions.py", str(tmp_path / "missing.mp4")])
    assert tool.main() == 1 and "cannot find" in capsys.readouterr().out
    video = tmp_path / "a.mp4"
    video.write_bytes(b"x")
    (tmp_path / "a.vtt").write_text("old")
    monkeypatch.setattr("sys.argv", ["make_captions.py", str(video)])
    assert tool.main() == 1 and (tmp_path / "a.vtt").read_text() == "old"  # never replaced without --force
    monkeypatch.setattr(tool, "transcribe", lambda v: ([], ""))
    monkeypatch.setattr("sys.argv", ["make_captions.py", str(video), "--force"])
    assert tool.main() == 1 and (tmp_path / "a.vtt").read_text() == "old"
