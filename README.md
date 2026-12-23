# Skillstair

Learn one digital skill, build 3 real portfolio projects with an AI coach, and find real, checked opportunities.
Frontend: React + TypeScript + Vite + Tailwind. Backend: FastAPI. Database, login and image storage: Supabase. AI: Groq. Lesson videos: MP4 files on Cloudflare R2.

## Run it on your computer

You need two terminals.

**1. Backend** (folder `backend/`)
```
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
cp .env.example .env        # then fill in the values (see "Settings")
./venv/bin/python seed.py   # loads content.json into the database. Run it again after you edit content.json
./venv/bin/uvicorn main:app --reload --port 8000
```
Check it: open http://localhost:8000/api/health. You should see `{"status":"ok"}`.

**2. Frontend** (folder `frontend/`)
```
npm install
cp .env.example .env.local  # then fill in the values
npm run dev
```
Open the link it prints (http://localhost:5173).

**Tests, lint and build**
```
cd backend && ./venv/bin/python -m pytest      # tests (no real keys or AI calls needed)
cd frontend && npm run lint && npm run build
```

## Speed notes

- The backend keeps the course content (tracks, lessons, projects, quick-check questions) in memory for 60 seconds, so most requests only read the learner's own progress. After you run `seed.py`, a server that is already running shows the new content within about a minute (restart it to see it at once). `seed.py` itself clears the memory of its own process only.
- The database has indexes on the columns the backend filters by. A new index is added to an older database by the backend when it starts (safe, additive).
- Database connection settings (pool size, pooler-friendly mode) are in `database.py`. They use no secrets.

## Lesson content

All lessons, quizzes, projects and video links live in `backend/content.json`. Edit it, then run `./venv/bin/python seed.py` again.
**Sample course:** `content.json` also has a track called "Sample course (for testing)" with one module and 3 sample lessons (ids `sample-1` to `sample-3`, no video). Choose it under "Change track" to try the lesson page: locks, passing the knowledge check, the saved progress, the module badge and the "top of the stairs" moment. It is not real course content. When you are ready to launch, change its `status` to `coming_soon` in `content.json` and run `seed.py` again.

Each lesson can also have a `transcript` (plain text) in `content.json`. It shows under the video; empty means "coming soon". If your Supabase database was made before transcripts existed, the backend adds the new column by itself the next time it starts.

Videos are MP4 files on Cloudflare R2: paste each public MP4 link into the lesson's `video_url`. A lesson with an empty `video_url` shows "Video coming soon" and cannot be marked done.

## Settings (where each one goes)

| Setting | Local | Live | Where to find it |
|---|---|---|---|
| `DATABASE_URL` | backend/.env | Render | Supabase > Project Settings > Database > Connection string (Session pooler) |
| `SUPABASE_URL` | backend/.env | Render | Supabase > Project Settings > API > Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | backend/.env | Render | Supabase > Project Settings > API > service_role (secret) |
| `FLYER_BUCKET` | backend/.env | Render (`flyers`) | Supabase > Storage: a public bucket named `flyers` |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_FALLBACK_MODEL` | backend/.env | Render | console.groq.com |
| `AI_LIMIT_PER_HOUR` | backend/.env | Render (`20`) | your choice |
| `FRONTEND_URL` | backend/.env (`http://localhost:5173`) | Render (your Vercel address) | CORS allows only this address |
| `VITE_SUPABASE_URL` | frontend/.env.local | Vercel | same as `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | frontend/.env.local | Vercel | Supabase > Project Settings > API > anon key |
| `VITE_API_URL` | frontend/.env.local | not needed | backend address for local work |

Never commit `.env` files or share these keys.

## Supabase setup

1. Authentication > Sign In / Providers: turn on **Email**.
2. Authentication > URL Configuration > Redirect URLs: add `http://localhost:5173/**` and, later, `https://YOUR-VERCEL-ADDRESS/**`.
3. Storage: create a **public** bucket named `flyers`.
4. Make yourself admin (after you signed up once and opened the app). In the SQL editor run:
   `update profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR EMAIL');`

## Cloudflare R2 settings for lesson videos

Playing a video needs only a **public** bucket (turn on the public `r2.dev` address, or connect your own domain). The **Download** button needs CORS too:

1. Cloudflare dashboard > R2 > your bucket > **Settings** > **CORS Policy** > **Add CORS policy**.
2. Paste this (put your real Vercel address in; keep the localhost line while you test):

```json
[
  {
    "AllowedOrigins": ["https://YOUR-VERCEL-ADDRESS", "http://localhost:5173"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

3. Save, then paste each public MP4 link into `video_url` in `backend/content.json` and run `./venv/bin/python seed.py` again.

If Download says "We could not download the video", the CORS policy is the first thing to check (the origin must match exactly: no slash at the end).

## Put it live (you do these steps)

1. Push the code to GitHub (`git push`).
2. **Render**: New > Blueprint, pick the repo (it reads `render.yaml`). Fill in the secret settings in the dashboard. Copy the live address (like `https://skillstair-api.onrender.com`).
3. In `frontend/vercel.json`, replace `REPLACE-WITH-YOUR-RENDER-ADDRESS` with your Render address, then commit and push.
4. **Vercel**: New Project, pick the repo, set Root Directory to `frontend`, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, deploy.
5. Back in Render, set `FRONTEND_URL` to your Vercel address (no slash at the end).
6. Supabase > Redirect URLs: add your Vercel address with `/**`.
7. Seed the live database once: run `./venv/bin/python seed.py` on your computer with `DATABASE_URL` pointing to the same Supabase project (it is the same database).

## Test the live app on a phone

- [ ] Open the Vercel address on your phone. The Welcome screen shows.
- [ ] `https://YOUR-RENDER-ADDRESS/api/health` shows `{"status":"ok"}` (the first call can take a minute on the free plan).
- [ ] Sign up, choose Machine Learning, and land on Home.
- [ ] Open a lesson with a video: it plays, the skip, download and share buttons work, the quick check appears when the video ends, and passing it (2 of 3) opens the next lesson.
- [ ] Ask the Project Coach and the Guide a question.
- [ ] As admin: add an opportunity with a flyer, publish it, and see it as a learner.
- [ ] "Apply on official page" opens the official link.
- [ ] Turn on your public portfolio and open the link in a private browser tab.
- [ ] Try the demo from the Welcome screen (nothing saves).
