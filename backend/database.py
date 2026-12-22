from datetime import date, datetime, timezone

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import JSON, ForeignKey, UniqueConstraint, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker


# All settings come from backend/.env (or the computer's environment)
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    supabase_url: str
    supabase_service_role_key: str = ""
    flyer_bucket: str = "flyers"
    groq_api_key: str = ""
    groq_model: str = ""
    groq_fallback_model: str = ""
    ai_limit_per_hour: int = 20
    frontend_url: str = "http://localhost:5173"
    cert_chapters_percent: int = 80
    cert_quiz_percent: int = 60
    cert_capstone_percent: int = 70


settings = Settings()

# SQLAlchemy needs "postgresql+psycopg://", but Supabase gives "postgresql://"
url = settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine)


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


class Track(Base):
    __tablename__ = "tracks"
    id: Mapped[str] = mapped_column(primary_key=True)
    title: Mapped[str]
    level: Mapped[str]
    device: Mapped[str]
    skills: Mapped[str]


# position = the chapter number in its track (1, 2, 3...)
class Chapter(Base):
    __tablename__ = "chapters"
    id: Mapped[int] = mapped_column(primary_key=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    module: Mapped[str]
    position: Mapped[int]
    title: Mapped[str]
    video_url: Mapped[str] = mapped_column(default="")
    practice_task: Mapped[str] = mapped_column(default="")


# chapter_id is empty for the track's final quiz questions
class QuizQuestion(Base):
    __tablename__ = "quiz_questions"
    id: Mapped[int] = mapped_column(primary_key=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    chapter_id: Mapped[int | None] = mapped_column(ForeignKey("chapters.id"))
    question: Mapped[str]
    options: Mapped[list] = mapped_column(JSON)
    correct: Mapped[int]
    explanation: Mapped[str] = mapped_column(default="")


# answers = {question id: chosen option}. chapter_id empty = final quiz.
class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    chapter_id: Mapped[int | None] = mapped_column(ForeignKey("chapters.id"))
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    score: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(default=now)


class ChapterProgress(Base):
    __tablename__ = "chapter_progress"
    __table_args__ = (UniqueConstraint("user_id", "chapter_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id"))
    completed_at: Mapped[datetime] = mapped_column(default=now)


# unlock_after = the chapter number that must be done first
class Project(Base):
    __tablename__ = "projects"
    id: Mapped[int] = mapped_column(primary_key=True)
    track_id: Mapped[str] = mapped_column(ForeignKey("tracks.id"))
    position: Mapped[int]
    level: Mapped[str]
    title: Mapped[str]
    brief: Mapped[str] = mapped_column(default="")
    milestones: Mapped[list] = mapped_column(JSON)
    unlock_after: Mapped[int] = mapped_column(default=0)


# status: done, submitted (waiting for review) or reviewed (score set)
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


# One chat message. kind is "coach" (with project_id) or "guide".
class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    kind: Mapped[str]
    project_id: Mapped[int | None] = mapped_column(ForeignKey("projects.id"))
    role: Mapped[str]
    content: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(default=now)


class Opportunity(Base):
    __tablename__ = "opportunities"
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


# Makes every table that does not exist yet
def create_tables():
    Base.metadata.create_all(engine)
