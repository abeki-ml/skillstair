import json
import re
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


# The tools the Guide may use. They only read OUR database (see guide_tools in main.py).
TOOLS = [
    {"type": "function", "function": {"name": "search_opportunities", "description": "Search the opportunities Skillstair has checked (jobs, internships, events, scholarships, training).",
                                      "parameters": {"type": "object", "properties": {"query": {"type": "string"}, "type": {"type": "string", "enum": ["Job", "Internship", "Event", "Scholarship", "Training"]}}}}},
    {"type": "function", "function": {"name": "get_my_progress", "description": "The learner's chapter progress, next chapter and streak.", "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "get_track_info", "description": "The learner's track: level, summary, modules and certificate rules.", "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "get_my_projects", "description": "The learner's 3 projects and their status.", "parameters": {"type": "object", "properties": {}}}},
]

GUIDE_RULES = (
    "You are the Skillstair Guide, a career guide for young learners in Nigeria.\n"
    "Answer ONLY with facts from the tools. Never invent opportunities, deadlines, links, lessons or projects.\n"
    "If the tools return nothing that matches, say honestly that nothing is listed yet.\n"
    "When you mention an opportunity, use its exact title and give its official link from the tool result.\n"
    "To apply: use the official page only, and never pay to apply.\n"
    "Use short, simple English. Only talk about the learner's track, projects and opportunities."
)


# Removes every link that did not come from the tools (the Guide must never invent links)
def clean_links(text: str, allowed: set):
    def check(match):
        link = match.group(0)
        return link if link.rstrip(".,;:!?") in allowed else "[link removed]"
    return re.sub(r"https?://[^\s)\]>\"']+", check, text)


# Answers one learner message. "tools" maps each tool name to a Python function.
def guide(db: Session, user: Profile, text: str, tools: dict):
    check_limit(db, user)
    history = db.query(ChatMessage).filter_by(user_id=user.id, kind="guide").order_by(ChatMessage.id.desc()).limit(10).all()
    messages = [{"role": "system", "content": GUIDE_RULES}]
    messages += [{"role": m.role, "content": m.content} for m in reversed(history)] + [{"role": "user", "content": text}]

    allowed, found = set(), []
    reply = ""
    for _ in range(4):
        message = ask_groq(messages, TOOLS)
        calls = message.get("tool_calls")
        if not calls:
            reply = message.get("content") or ""
            break
        messages.append(message)
        for call in calls:
            name = call["function"]["name"]
            try:
                result = tools[name](**json.loads(call["function"].get("arguments") or "{}"))
            except (KeyError, TypeError, ValueError):
                result = {"error": "That tool is not available."}
            for item in result if isinstance(result, list) else []:
                if item.get("official_link"):
                    allowed.add(item["official_link"])
                    found.append(item)
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps(result, default=str)})
    reply = clean_links(reply, allowed) or "Sorry, I could not find an answer. Please try asking in a different way."

    for role, content in (("user", text), ("assistant", reply)):
        db.add(ChatMessage(user_id=user.id, kind="guide", role=role, content=content))
    db.commit()
    return {"reply": reply, "cards": [o for o in found if o["title"].lower() in reply.lower()]}
