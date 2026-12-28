# Putting Skillstair live (first deployment)

Four services work together. You only type your secret values into their websites, never into the code.

| Part | Service | Free plan | What it does |
|---|---|---|---|
| Website (frontend) | **Cloudflare Pages** | yes | shows the app to learners |
| Backend (API) | **Render** | yes | the "brain": lessons, quizzes, AI |
| Database + login + pictures | **Supabase** | yes | already set up |
| Lesson videos | **Cloudflare R2** | yes | already set up |

Order matters, because each step gives you an address that the next step needs. Do the steps in this order and write the addresses on paper:
**A** your Render address, **B** your Cloudflare address.

Never put a real value in any file of the project, and never commit `.env` files.

---

## Step 0. Before you start (once)

1. Push your code to GitHub yourself (`git push`). I never push for you.
2. Run the safety check below. It must print nothing:

   ```bash
   git ls-files | grep -E "(^|/)\.env($|\.)" | grep -v "\.env\.example$"
   ```
3. Have your Supabase project open: https://supabase.com/dashboard.

---

## Step 1. Render (the backend)

1. Go to https://dashboard.render.com > **New** > **Blueprint**.
2. Connect your GitHub and pick the Skillstair repository. Render reads `render.yaml` and fills in most settings for you. Check that they are these:

   | Setting | Choose |
   |---|---|
   | Name | `skillstair-api` |
   | Region | **Frankfurt (EU Central)** |
   | Instance type / plan | **Free** |
   | Root Directory | `backend` |
   | Build Command | `pip install -r requirements.txt` |
   | Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
   | Health Check Path | `/api/health` |

3. Render asks for the values marked secret. Type them in. **Names only here; find each value where it says:**

   | Variable (Render) | What it is for | Where you find the value |
   |---|---|---|
   | `DATABASE_URL` | connects the backend to the database | Supabase > Project Settings > Database > Connection string > **Session pooler** (copy it, then replace `[YOUR-PASSWORD]` with your database password) |
   | `SUPABASE_URL` | lets the backend check logins and use Storage | Supabase > Project Settings > API > **Project URL** |
   | `SUPABASE_SERVICE_ROLE_KEY` | lets the backend manage Storage (flyers). **Secret: only on Render** | Supabase > Project Settings > API > **service_role** key |
   | `GROQ_API_KEY` | the AI (Steppy, Project Coach) | https://console.groq.com > API Keys |
   | `GROQ_MODEL` | the main AI model name | https://console.groq.com > Docs > Models (copy the exact name; your `backend/.env` already has the one you use) |
   | `GROQ_FALLBACK_MODEL` | the second model, used if the first fails | same list |
   | `ALLOWED_ORIGINS` | the website addresses allowed to call the backend | your **B** address (Step 2). Type a temporary `http://localhost:5173` now and change it in Step 3 |

   Already filled by `render.yaml` (no need to type): `PYTHON_VERSION` (3.13.5), `FLYER_BUCKET` (`flyers`), `AI_LIMIT_PER_HOUR` (`20`).
   Optional: `GROQ_URL` (leave it out; the default is Groq's address).

4. Press **Apply / Create**. Wait until it says **Live** (the first build takes a few minutes).
5. Copy the address Render shows (like `https://skillstair-api.onrender.com`). This is **A**.
6. Open `A/api/health` in your browser. You must see `{"status":"ok", ...}`. It shows no secret.

> The free plan **goes to sleep** after about 15 minutes with no visitors. The next visit waits roughly a minute while it wakes up, then it is fast again. That is normal on the free plan.

---

## Step 2. Cloudflare Pages (the website)

1. Go to https://dash.cloudflare.com > **Workers & Pages** > **Create** > **Pages** > **Connect to Git**.
   (If the page only offers Workers, look for the small link "Looking to deploy Pages? Get started". This guide is written for Pages.)
2. Pick the Skillstair repository, then choose:

   | Setting | Choose |
   |---|---|
   | Project name | for example `skillstair` (your address becomes `https://skillstair.pages.dev`) |
   | Production branch | `main` |
   | Framework preset | **React (Vite)** or **None** |
   | Root directory (advanced) | `frontend` |
   | Build command | `npm run build` |
   | Build output directory | `dist` |

3. Open **Environment variables** and add these (for **Production**; add them for Preview too if you use previews):

   | Variable (Cloudflare) | What it is for | Where you find the value |
   |---|---|---|
   | `VITE_API_URL` | where the website finds the backend | your **A** address from Step 1, **no slash at the end** |
   | `VITE_SUPABASE_URL` | login and pictures | Supabase > Project Settings > API > **Project URL** (same as `SUPABASE_URL`) |
   | `VITE_SUPABASE_ANON_KEY` | login (this key is public by design) | Supabase > Project Settings > API > **anon / public** key |
   | `NODE_VERSION` | makes sure the build uses a new enough Node | type `22` |

   **Never** put `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` or `GROQ_API_KEY` in Cloudflare. Everything starting with `VITE_` ends up inside the public website code.
4. Press **Save and Deploy**. When it finishes, copy your address (like `https://skillstair.pages.dev`). This is **B**.

> `VITE_` values are baked in when the site is built. If you change one later, you must **redeploy** (Cloudflare > your project > Deployments > Retry/redeploy).

---

## Step 3. Tell the backend where the website lives

1. Render > `skillstair-api` > **Environment**: set `ALLOWED_ORIGINS` to your **B** address. No slash at the end. For two addresses, separate with a comma:
   `https://skillstair.pages.dev,http://localhost:5173`
2. Save. Render restarts by itself.

If the website says it cannot reach the server, a wrong `ALLOWED_ORIGINS` is the first thing to check (look at the browser console, F12: a red "CORS" message).

## Step 4. Supabase: allow the new address

Supabase > **Authentication** > **URL Configuration**:
- **Site URL**: your **B** address.
- **Redirect URLs**: add `B/**` (for example `https://skillstair.pages.dev/**`) and keep `http://localhost:5173/**`.

## Step 5. R2: allow the new address (for "Download for offline" and captions)

Cloudflare dashboard > **R2** > your bucket > **Settings** > **CORS Policy**: put your **B** address in `AllowedOrigins` (see "Cloudflare R2 settings" in `README.md`). No slash at the end.

## Step 6. The database content

The live database is your Supabase project, the same one you use on your computer. If you have not yet, on your computer run `cd backend && ./venv/bin/python seed.py` once. When you change `content.json` later, run it again, then commit the new `frontend/public/course.json` and push.

---

## What Cloudflare does with the project's files

- `frontend/public/_headers`: how long each kind of file may be kept (hashed code for a year; the page, `sw.js` never; `course.json` a short time in the browser and long on Cloudflare's network).
- Routes like `/home` or `/lesson/...` open `index.html` by themselves, because the site has **no** `404.html`. There is no `_redirects` file on purpose. **Do not add a `404.html`.**
- The service worker (`sw.js`) and `course.json` are plain files in `dist` and work as before. They never touch the backend or the videos.

## Check everything (do this on your phone)

- [ ] `A/api/health` shows `{"status":"ok", ...}` (the first time it can take a minute).
- [ ] `B` opens the Welcome screen.
- [ ] Reload `B/learn` (or any inner address): the app opens (not a "not found" page).
- [ ] Sign up and sign in work. (If the confirmation email opens a wrong address, fix Step 4.)
- [ ] Choose a track, open a lesson, the video plays.
- [ ] Ask Steppy a question (the AI answers).
- [ ] "Download for offline" works (if not: Step 5).
- [ ] After you push a change, the app shows "New version available" and refreshes.
- [ ] After you change `content.json` and run `seed.py` and push, a refresh shows the new lessons. If it still shows old lessons after a few minutes, tell me: it is `course.json` being kept too long.

## When something goes wrong

| What you see | What to check |
|---|---|
| Red "CORS" message in the console | `ALLOWED_ORIGINS` on Render: exactly your B address, no slash |
| "Could not reach the server" | `VITE_API_URL` on Cloudflare (no slash), then redeploy; is Render awake? open `A/api/health` |
| Everything works but sign-up email links fail | Supabase Site URL and Redirect URLs (Step 4) |
| Render build fails | Render > Logs. Tell me the last red lines |
| Blank page after a deploy | hard refresh; if it stays, tell me what the console (F12) says |
