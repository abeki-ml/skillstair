from contextlib import asynccontextmanager

import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import Profile, Track, create_tables, get_db, settings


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
