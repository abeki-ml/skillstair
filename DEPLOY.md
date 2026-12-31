# Putting Skillstair live (first deployment)

Your domain is **skillstair.app** (bought on Cloudflare). The plan:

| Address | What lives there | Service |
|---|---|---|
| `https://skillstair.app` | the website (frontend) | **Cloudflare Worker with static assets** (free), named `skillstair` |
| `https://www.skillstair.app` | only sends people to `https://skillstair.app` | Cloudflare redirect rule |
| `https://api.skillstair.app` | the backend (API: lessons, quizzes, AI) | **Render** (free) |
| (no address) | database, login, pictures | **Supabase** (already set up) |
| (no address) | lesson videos | **Cloudflare R2** (already set up) |

You only type secret values into the websites of these services, never into the project's files. Never commit `.env` files.

Order of the steps: **0** check, **1** Render, **2** connect `api.skillstair.app`, **3** the Cloudflare Worker, **4** connect `skillstair.app` and `www`, **5** Supabase, **6** R2, **7** database content, **8** check on your phone.

---

## Step 0. Before you start (once)

1. Push your code to GitHub yourself (`git push`). I never push for you.
2. Run the safety check. It must print **nothing**:

   ```bash
   git ls-files | grep -E "(^|/)\.env($|\.)" | grep -v "\.env\.example$"
   ```
3. Have your Supabase project open: https://supabase.com/dashboard.

---

## Step 1. Render (the backend)

1. Go to https://dashboard.render.com > **New** > **Blueprint**.
2. Connect your GitHub and pick the Skillstair repository. Render reads `render.yaml` and fills in most settings. Check they are these:

   | Setting | Choose |
   |---|---|
   | Name | `skillstair-api` |
   | Region | **Frankfurt (EU Central)** |
   | Instance type / plan | **Free** |
   | Root Directory | `backend` |
   | Build Command | `pip install -r requirements.txt` |
   | Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
   | Health Check Path | `/api/health` |

3. Render asks for the secret values. Type them in. **Names only here; each value is found where it says:**

   | Variable (Render) | What it is for | Where you find the value |
   |---|---|---|
   | `DATABASE_URL` | connects the backend to the database | Supabase > Project Settings > Database > Connection string > **Session pooler** (copy it, then replace `[YOUR-PASSWORD]` with your database password) |
   | `SUPABASE_URL` | lets the backend check logins and use Storage | Supabase > Project Settings > API > **Project URL** |
   | `SUPABASE_SERVICE_ROLE_KEY` | lets the backend manage Storage (flyers) and block a paused learner's login (admin > Learners). **Secret: only on Render** | Supabase > Project Settings > API > **service_role** key |
   | `GROQ_API_KEY` | the AI (Steppy, Project Coach) | https://console.groq.com > API Keys |
   | `GROQ_MODEL` | the main AI model name | https://console.groq.com > Docs > Models (copy the exact name; your `backend/.env` already has the one you use) |
   | `GROQ_FALLBACK_MODEL` | the second model, used if the first fails | same list |
   | `GROQ_WHISPER_MODEL` | turns Ask Steppy voice notes into text, for example `whisper-large-v3-turbo` | same list |
   | `MENTOR_WHATSAPP_NUMBER` | the mentor's WhatsApp number with country code (empty = "Talk to a mentor" is hidden) | your mentor |
   | `MENTOR_HOURS` | when the mentor replies, in plain words | your mentor |

   Already filled by `render.yaml` (check they are there, no need to type):

   | Variable (Render) | Value | What it is for |
   |---|---|---|
   | `ALLOWED_ORIGINS` | `https://skillstair.app,https://www.skillstair.app` | the website addresses allowed to call the backend (CORS). No slash at the end, no spaces needed |
   | `PYTHON_VERSION` | `3.13.5` | the Python version |
   | `FLYER_BUCKET` | `flyers` | the Supabase Storage bucket for opportunity flyers |
   | `AI_LIMIT_PER_HOUR` | `20` | most AI questions one learner can ask per hour |

   Optional: `GROQ_URL` (leave it out; the default is Groq's address).
4. Press **Apply / Create**. Wait until it says **Live** (the first build takes a few minutes).
5. Render shows an address like `https://skillstair-api.onrender.com`. Open `https://skillstair-api.onrender.com/api/health`: you must see `{"status":"ok", ...}` (no secret is shown).

> The free plan **goes to sleep** after about 15 minutes with no visitors. The next visit waits roughly a minute while it wakes up, then it is fast again. That is normal on the free plan.

---

## Step 2. Connect `api.skillstair.app` to Render

1. Render > `skillstair-api` > **Settings** > **Custom Domains** > **Add Custom Domain** > type `api.skillstair.app` > **Save**.
2. Render now shows the DNS record to add. It is a **CNAME** that points to your service address (`skillstair-api.onrender.com`; **copy the exact target Render shows**).
3. Add it in Cloudflare: https://dash.cloudflare.com > **skillstair.app** > **DNS** > **Records** > **Add record**:

   | Field | Value |
   |---|---|
   | Type | `CNAME` |
   | Name | `api` |
   | Target | `skillstair-api.onrender.com` (exactly what Render shows) |
   | Proxy status | **DNS only** (the grey cloud, not the orange one) |
   | TTL | Auto |

   If Cloudflare says a record named `api` already exists, change that one instead (an old `A` or `AAAA` record named `api` must be deleted, or Render cannot verify).
4. Back in Render, press **Verify** next to `api.skillstair.app`. It can take a few minutes. When it says verified, Render makes the HTTPS certificate by itself (it can take up to an hour).
5. Open `https://api.skillstair.app/api/health`. You must see `{"status":"ok", ...}`.

---

## Step 3. Cloudflare Worker with static assets (the website)

The website is a **Worker** named `skillstair` that only serves the finished files from `frontend/dist`. Its settings are in `frontend/wrangler.jsonc` (name, the `./dist` folder, and `"not_found_handling": "single-page-application"`, which opens `index.html` for every app address such as `/learn`, while real files such as the JavaScript, CSS, fonts, `course.json` and `sw.js` are sent as they are).

1. Go to https://dash.cloudflare.com > **Workers & Pages** > **Create application** > **Import a repository (Git)** > pick the Skillstair repository. (The Worker already exists? Open it instead: **Workers & Pages** > `skillstair` > **Settings** > **Build**, and check the same settings.)
2. The Worker name must be exactly **`skillstair`** (the same as `name` in `frontend/wrangler.jsonc`), or the deploy fails.
3. Choose these build settings:

   | Setting | Choose |
   |---|---|
   | Git branch (production) | `main` |
   | Root directory | `frontend` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Non-production branch deploy command (if asked) | `npx wrangler versions upload` |

   There is **no "output folder" setting** with Workers: the folder `./dist` is written in `frontend/wrangler.jsonc`.
4. Add the **build variables**. They go in the **Build** section (**Settings** > **Build** > **Variables and secrets**), not in the Worker's normal "Variables and Secrets" for running code. The website has no running code, so only build variables matter. All of them are read while `npm run build` runs:

   | Variable (build) | What it is for | Value, or where you find it |
   |---|---|---|
   | `VITE_API_URL` | where the website finds the backend | `https://api.skillstair.app` (no slash at the end). A live build uses this address even if you forget the variable; set it anyway so it is written down |
   | `VITE_SUPABASE_URL` | login and pictures | Supabase > Project Settings > API > **Project URL** (same as `SUPABASE_URL`) |
   | `VITE_SUPABASE_ANON_KEY` | login (this key is public by design) | Supabase > Project Settings > API > **anon / public** key |
   | `NODE_VERSION` | makes sure the build uses a new enough Node | type `22` |

   **Never** put `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` or `GROQ_API_KEY` in Cloudflare. Everything starting with `VITE_` ends up inside the public website code.
5. **Save and Deploy.** When the build is green, the test address `https://skillstair.<your-account>.workers.dev` shows the website (the backend will not accept it yet: that is on purpose, only your own domain is allowed). Open `/learn` on it: you must see the app, not a 404.

> `VITE_` values are baked in when the site is built. If you change one later, **build again** (Settings > Build > or push a new commit, or Deployments > the three dots > Retry build).

---

## Step 4. Connect `skillstair.app` and `www.skillstair.app`

Because the domain is in the same Cloudflare account, Cloudflare adds the DNS records for you.

1. Cloudflare > **Workers & Pages** > `skillstair` > **Settings** > **Domains & Routes** > **Add** > **Custom domain** > type `skillstair.app` > **Add domain**.
2. Do it again for `www.skillstair.app`.
3. Wait until both are active (a few minutes, the certificate is made by itself). If Cloudflare says a DNS record for that name already exists, delete the old record (**DNS** > **Records**) and add the domain again.
4. Send `www` to the main address: Cloudflare > **skillstair.app** (the domain, not the project) > **Rules** > **Redirect Rules** > **Create rule**:

   | Field | Choose |
   |---|---|
   | Rule name | `www to main` |
   | When incoming requests match | **Custom filter expression**: Field `Hostname`, Operator `equals`, Value `www.skillstair.app` |
   | Then: Type | **Dynamic** |
   | Expression | `concat("https://skillstair.app", http.request.uri.path)` |
   | Status code | `301` |
   | Preserve query string | **on** |

   Press **Deploy**. (The `www` record must have the **orange cloud / Proxied** on, which is how Step 4.2 creates it. The redirect runs before the Worker.)
5. Test: `https://www.skillstair.app/learn` must jump to `https://skillstair.app/learn`.

The backend already allows exactly `https://skillstair.app` and `https://www.skillstair.app` (`ALLOWED_ORIGINS` in Step 1). If you want to try the live backend from your own computer, add `,http://localhost:5173` to it on Render.

---

## Step 5. Supabase: allow the new addresses and set the sign-in rules

Supabase > **Authentication** > **URL Configuration**:
- **Site URL**: `https://skillstair.app`
- **Redirect URLs**: add `https://skillstair.app/**` and `https://www.skillstair.app/**`, and keep `http://localhost:5173/**`. (Google sign-in and the reset-password email both send people back to `/signup` on these addresses.)

Then do the sign-up settings and the email wording in `docs/email-templates/README.md`: **Confirm email** On, **Email OTP Length** 6, **Email OTP Expiration** 3600, **Minimum password length** 8, paste the Confirm sign up template, and set up **SMTP** (a real email service), because Supabase's built-in sender only sends a couple of emails an hour.

## Step 5b. Continue with Google (about 20 minutes, free)

You do this once. You need a Google account. **The Google client secret goes only into Supabase's dashboard, never into our code, never into a `.env` file of the website, and never into GitHub.** The website only ever knows the Supabase address; Supabase talks to Google.

**Part 1: Supabase gives you an address to copy**
1. Supabase > **Authentication** > **Sign In / Providers** > **Google**. Do not turn it on yet.
2. Copy the **Callback URL (for OAuth)**. It looks like `https://abcdefgh.supabase.co/auth/v1/callback`. Keep this tab open.

**Part 2: Google Cloud**
3. Go to <https://console.cloud.google.com> and sign in with your Google account.
4. Top bar > the project name > **New project** > name it `Skillstair` > **Create**. Make sure it is the selected project.
5. Menu (three lines) > **APIs & Services** > **OAuth consent screen** (newer name: **Google Auth Platform**). Press **Get started**.
   - **App name**: `Skillstair`. **User support email**: your email.
   - **Audience**: **External**. **Contact email**: your email. Accept the policy and press **Create**.
6. **Branding** (left menu): upload the Skillstair logo if you like. Under **Authorized domains** add `skillstair.app` and `supabase.co`. Save.
7. **Data Access** (left menu) > **Add or remove scopes** > tick `.../auth/userinfo.email`, `.../auth/userinfo.profile` and `openid` > **Update** > **Save**. (These three are the basic ones: Google does not need to review the app.)
8. **Audience** (left menu) > **Publish app** > confirm, so the status says **In production**. (If it stays on "Testing", only the test users you list can sign in.)
9. **Clients** (left menu; older name: **Credentials** > **Create credentials** > **OAuth client ID**) > **Create client**:
   - **Application type**: **Web application**. **Name**: `Skillstair website`.
   - **Authorized JavaScript origins**: add `https://skillstair.app`, `https://www.skillstair.app` and `http://localhost:5173`.
   - **Authorized redirect URIs**: **paste the Callback URL you copied from Supabase in step 2** (only that one).
   - Press **Create**. Google shows a **Client ID** and a **Client secret**. Copy both now (keep the secret private).

**Part 3: Back in Supabase**
10. Supabase > **Authentication** > **Sign In / Providers** > **Google**: turn it **On**, paste the **Client ID** and the **Client secret**, leave "Skip nonce checks" Off, press **Save**.
11. Check **Authentication > URL Configuration** (Step 5 above).

**Test it:** open the website, press **Continue with Google**, choose an account. A new person lands on "Choose a track". Someone who already has an account lands on Home with "Welcome back".

**What happens when the same email is used both ways** (from Supabase's own documentation, [Identity Linking](https://supabase.com/docs/guides/auth/auth-identity-linking)): when someone signs in with Google and an account with the same email already exists, Supabase **links** the Google sign-in to that same account (same user id, so the same progress, XP and certificate). Both ways of signing in then work. I could not try this against your real Supabase from here, so please test it once yourself: sign up with email and password, sign out, press **Continue with Google** with the same email, and check you see the same progress. Two cautions: (a) the linking only happens when the email addresses match, so someone who uses a different Google email gets a separate, new account; (b) keep **Allow unverified email sign-ins** Off. An email-and-password account that was never confirmed (the code never typed) is replaced when the same email signs in with Google: Supabase removes the unconfirmed one, so nobody can take over an address by signing up with it first.

## Step 6. R2: allow the new addresses (for "Download for offline" and captions)

Cloudflare > **R2** > your bucket > **Settings** > **CORS Policy**: `AllowedOrigins` must list `https://skillstair.app`, `https://www.skillstair.app` and `http://localhost:5173` (the full policy is in "Cloudflare R2 settings" in `README.md`). No slash at the end.

## Step 7. The database content

The live database is your Supabase project, the same one you use on your computer. If you have not yet, on your computer run `cd backend && ./venv/bin/python seed.py` once. When you change `content.json` later, run it again, then commit the new `frontend/public/course.json` and push.

---

## What Cloudflare does with the project's files

- `frontend/public/_headers`: how long each kind of file may be kept (hashed code for a year; the page and `sw.js` never; `course.json` a short time in the browser and long on Cloudflare's network). Workers static assets read `_headers` from `dist`, like Pages did.
- Routes like `/home` or `/lesson/...` open `index.html` because of `"not_found_handling": "single-page-application"` in `frontend/wrangler.jsonc`. There is no `_redirects` file on purpose (a Worker does not support the rewrite rule an SPA would need there).
- The service worker (`sw.js`) and `course.json` are plain files in `dist` and work as before. They never touch the backend or the videos.

## Check everything (do this on your phone)

- [ ] `https://api.skillstair.app/api/health` shows `{"status":"ok", ...}` (the first time it can take a minute).
- [ ] `https://skillstair.app` opens the Welcome screen.
- [ ] `https://www.skillstair.app` jumps to `https://skillstair.app`.
- [ ] Reload `https://skillstair.app/learn` (or any inner address): the app opens, not a "not found" page.
- [ ] Sign up works: the 6-digit code email arrives and the code is accepted. Sign in with the password works. "Forgot your password?" sends a link that opens "Choose a new password". Continue with Google works (Step 5b). (If the password-reset email opens a wrong address, fix Step 5. If no code arrives, check SMTP in `docs/email-templates/README.md`.)
- [ ] Choose a track, open a lesson, the video plays.
- [ ] Ask Steppy a question (the AI answers).
- [ ] "Download for offline" works (if not: Step 6).
- [ ] After you push a change, a returning visitor sees the new release at once (the page is fetched fresh); a tab that was already open shows "New version ready. Refresh".
- [ ] After you change `content.json`, run `seed.py` and push, a refresh shows the new lessons. If it still shows old lessons after a few minutes, tell me: it is `course.json` being kept too long.

## When something goes wrong

| What you see | What to check |
|---|---|
| Red "CORS" message in the console (F12) | `ALLOWED_ORIGINS` on Render: exactly `https://skillstair.app,https://www.skillstair.app`, no slash at the end. The `workers.dev` test address is not allowed, on purpose |
| "Could not reach the server" | Is `https://api.skillstair.app/api/health` working (Step 2)? `VITE_API_URL` on Cloudflare (no slash), then redeploy |
| Render says the domain is not verified | the `api` CNAME in Cloudflare: target exactly as Render shows, grey cloud (DNS only), no old `A`/`AAAA` record named `api` |
| Sign-up email links open a wrong address | Supabase Site URL and Redirect URLs (Step 5) |
| Render build fails | Render > Logs. Tell me the last red lines |
| `/learn` (or any app address) shows a 404 | `frontend/wrangler.jsonc` must be in the repository, root directory `frontend`, deploy command `npx wrangler deploy`, and the build must be green |
| Deploy fails with "name" or "assets directory" errors | the Worker is named `skillstair`; the build command ran (`dist` exists) |
| Blank page after a deploy | hard refresh; if it stays, tell me what the console (F12) says |

## Start fresh: delete every account (only when you want a clean start)

Deleting users removes only the **login** (Supabase's `auth.users`). Our own tables (profiles, progress, quiz attempts, XP, goals, certificates, saved opportunities, notify-me, chat history) have **no link to `auth.users`**, so they are **not** cleaned automatically. The photos in the `avatars` bucket are not removed either. Lessons, quizzes, projects and opportunities are never touched. Do it in this order:

1. **Our tables first:** Supabase > **SQL Editor** > New query > paste `backend/migrations/004_fresh_start.sql` (read the line-by-line comments inside it first) > Run. It is made so you can run it again safely.
2. **The photos:** Supabase > **Storage** > bucket `avatars` > tick all the folders > **Delete**. (Deleting rows with SQL would leave the picture files behind, so use the dashboard.)
3. **The logins:** Supabase > **Authentication** > **Users** > tick the box at the top of the list (select all) > **Delete users** > confirm. (Or in the SQL editor: `delete from auth.users;`.)
4. **Your own admin account:** sign up again with the website, then make yourself admin (README, "Supabase setup", step 5).

## The CV builder: one SQL file to run

Before (or right after) putting the CV builder online: Supabase > **SQL Editor** > New query > paste `backend/migrations/006_cv.sql` > Run. The backend does not make this table by itself. Until you run it, the CV page says it isn't set up yet.

## The portfolio form: one SQL file to run

1. Supabase > **SQL Editor** > New query > paste `backend/migrations/007_portfolio.sql` > Run. It makes two tables and the private `portfolio` bucket.
2. Supabase > **Storage**: `portfolio` is listed and is **not** public. Under **Policies** it has none; do not add any.
3. Render already needs `SUPABASE_SERVICE_ROLE_KEY` (picture uploads use it). Deploy the backend so it installs Pillow.

When you delete accounts, also empty the `portfolio` bucket in the Storage dashboard.
