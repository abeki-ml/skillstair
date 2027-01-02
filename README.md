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
./venv/bin/python seed.py   # loads content.json into the database (adds new lessons, updates old ones, never deletes). Run it again after you edit content.json and SAVE the file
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

- **Speed job (details in AGENT_LOG.md):** the build STOPS if the app grows past its size budget (`frontend/vite.config.ts`: 170 KB of JavaScript for a first visit, 20 KB of CSS, 130 KB for any piece that loads later). Fonts are our own files in `frontend/public/fonts/`. `python seed.py` also writes `frontend/public/course.json` (the public lessons, no answers): **commit that file after every seed**, so the website can show a lesson before the backend answers. `GET /api/health/speed` (admins) shows how long each endpoint takes. SQL files for Supabase are in `backend/migrations/` (optional: the backend adds columns and indexes by itself when it starts).
- **Speed numbers while you work:** `npm run dev`, open the browser console (F12), move between screens: one `[web-vitals]` line is written for each screen (LCP, INP, CLS). Nothing is sent anywhere.

## Look and feel (staircase, dark mode, pictures)

- **Dark mode:** a sun/moon button is always on screen: in the top bar on a phone, bottom of the sidebar on a laptop (and in the Admin and lesson screens, the landing page, sign-up and choose-a-track). One tap flips to the opposite of what you see. Your profile menu (the round initials button) has "Appearance" with Phone setting, Light and Dark, and Home, then Settings, then "Look" has the same three buttons with small pictures. By default the app follows your phone. Once you tap Light or Dark it stays that way, even if the phone changes; "Phone setting" (in the menu or in Settings) is the only way back to following the phone. The choice is kept on that device only, so there is nothing to set up.
- **Goal and study hours:** after sign-up you choose your track, then are asked your goal and how many hours a week you can study (each has Continue and "Skip for now"). In Settings on Home the same buttons save the moment you tap, with a short "Saved ✓" message. With your hours set, Home says "At 4 hours a week, you could finish in about N weeks". That guess uses `MINUTES_PER_CHAPTER` (30) at the top of `Home.tsx`: change it when you know the real average. Home greets in English only.
- **Pictures:** our own simple pictures are in `frontend/public/illustrations/` (`learner-laptop.svg` on the first page, and `empty-feedback.svg`, which is not used any more). To use a real unDraw picture, download it yourself from undraw.co, pick the orange colour (#F97316), and save it with the same file name. (unDraw's licence does not allow scripts to download them for you.)
- **First page:** "Try a question now" shows the first quiz question from `content.json` (Lesson 1, question 1), and "Open right now" shows the newest real opportunities you added in Admin. If you have added none, that strip is simply not shown. Nothing here is invented.
- **Steppy, the mascot:** he is drawn by ONE file, `frontend/src/components/Steppy.tsx`, from the approved pictures in `design/steppy/`. If you change a picture there, the same change has to be made inside that file (the pictures are kept as text in it). The pictures of Steppy are the seven SVG files in `design/steppy/` (with `steppy-design-sheet.png` as the reference picture).

## Lesson content

All lessons, quizzes, projects and video links live in `backend/content.json`. Edit it, then run `./venv/bin/python seed.py` again.
**Sample course:** `content.json` also has a track called "Sample course (for testing)" with one module and 3 sample lessons (ids `sample-1` to `sample-3`, no video). Choose it on the Tracks page (with a new account, because a learner stays in the track they chose) to try the lesson page: locks, passing the knowledge check, the saved progress, the module badge and the "top of the stairs" moment. It is not real course content. When you are ready to launch, change its `status` to `coming_soon` in `content.json` and run `seed.py` again.

Each lesson can also have a `transcript` (plain text) in `content.json`. It is **not shown to learners**: only Ask Steppy reads it (on the server), for lessons that have no caption file. If your Supabase database was made before transcripts existed, the backend adds the new column by itself the next time it starts.

Videos are MP4 files on Cloudflare R2: paste each public MP4 link into the lesson's `video_url`. A lesson with an empty `video_url` shows "Video coming soon" and cannot be marked done.

Two more OPTIONAL fields per lesson in `content.json` (leave them out or empty and the feature simply does not show for that lesson):

| Field | What it is | What learners see |
|---|---|---|
| `video_url_low` | link to the small 360p MP4 | a **Quality** button: "Normal (720p)" or "Data saver (360p)" |
| `captions_url` | link to the `.vtt` caption file | a **Captions** (CC) button |

After you add them, run `./venv/bin/python seed.py` again. The app never writes lesson content: only you edit `content.json`.

## Make a 360p video and captions (step by step)

Name your files in one pattern, for example `ml-m1-l3.mp4` (720p), `ml-m1-l3-360p.mp4` and `ml-m1-l3.vtt`, upload all three to your R2 bucket, and paste their public links into the lesson in `content.json`.

### A. The 360p "data saver" video

1. Install ffmpeg once (Ubuntu/Linux: `sudo apt install ffmpeg`; Windows: download it from ffmpeg.org; Mac: `brew install ffmpeg`).
2. In a terminal, go to the folder with your video and run (one line):

   ```
   ffmpeg -i ml-m1-l3.mp4 -vf scale=-2:360 -c:v libx264 -crf 28 -preset slow -c:a aac -b:a 64k -movflags +faststart ml-m1-l3-360p.mp4
   ```

   `scale=-2:360` makes the picture 360 pixels tall (the width follows). `-crf 28` makes the file small. `-movflags +faststart` lets the video start playing before it has fully downloaded. A 10 minute lesson is usually around 15 to 25 MB instead of 60 to 100 MB.
3. Play the new file once to check that the voice is clear, then upload it to R2.

### A2. Lesson posters with `tools/make_posters.py` (runs only on your laptop, not part of the app)

Every lesson has a designed thumbnail (navy ribbons with an orange tip, "Module 2 · Lesson 3", the title, the play button). `tools/make_posters.py` saves it as a small picture, `frontend/public/posters/<lesson code>.webp`, used as the video's first picture and in shared links.

1. Run `python seed.py` (it writes `frontend/public/course.json`), then `cd frontend && npm run build` (the poster tool uses the built website in `frontend/dist`).
2. From the project folder: `python tools/make_posters.py` (add `--force` to draw all of them again). It needs Google Chrome (or Chromium) and `ffmpeg`. If one is missing it tells you what to install.
3. Commit `frontend/public/posters/`. Only lessons whose title, numbers, length or design changed are drawn again.

`seed.py` tries this step for you at the end (it only works if the website is already built, and never stops the seed). Run the tool by hand after you add or rename lessons, or after the thumbnail design changes.

### B. Captions with `tools/make_captions.py` (runs only on your laptop, not part of the app)

It listens to the video with **faster-whisper** (free and open source, the "small" English model, on the CPU) and writes a `.vtt` file with captions of one row of at most 36 characters (one line at a time).

1. **One-time install.** It is NOT in `backend/requirements.txt` and does not touch the app. Make a separate Python environment outside the project and install it there (you need Python 3.9 or newer, and internet the first time):

   ```
   python3 -m venv ~/captions-env
   source ~/captions-env/bin/activate
   pip install faster-whisper
   ```

   On Windows the second line is `captions-env\Scripts\activate`. The first time you run the tool it also downloads the speech model (about 500 MB, once).
2. **Every time you want captions:** activate the environment (`source ~/captions-env/bin/activate`), go to the project folder, and run:

   ```
   python tools/make_captions.py path/to/ml-m1-l3.mp4
   ```

   It prints its progress, which takes a few minutes for each video on a laptop. Then it creates `ml-m1-l3.vtt` next to the video and prints the **full text** at the end.
3. **Check the spelling.** Compare the printed text with your speaker notes (names, tool names, numbers). Open the `.vtt` file in any text editor and fix any wrong words (keep the lines with `-->` as they are). If you want to start again, run the command with `--force` at the end (without it, the tool never replaces an existing `.vtt`).
4. **Check the file** (works on any `.vtt`, no speech model needed):

   ```
   python tools/make_captions.py --check path/to/ml-m1-l3.vtt
   ```

   It says `OK`, or `MAKE IT AGAIN` and lists the captions that are too long (more than 1 row, more than 36 characters in a row, or on screen more than about 6 seconds). A caption file where all the words sit in one long caption cannot follow the voice: make that one again with `--force`.
5. Upload the `.vtt` to R2 and paste its link into `captions_url`.

**R2 and captions:** when a lesson has captions, the video is loaded with the `crossorigin` setting so the caption file can load from R2. That means the CORS policy below must allow your website for the MP4 files too (it already does if you pasted the policy below), and your `.vtt` must be in the same public bucket.

## Lessons unlock in order, and "View as learner"
- A normal learner opens lesson 1 only. Each next lesson opens when the quiz of the lesson before it is passed (2 of 3 right). The backend enforces this (`open_chapter`), so typing a locked lesson's address, or calling its quiz or "done", is refused. Locked lessons show a padlock and "Pass the previous quiz to unlock"; pressing one explains why.
- Admins open everything. To see what learners see, open the profile menu and switch **View as learner** on (a burnt-orange banner reminds you; "Back to admin view" switches it off). In that view the normal locks apply and admin tools are hidden. It is only a view: nothing about your account changes.

## Captions, "Ask Steppy about this moment" and offline downloads
- **CC button:** a **CC** button always sits on the video (top right). With a `captions_url` it turns the captions on and off (only the current caption, 1 or 2 short rows, at the bottom of the video, white on a dark box; the choice is remembered on the device). Without one it says "Captions for this lesson are coming soon." **No lesson has a `captions_url` yet**, so make `.vtt` files (see "Make a 360p video and captions") and paste their links in `content.json`. There is no transcript panel on the lesson page.
- **Ask Steppy about this moment:** the button under the video pauses it and opens Steppy with "About 3:20: " typed in. The backend reads the lesson's caption file and gives Steppy the words from 30 seconds before to 15 seconds after that time, plus the lesson title. A lesson with no caption file uses its transcript instead (an estimate of the place). Steppy can answer with a "Jump to 3:20" button.
- **Download for offline:** the button saves the video (Normal or Data saver, as chosen) and its captions and practice task INSIDE the app (the browser's Cache Storage; nothing goes to the phone's Downloads folder). The **Downloads** page (profile menu, and a card on the Profile page) lists them with Play and Delete, the space used and the free space. Lessons with a saved copy get a small download-tick in the lesson list. Downloads belong to the signed-in learner on that browser; signing out asks "Remove your downloads from this device?".
- **Offline:** `frontend/public/sw.js` (a service worker) keeps the app's own files after the first visit, so the app opens with no internet and the Downloads page plays saved lessons with captions. It only runs in the live build (`npm run build`), not with `npm run dev`. Quizzes, Ask Steppy and progress need internet and say "You're offline. Connect to ...". A lesson watched offline is remembered; its progress (lessons with no quick check) is sent by itself when the internet is back, and a lesson with a quick check opens the check straight away.
- **R2 needs CORS for downloads and captions:** the page reads the MP4 and the `.vtt` file with `fetch`, so the bucket's CORS policy must allow your site's address (see "Cloudflare R2 settings"). Without it, playing still works but "Download for offline" fails and captions do not show.

## Settings (where each one goes)

| Setting | Local | Live | Where to find it |
|---|---|---|---|
| `DATABASE_URL` | backend/.env | Render | Supabase > Project Settings > Database > Connection string (Session pooler) |
| `SUPABASE_URL` | backend/.env | Render | Supabase > Project Settings > API > Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | backend/.env | Render | Supabase > Project Settings > API > service_role (secret) |
| `FLYER_BUCKET` | backend/.env | Render (`flyers`) | Supabase > Storage: a public bucket named `flyers` |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_FALLBACK_MODEL` | backend/.env | Render | console.groq.com |
| `GROQ_WHISPER_MODEL` (voice notes) | backend/.env | Render | console.groq.com |
| `MENTOR_WHATSAPP_NUMBER`, `MENTOR_HOURS` (Talk to a mentor) | backend/.env | Render | your mentor |
| `GROQ_URL` (optional) | backend/.env | Render | already set to Groq's address; leave it out |
| `AI_LIMIT_PER_HOUR` | backend/.env | Render (`20`) | your choice |
| `ALLOWED_ORIGINS` | backend/.env (`http://localhost:5173`) | Render (`https://skillstair.app,https://www.skillstair.app`, already in `render.yaml`) | CORS allows only these website addresses |
| `VITE_SUPABASE_URL` | frontend/.env.local | Cloudflare | same as `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | frontend/.env.local | Cloudflare | Supabase > Project Settings > API > anon key |
| `VITE_API_URL` | frontend/.env.local (`http://localhost:8000`) | Cloudflare (`https://api.skillstair.app`, also the default of a live build) | the backend address |

Never commit `.env` files or share these keys.

## Is the AI set up? (check in 5 seconds)

Open `http://localhost:8000/api/health` in the browser. It shows `"ai_configured": true` and the model name when `GROQ_API_KEY` and `GROQ_MODEL` are both filled in, and `"ai_missing": ["GROQ_API_KEY"]` (the names only, never the values) when one is empty. The backend also prints a line when it starts: `Settings file: ... AI: ready, model ...` or `AI: NOT set up, empty: ...`. The settings file is always `backend/.env`, whichever folder you start uvicorn from. **After you change `backend/.env`, stop uvicorn (Ctrl+C) and start it again**: settings are read once when it starts.

If Groq itself refuses, the chat says why: the key was not accepted, the model name was not accepted, the usage limit was reached, Groq had a problem, or the internet could not reach it. The exact reason from Groq is also written in the terminal where uvicorn runs (never the key).

## Supabase setup

1. Authentication > Sign In / Providers: turn on **Email**.
2. Authentication > URL Configuration > Redirect URLs: add `http://localhost:5173/**` and, later, `https://skillstair.app/**` and `https://www.skillstair.app/**`.
3. Sign up (email + password + a 6-digit code) and Reset password: follow `docs/email-templates/README.md` (Confirm email On, **Email OTP Length** 6, **Email OTP Expiration** 3600, **Minimum password length** 8, paste the Confirm sign up template, set up real SMTP before real learners use the app). Continue with Google: `DEPLOY.md`, Step 5b.
4. Storage: create a **public** bucket named `flyers`.
5. Make yourself admin (after you signed up once and opened the app). In the SQL editor run:
   `update profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR EMAIL');`

## Profile photos: set up the "avatars" bucket (you do this once)

The Profile page (`/profile`) lets a learner add a photo. The browser makes it 256 x 256 (WebP, under 100 KB) and uploads it straight to Supabase Storage, into a folder named with the learner's user id. Do this in the Supabase dashboard:

1. **Run the SQL.** Supabase > SQL Editor > New query > paste all of the block below > Run. It makes the bucket (public to view, 200 KB limit, only WebP or JPEG) and the safety rules. It is safe to run twice (the policies are dropped and made again).
2. **Check it:** Storage should now list a **public** bucket called `avatars`, and Storage > Policies should show 4 policies for `avatars`.
3. **Restart the backend** (stop uvicorn with Ctrl+C, start it again). On start it adds the two new profile columns by itself. Then do step 4.
4. **Run the second SQL block** (the "profiles" block) to fill in "Member since" for people who signed up before this change.

```sql
-- 1. The bucket: anyone can view the photos, files stay small, only WebP/JPEG
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 204800, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 204800, allowed_mime_types = array['image/webp', 'image/jpeg'];

-- 2. The rules. Each learner's folder is named with their user id.
drop policy if exists "Anyone can view avatars" on storage.objects;
drop policy if exists "Users upload to their own avatar folder" on storage.objects;
drop policy if exists "Users change their own avatar files" on storage.objects;
drop policy if exists "Users delete their own avatar files" on storage.objects;

create policy "Anyone can view avatars" on storage.objects
  for select using (bucket_id = 'avatars');

create policy "Users upload to their own avatar folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users change their own avatar files" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete their own avatar files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
```

```sql
-- The profiles table: the backend adds these two columns by itself when it starts; this is the same thing done by hand, plus
-- filling in "Member since" from the date each person signed up (only rows that have no date yet; nothing is deleted).
alter table profiles add column if not exists avatar_url text not null default '';
alter table profiles add column if not exists created_at timestamp;
update profiles p set created_at = u.created_at from auth.users u where u.id::text = p.id and p.created_at is null;
```

Notes: the backend only accepts a photo address that points into the learner's own folder of the `avatars` bucket. The bucket must be named exactly `avatars` (the website and the backend both use that name). A public portfolio shows the learner's photo (the learner turns the portfolio on themselves).

## Prepare a lesson video for fast streaming (HLS) and chapters

`tools/prepare_video.py` turns a lesson MP4 into a stream that starts fast and adapts to the learner's connection (720p and 360p in 6 second pieces), uploads it to R2, finds the slide changes (for chapters) and makes the captions. It runs only on your laptop, not in the app. A lesson WITHOUT a stream keeps playing its MP4 exactly as before, so you can do this lesson by lesson.

**One-time setup (about 10 minutes):**

1. Install ffmpeg: `sudo apt install ffmpeg`
2. Log in to Cloudflare once: `npx wrangler login` (a browser opens, press Allow). This needs Node.js (you already have it for the website).
3. For the captions step: `python3 -m venv captions-venv && captions-venv/bin/pip install faster-whisper` (skip it if `captions-venv` already exists from the captions steps above).
4. In R2 (Settings > CORS Policy) the policy from the next section must be on the bucket, because the player reads the stream with a normal web request. Without it the stream cannot play and the page falls back to the MP4 by itself.

**For each lesson** (from the project root; `ml-m1-l1` is the lesson id from `backend/content.json`):

```bash
python tools/prepare_video.py ml-m1-l1
```

It uses `videos/ml-m1-l1.mp4` if you have that file, otherwise it downloads the MP4 from R2 (and deletes the download at the end). The files go to `hls-output/ml-m1-l1/` on your laptop and to R2 under `hls/ml-m1-l1/`. The captions go to `captions/ml-m1-l1.vtt`. Both folders `videos/` and `hls-output/` are in `.gitignore`.

**How long it takes:** the streaming files take about as long as the video (a 10 minute video: about 10 minutes on a laptop). The upload depends on your internet (a 10 minute lesson is about 60 MB). The captions take a few minutes the first time (the speech model, about 500 MB, is downloaded once). Extra options: `--no-upload` (only make the files on your laptop), `--no-captions`, `--scene 0.1` (smaller number = finds more slide changes).

**At the end it prints** the streaming link, the captions link and the slides, for example `slide 1 0:00, slide 2 0:28`. Paste them into the lesson in `backend/content.json` (it is your file; I never write lesson content):

```json
"hls_url": "https://pub-xxxx.r2.dev/hls/ml-m1-l1/master.m3u8",
"captions_url": "https://pub-xxxx.r2.dev/captions/ml-m1-l1.vtt",
"chapters": [ { "start": 0, "title": "What is a model?" }, { "start": 28, "title": "Training data" } ]
```

- **Keep `video_url`** (the MP4) in the lesson: it is the fallback if streaming fails, and "Download for offline" uses it.
- The chapter titles it prints are only "Slide 1", "Slide 2"...: **rename each one yourself.** `start` is in seconds. Starts must go up and the first should be 0 (`python seed.py` warns if not).
- Then run `./venv/bin/python seed.py`, and commit the new `frontend/public/course.json`.

**Common errors**

| Message | What to do |
|---|---|
| `ffmpeg is not installed` | `sudo apt install ffmpeg` |
| `wrangler is not set up` or `not logged in` | `npx wrangler login`, then run again |
| `I could not download the video` | Check your internet, or put the MP4 at `videos/<lesson-id>.mp4` |
| `N files could not be uploaded` | Run the same command again (it is safe to repeat; it uploads everything again) |
| `faster-whisper is not set up` | The command is printed; run it, then run the tool again (everything else is already done) |
| `The speech model could not be downloaded` | The internet is slow or off. The streaming part is done; run again later for the captions |
| The lesson plays the MP4, not the stream | Open the browser console (F12). A red CORS message means the R2 CORS policy is missing or does not list your website address exactly |

## Cloudflare R2 settings for lesson videos

Playing a video needs only a **public** bucket (turn on the public `r2.dev` address, or connect your own domain). The **Download for offline** button (and captions) need CORS too:

1. Cloudflare dashboard > R2 > your bucket > **Settings** > **CORS Policy** > **Add CORS policy**.
2. Paste this (put your real Cloudflare address in; keep the localhost line while you test):

```json
[
  {
    "AllowedOrigins": ["https://skillstair.app", "https://www.skillstair.app", "http://localhost:5173"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

3. Save, then paste each public MP4 link into `video_url` in `backend/content.json` and run `./venv/bin/python seed.py` again.

If "Download for offline" says "We could not download the lesson", the CORS policy is the first thing to check (the origin must match exactly: no slash at the end).

## Put it live (you do these steps)

The full beginner guide, with every setting to choose and every variable name, is in **[DEPLOY.md](DEPLOY.md)**. In short: Render runs the backend (`render.yaml`), a Cloudflare Worker with static assets serves the frontend (`frontend/wrangler.jsonc` makes app routes open `index.html`; `frontend/public/_headers` keeps the cache rules), Supabase keeps the database and login, and Cloudflare R2 keeps the videos.

## Test the live app on a phone

- [ ] Open the Cloudflare address on your phone. The Welcome screen shows.
- [ ] `https://YOUR-RENDER-ADDRESS/api/health` shows `{"status":"ok"}` (the first call can take a minute on the free plan).
- [ ] Sign up, choose Machine Learning, and land on Home.
- [ ] Open a lesson with a video: it plays, the skip, download and share buttons work, the quick check appears when the video ends, and passing it (2 of 3) opens the next lesson.
- [ ] Ask the Project Coach and the Guide a question.
- [ ] As admin: add an opportunity with a flyer, publish it, and see it as a learner.
- [ ] "Apply on official page" opens the official link.
- [ ] Turn on your public portfolio and open the link in a private browser tab.
- [ ] Open the app signed out: only the first page, sign-up/sign-in, public portfolios and certificate checks open; every other address asks you to sign in.
