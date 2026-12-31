import time
from datetime import date, datetime, timezone
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import JSON, ForeignKey, Index, UniqueConstraint, create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker


# The settings file is always backend/.env, the folder this file is in, no matter which folder uvicorn is started from
ENV_FILE = Path(__file__).resolve().parent / ".env"


# All settings come from backend/.env (or the computer's environment)
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")
    database_url: str
    supabase_url: str
    supabase_service_role_key: str = ""
    flyer_bucket: str = "flyers"
    groq_api_key: str = ""
    groq_model: str = ""
    groq_fallback_model: str = ""
    groq_url: str = "https://api.groq.com/openai/v1/chat/completions"
    ai_limit_per_hour: int = 20
    groq_whisper_model: str = ""  # turns voice notes into text; empty = voice notes are off
    voice_limit_per_hour: int = 20
    mentor_whatsapp_number: str = ""  # with the country code; empty = "Talk to a mentor" is hidden
    mentor_hours: str = ""  # when the mentor replies, shown to learners
    allowed_origins: str = "http://localhost:5173"  # website addresses that may call this API, separated by commas


settings = Settings()

# SQLAlchemy needs "postgresql+psycopg://", but Supabase gives "postgresql://"
url = settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
# Connection pool: a few connections are kept open and reused, and checked before use (the Supabase pooler can close idle ones).
# prepare_threshold=None turns off "prepared statements", which the Supabase pooler (transaction mode) does not support.
engine_options: dict = {"pool_pre_ping": True}
if url.startswith("postgresql"):
    engine_options.update(pool_size=5, max_overflow=5, pool_recycle=300, pool_timeout=15, connect_args={"prepare_threshold": None})
engine = create_engine(url, **engine_options)
# expire_on_commit=False: after a commit, loaded rows keep their values (otherwise every row is re-read from the database one by one)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


# ---------- Course content kept in memory ----------
# Tracks, chapters, projects and quiz questions only change when seed.py runs, so they are kept in memory for a minute
# instead of being asked from the database on every request. seed() clears this at once.
static_cache: dict = {}
STATIC_SECONDS = 60


# Returns a remembered value, or makes it with load() and remembers it
def static(key, load):
    hit = static_cache.get(key)
    if hit and time.monotonic() - hit[0] < STATIC_SECONDS:
        return hit[1]
    value = load()
    static_cache[key] = (time.monotonic(), value)
    return value


# Forgets everything kept in memory (used by seed.py and the tests)
def clear_static():
    static_cache.clear()


# Gives each request its own database session, and closes it after
def get_db():
    with SessionLocal() as db:
        yield db


# Current time, used for created_at columns
def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


# One row per user. id is the Supabase user id.
class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[str] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(default="")
    track_id: Mapped[str | None] = mapped_column(ForeignKey("tracks.id"))
    is_admin: Mapped[bool] = mapped_column(default=False)
    portfolio_public: Mapped[bool] = mapped_column(default=False)
    data_saver: Mapped[bool] = mapped_column(default=False)  # watch the smaller 360p video when there is one
    goal: Mapped[str] = mapped_column(default="")  # what the learner wants to reach (optional)
    hours_per_week: Mapped[int | None]  # study time the learner can give (optional)
    avatar_url: Mapped[str] = mapped_column(default="")  # profile photo address in Supabase Storage ("" = none, initials are shown)
    disabled: Mapped[bool] = mapped_column(default=False)  # an admin paused this account: every private route says no (set from the admin Learners page)
    created_at: Mapped[datetime | None] = mapped_column(default=now)  # when the profile was made ("Member since"); older profiles are filled in by the SQL in README


# id is the slug from content.json. rules = the certificate rules (percent).
class Track(Base):
    __tablename__ = "tracks"
    id: Mapped[str] = mapped_column(primary_key=True)
    title: Mapped[str]
    status: Mapped[str] = mapped_column(default="coming_soon")
    level: Mapped[str] = mapped_column(default="")
    device: Mapped[str] = mapped_column(default="")
    summary: Mapped[str] = mapped_column(default="")
    rules: Mapped[dict] = mapped_column(JSON, default=dict)


# One learner who tapped "Notify me when it's ready" on a track that is coming soon. One row for each learner and track (never twice).
class TrackInterest(Base):
    __tablename__ = "track_interest"
    __table_args__ = (UniqueConstraint("user_id", "track_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    created_at: Mapped[datetime] = mapped_column(default=now)


# code is the lesson id in content.json. position = chapter number in the track.
class Chapter(Base):
    __tablename__ = "chapters"
    __table_args__ = (Index("ix_chapters_track_position", "track_id", "position"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(unique=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    module: Mapped[str]
    position: Mapped[int]
    title: Mapped[str]
    video_url: Mapped[str] = mapped_column(default="")
    duration_min: Mapped[int | None]
    practice_task: Mapped[str] = mapped_column(default="")
    transcript: Mapped[str] = mapped_column(default="")
    video_url_low: Mapped[str] = mapped_column(default="")  # the 360p "data saver" video (optional)
    captions_url: Mapped[str] = mapped_column(default="")  # the WebVTT (.vtt) caption file (optional)
    hls_url: Mapped[str] = mapped_column(default="")  # the adaptive stream (master.m3u8 on R2, made by tools/prepare_video.py). Empty = play the MP4 (video_url) as before.
    video_chapters: Mapped[list] = mapped_column(JSON, default=list)  # the chapters of the video: [{"start": seconds, "title": "..."}], in order (optional)


# chapter_id is empty for the track's final quiz questions
class QuizQuestion(Base):
    __tablename__ = "quiz_questions"
    __table_args__ = (Index("ix_quiz_questions_chapter", "chapter_id"), Index("ix_quiz_questions_track", "track_id"))
    id: Mapped[int] = mapped_column(primary_key=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    chapter_id: Mapped[int | None] = mapped_column(ForeignKey("chapters.id"))
    position: Mapped[int]
    question: Mapped[str]
    options: Mapped[list] = mapped_column(JSON)
    correct: Mapped[int]
    explanation: Mapped[str] = mapped_column(default="")


# answers = {question id: chosen option}. chapter_id empty = final quiz.
class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    __table_args__ = (Index("ix_quiz_attempts_user_chapter", "user_id", "chapter_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    chapter_id: Mapped[int | None] = mapped_column(ForeignKey("chapters.id"))
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    score: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(default=now)


class ChapterProgress(Base):
    __tablename__ = "chapter_progress"
    __table_args__ = (UniqueConstraint("user_id", "chapter_id"), Index("ix_chapter_progress_user_completed", "user_id", "completed_at"))
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id"))
    completed_at: Mapped[datetime] = mapped_column(default=now)


# unlock_after = code of the chapter that must be done first.
# marking = points for each part (only the capstone has it).
class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (Index("ix_projects_track_position", "track_id", "position"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    position: Mapped[int]
    title: Mapped[str]
    brief: Mapped[str] = mapped_column(default="")
    suggested_data: Mapped[str] = mapped_column(default="")
    milestones: Mapped[list] = mapped_column(JSON, default=list)
    unlock_after: Mapped[str] = mapped_column(default="")
    pass_percent: Mapped[int | None]
    marking: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))


# status: done, submitted (waiting for review), reviewed (approved) or rejected (sent back with a reason)
class ProjectProgress(Base):
    __tablename__ = "project_progress"
    __table_args__ = (UniqueConstraint("user_id", "project_id", "milestone"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"))
    milestone: Mapped[int]
    status: Mapped[str] = mapped_column(default="done")
    submission: Mapped[str] = mapped_column(default="")
    score: Mapped[int | None]
    attempts: Mapped[int] = mapped_column(default=0)  # how many times this was sent for review (only on the last milestone; the capstone allows 3)
    feedback: Mapped[str] = mapped_column(default="")  # why an admin rejected it (the learner reads this)


# One chat message. kind is "coach" (with project_id) or "guide".
class ChatMessage(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (Index("ix_chat_messages_user_kind_project", "user_id", "kind", "project_id"), Index("ix_chat_messages_user_created", "user_id", "created_at"))
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    kind: Mapped[str]
    project_id: Mapped[int | None] = mapped_column(ForeignKey("projects.id"))
    role: Mapped[str]
    content: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(default=now)


class Opportunity(Base):
    __tablename__ = "opportunities"
    __table_args__ = (Index("ix_opportunities_status_created", "status", "created_at"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    organisation: Mapped[str]
    type: Mapped[str]
    location: Mapped[str] = mapped_column(default="")
    deadline: Mapped[date | None]
    official_link: Mapped[str]
    track_id: Mapped[str | None] = mapped_column(ForeignKey("tracks.id"))
    description: Mapped[str] = mapped_column(default="")
    flyer_url: Mapped[str] = mapped_column(default="")
    how_checked: Mapped[str]
    status: Mapped[str] = mapped_column(default="draft")
    event_date: Mapped[date | None]  # events only: the day it happens
    event_time: Mapped[str] = mapped_column(default="")  # events only: for example "10:00 am"
    tags: Mapped[str] = mapped_column(default="")  # short words separated by commas, for example "remote, beginner" (optional)
    created_at: Mapped[datetime] = mapped_column(default=now)


class SavedOpportunity(Base):
    __tablename__ = "saved_opportunities"
    __table_args__ = (UniqueConstraint("user_id", "opportunity_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("opportunities.id"))


# id is the public certificate code people can verify
class Certificate(Base):
    __tablename__ = "certificates"
    id: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"), unique=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    issued_at: Mapped[datetime] = mapped_column(default=now)


# What an admin did: who, what and when (shown in the admin "Activity" tab). Never holds a learner's messages or passwords.
class AdminActivity(Base):
    __tablename__ = "admin_activity"
    id: Mapped[int] = mapped_column(primary_key=True)
    admin_id: Mapped[str]
    admin_name: Mapped[str] = mapped_column(default="")
    action: Mapped[str]  # for example "Published an opportunity"
    target: Mapped[str] = mapped_column(default="")  # what it was done to, for example the opportunity's title or the learner's name
    created_at: Mapped[datetime] = mapped_column(default=now, index=True)


# A banner on the learners' Home page, between two dates (written in the admin "Announcements" tab)
class Announcement(Base):
    __tablename__ = "announcements"
    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str]
    link: Mapped[str] = mapped_column(default="")  # optional, must start with https://
    starts_on: Mapped[date]
    ends_on: Mapped[date | None]  # empty = until an admin deletes it
    created_by: Mapped[str] = mapped_column(default="")
    created_at: Mapped[datetime] = mapped_column(default=now)


# A learner pressed "Dismiss" on a banner
class AnnouncementDismissal(Base):
    __tablename__ = "announcement_dismissals"
    __table_args__ = (UniqueConstraint("user_id", "announcement_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    announcement_id: Mapped[int] = mapped_column(ForeignKey("announcements.id"))


# One time a learner was stopped by the hourly limit of Ask Steppy (only who and when, never what they asked)
class AiLimitHit(Base):
    __tablename__ = "ai_limit_hits"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    created_at: Mapped[datetime] = mapped_column(default=now, index=True)


# One CV for each learner (the CV builder). content = the whole CV. The table is made by hand (migrations/006_cv.sql), which also locks it with row level security.
class Cv(Base):
    __tablename__ = "cvs"
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True)
    content: Mapped[dict] = mapped_column(JSON, default=dict)
    updated_at: Mapped[datetime] = mapped_column(default=now)


# The portfolio details a learner typed (draft) and the copy they published. Made by hand (migrations/007_portfolio.sql), which locks it with row level security.
# Whether it is public at all is profiles.portfolio_public; taken_down (set by an admin) beats that.
class Portfolio(Base):
    __tablename__ = "portfolios"
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)  # the readable link: /p/<slug>
    draft: Mapped[dict] = mapped_column(JSON, default=dict)
    published: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    published_at: Mapped[datetime | None] = mapped_column()
    taken_down: Mapped[bool] = mapped_column(default=False)
    takedown_reason: Mapped[str] = mapped_column(default="")
    updated_at: Mapped[datetime] = mapped_column(default=now)


# Every link name a learner has ever had, so old links keep working and nobody else can take them
class PortfolioSlug(Base):
    __tablename__ = "portfolio_slugs"
    slug: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(default=now)


# Tables the backend must never make itself on the real database: they are made by their SQL file, so they are never there without row level security
MADE_BY_HAND = {"cvs", "portfolios", "portfolio_slugs"}


# The tables create_tables may make. The tests use SQLite, which has no row level security, so there every table is made.
def tables_to_make(database_kind: str):
    return [table for table in Base.metadata.sorted_tables if database_kind != "postgresql" or table.name not in MADE_BY_HAND]


# Columns added after the first version. create_tables adds any that an older database is missing (safe: it only adds, never deletes).
NEW_COLUMNS = {
    "chapters": {"transcript": "TEXT NOT NULL DEFAULT ''", "video_url_low": "TEXT NOT NULL DEFAULT ''", "captions_url": "TEXT NOT NULL DEFAULT ''",
                 "hls_url": "TEXT NOT NULL DEFAULT ''", "video_chapters": "JSON NOT NULL DEFAULT '[]'"},
    "profiles": {"data_saver": "BOOLEAN NOT NULL DEFAULT FALSE", "goal": "TEXT NOT NULL DEFAULT ''", "hours_per_week": "INTEGER",
                 "avatar_url": "TEXT NOT NULL DEFAULT ''", "created_at": "TIMESTAMP", "disabled": "BOOLEAN NOT NULL DEFAULT FALSE"},
    "opportunities": {"event_date": "DATE", "event_time": "TEXT NOT NULL DEFAULT ''", "tags": "TEXT NOT NULL DEFAULT ''"},
    "project_progress": {"attempts": "INTEGER NOT NULL DEFAULT 0", "feedback": "TEXT NOT NULL DEFAULT ''"},
}


# Makes every table that does not exist yet, adds the newer columns to older tables,
# and adds the speed-up indexes to older tables (create_all only makes indexes for new tables)
def create_tables():
    tables = tables_to_make(engine.dialect.name)
    Base.metadata.create_all(engine, tables=tables)
    for table in tables:
        for index in table.indexes:
            index.create(engine, checkfirst=True)
    for table, columns in NEW_COLUMNS.items():
        have = [column["name"] for column in inspect(engine).get_columns(table)]
        for name, definition in columns.items():
            if name not in have:
                with engine.begin() as connection:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))
