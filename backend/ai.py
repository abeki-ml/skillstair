from datetime import timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session

from database import ChatMessage, Profile, Project, now, settings

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
BUSY = "The AI is busy right now. Please try again in a minute."


# Stops a learner from asking too many AI questions in one hour
def check_limit(db: Session, user: Profile):
    since = now() - timedelta(hours=1)
    asked = db.query(ChatMessage).filter(ChatMessage.user_id == user.id, ChatMessage.role == "user", ChatMessage.created_at > since).count()
    if asked >= settings.ai_limit_per_hour:
        raise HTTPException(429, "You have asked a lot of questions this hour. Please take a short break and try again later.")


# Asks Groq: the main model twice, then the fallback model once. Returns the reply message.
def ask_groq(messages: list, tools: list | None = None):
    if not settings.groq_api_key:
        raise HTTPException(503, "The AI is not set up yet.")
    body = {"messages": messages, **({"tools": tools} if tools else {})}
    for model in [settings.groq_model, settings.groq_model, settings.groq_fallback_model]:
        try:
            response = httpx.post(GROQ_URL, headers={"Authorization": f"Bearer {settings.groq_api_key}"}, json={**body, "model": model}, timeout=30)
            response.raise_for_status()
            return response.json()["choices"][0]["message"]
        except (httpx.HTTPError, KeyError, ValueError):
            continue
    raise HTTPException(503, BUSY)


# The Project Coach's instructions: it knows the project and the current milestone
def coach_rules(project: Project, track_title: str, step: int):
    steps = "\n".join(f"{i + 1}. {m}" for i, m in enumerate(project.milestones))
    marking = f"\nMarking (points): {project.marking}" if project.marking else ""
    return (
        f"You are the Project Coach on Skillstair. You help a young learner in Nigeria build a portfolio project in {track_title}.\n"
        f"Project: {project.title}\nBrief: {project.brief}\nSuggested data: {project.suggested_data}\nMilestones:\n{steps}\n"
        f"The learner is now on milestone {step + 1}: {project.milestones[step]}.{marking}\n"
        "Rules:\n- Guide with short hints and questions. Never write the whole solution or full code for the learner.\n"
        "- When the learner pastes work, check it: say what is good and point to one or two things to fix.\n"
        "- Use short, simple English. Be kind and encouraging.\n- Only talk about this project. Politely say no to other topics."
    )


# Answers one learner message for a project and saves the chat
def coach(db: Session, user: Profile, project: Project, track_title: str, step: int, text: str):
    check_limit(db, user)
    history = db.query(ChatMessage).filter_by(user_id=user.id, kind="coach", project_id=project.id).order_by(ChatMessage.id.desc()).limit(10).all()
    messages = [{"role": "system", "content": coach_rules(project, track_title, step)}]
    messages += [{"role": m.role, "content": m.content} for m in reversed(history)] + [{"role": "user", "content": text}]
    reply = ask_groq(messages)["content"]
    for role, content in (("user", text), ("assistant", reply)):
        db.add(ChatMessage(user_id=user.id, kind="coach", project_id=project.id, role=role, content=content))
    db.commit()
    return reply
