# Skillstair code guide

A short map of the code, in simple words.

## Which file runs first?

- **Website (frontend):** `index.html` loads `src/main.tsx`, which starts `src/App.tsx`. `App.tsx` decides which screen to show.
- **Server (backend):** `uvicorn main:app` loads `backend/main.py`. When it starts, it creates the database tables.

## How data flows

Example: a learner opens the Learn tab.

1. `screens/Learn.tsx` calls `useGet('/api/learn')` from `api.ts`.
2. `api.ts` looks in its memory first. If it has seen `/api/learn` before, the screen shows that answer at once. Then it asks the backend quietly, and updates the screen if something changed. If it has not seen it, it sends the request (with the login token it already holds) and the screen shows a grey skeleton until the answer arrives.
3. `main.py` receives the request. It checks the token and finds the learner. It reads the lessons and progress from the database (tables in `database.py`) and sends back JSON.
4. `api.ts` puts the JSON in its memory and hands it to the screen, and the screen shows it.

Saving works the same way in the other direction. For example, "Check my answers" in a lesson goes screen, then `api.ts`, then `main.py`, then the database.

**The memory in `api.ts` (why the app feels instant):**
- `useGet(path)` shows a remembered answer straight away and refreshes it in the background (an answer younger than 5 seconds is not asked for again). Two screens asking for the same path share one request.
- `useGet(path, true)` ("keep previous") keeps the old answer on screen while a new path loads. The lesson page uses it, so moving to another lesson never clears the screen.
- `hot(to)` is added to links (`<Link {...hot('/lesson/5')}>`). When the mouse, a finger or the keyboard reaches the link, `warm()` loads that screen's code and data, so the click finds everything ready.
- `warmUp()` (called by Home) asks `GET /api/bootstrap`, which gives the four Home answers and the next lesson in ONE request.
- `send()` saves something and then quietly refreshes the main screens (`/api/me`, `/api/learn`, `/api/projects`...). Other remembered answers are marked old and are checked again next time they are shown.
- Instant buttons: `snapshot()` copies the memory, `changeAll()` edits remembered answers at once, and `restore()` undoes it if the server says no. "Mark complete" uses this. "Check my answers" shows "Checking..." and puts the server's result straight into the memory.
- The memory is emptied when another person signs in or out.

**Screens in pieces:** `App.tsx` loads every screen except the landing page as its own small file (`screenOf`). They are fetched when the page is quiet and when a link is hovered, so a click never waits for code.


**Layout:** `App.tsx` makes a frame as tall as the screen. The sidebar and bars never move; only the middle area (marked `data-scroll`) scrolls, and `useKeepScroll` remembers where each screen was scrolled to.

**AI:** `main.py` calls `ai.py`, which asks Groq. The Guide can only use facts the backend looks up in our own database.

## Frontend: `frontend/src/`

| File | What it does |
|---|---|
| `main.tsx` | Starts React and turns on the router. |
| `App.tsx` | All the routes. Sends logged-out people to the sign-in page (they come back to the page they wanted afterwards). Draws the laptop sidebar and the phone tab bar. |
| `index.css` | Colours, fonts, and the shared look for cards, buttons and inputs. Also the small motion helpers: `.rise` (slide up), `.pop`, `.fill` (bar grows), `.shake`, `.wobble`, `.shine`, `.lift` (hover). They only move transform and opacity, and stop when the phone has "reduce motion" on. |
| `api.ts` | Every call to the backend, plus sign up / sign in / sign out with Supabase. |

Steppy (`components/Steppy.tsx`): the ONE file that draws the mascot. `<Steppy mood="wave" size={160} />` (moods: wave, celebrate, encourage, think, climb, sleepy, avatar) and `<SteppySays mood="sleepy">words</SteppySays>` (Steppy with a speech bubble). The pictures are the approved SVGs from `design/steppy/`, kept as text inside the file so they can move: each copy gets its own gradient names, he bobs (3 s), blinks every few seconds and hops when the mood changes. With "reduce motion" nothing moves. Without `size`, give him a height with `className` (for example `h-32 lg:h-48`). The avatar is a round face on a cream circle (good in dark mode). Use `decorative` when the words next to him say it all (hidden from screen readers), otherwise he reads as "Steppy waving" and so on. Where he appears: the first page hero and sign-up (wave), a failed quick check (encourage), a passed one (celebrate with confetti), the level-up screen (climb), every staircase (`StairMascot`), "Ask Steppy" (avatar and think), the empty states and the Home streak reminder (sleepy), the final course quiz (think while you answer, then celebrate or encourage), the "You reached the top!" screen (climb, big, with confetti) and the Project Coach's "no feedback yet" (think). The reminder shows when you have a streak, have not studied today (`studied_today` from `/api/learn`) and have a next lesson.

Screens (`screens/`):

| File | What it does |
|---|---|
| `Welcome.tsx` | The landing page: slim see-through top bar, hero, "Try a real question", "Watch Lesson 1" (poster card), how it works (5 steps in the real learner order, with 5 demos, plus an "Ask Steppy" side note), FAQ, a last call to action and the footer. |
| `SignUp.tsx` | Sign up, sign in and forgot password. |
| `ChooseTrack.tsx` | Pick your track. Only Machine Learning is open. The rest say "Coming soon". |
| `Home.tsx` | Your next step, streak, week, project progress and matched opportunities. |
| `Learn.tsx` | The learning path (modules and chapters). Also the final quiz at `/learn/quiz`. |
| `Lesson.tsx` | The lesson page. Laptop: the course outline on the left (own scroll), the lesson on the right, a fixed bottom bar with Previous and Continue. Phone: the outline is a bottom sheet opened by the progress button ("15%"). The lesson shows the title, "How this lesson works", the video (skip, download, share), the knowledge check (2 of 3 to pass, unlimited retakes) and the practice task. Continue stays disabled until the lesson is done. Small functions inside: `Outline`, `LessonRow`, `Staircase` (the staircase picture and learner dot), `Tick`, `Padlock`, `Badge`, `Confetti`, `Celebration`. |
| `Build.tsx` | Your 3 projects and which are locked. |
| `Project.tsx` | One project: brief, milestones, and the AI Project Coach chat. |
| `Opportunities.tsx` | The list of checked opportunities, with search and filters. |
| `OpportunityDetail.tsx` | One opportunity, how we checked it, and save / apply. |
| `Guide.tsx` | "Ask Steppy": the chat (full screen and the floating panel), starter chips, code blocks with a Copy button, opportunity cards. `App.tsx` shows the orange floating "Ask Steppy" button on the laptop only (on a phone the "Steppy" tab does the same job; the button is hidden on lesson pages, where Ask Steppy is under the video). Steppy's round face is next to his messages and in the header, and he "thinks" while an answer is being written. |
| `Certificate.tsx` | Your certificate. The same file also shows the public page `/verify/:id`. |
| `Portfolio.tsx` | Your public portfolio (print to PDF). |
| `PortfolioForm.tsx` | The private portfolio details form (`/portfolio/edit`): draft, pictures, link name, publish. |
| `CV.tsx` | The private CV builder (`/cv`): edit, reorder, live preview, 3 templates, A4 PDF download. |
| `Admin.tsx` | Admin only: add and edit opportunities, upload flyers, score submitted projects. |

## Backend: `backend/`

| File | What it does |
|---|---|
| `main.py` | All API routes. Checks the login token on every private route. Applies the rules: chapters in order (admins can open any), the next lesson opens only after the quick check is passed (checked here, not just on screen), project unlocks, certificate marks. |
| `database.py` | Reads settings from `.env`, connects to the database, and defines the tables. |
| `ai.py` | Talks to Groq for the Project Coach and the Guide. Applies the hourly limit. The Guide gets a short "facts" message built by `main.py` (learner, open lesson, tracks, up to 10 open opportunities, last 10 messages), streams its answer, and removes any web link that is not in our data. |
| `content.json` | All lesson content: tracks, modules, chapters, video links, practice tasks, quizzes, projects. **Faridat edits this file.** |
| `seed.py` | Copies `content.json` into the database. Safe to run again after you edit the file. |
| `test_main.py` | Automatic tests (they use a throwaway database and a fake AI). |
| `requirements.txt` | The Python libraries. |
| `.env.example` | The names of the settings you need, with no real values. |

## The "climb" pieces, dark mode and the landing page

- **Shared climb pieces:** `StairMascot` (the little Steppy who stands on a step) lives in `screens/Welcome.tsx`. `CountUp` (a number that counts up) and `ModuleStairs` (one step per module; the block hops to the new step) live in `screens/Learn.tsx` and are also used by Home and the level-up screen in `Lesson.tsx`. The block remembers its step on this device (`localStorage` key `stairs:<trackId>`).
- **XP:** worked out from real progress in `xpOf` (`api.ts`): 10 per finished lesson + 50 per finished module. It is never stored.
- **AI setup and errors:** `database.py` finds `backend/.env` from its own folder (`ENV_FILE`), so it does not matter where uvicorn is started. `ai.ai_missing()` lists the empty AI settings (names only); `/api/health` shows `ai_configured`, `ai_model` and `ai_missing`. `ai.groq_problem()` turns a failed Groq call into an honest message (wrong key, wrong model name, limit reached, Groq down, timeout, no internet); a wrong key is not retried with the fallback model. The frontend has no "AI is set up" flag of its own: it shows the message the backend sends.
- **Profile page (`screens/Profile.tsx`):** photo, name, email, track, goal and hours. A chosen picture is checked (JPG/PNG/WebP, up to 5 MB), cut to a square, shrunk to 256 x 256 on a canvas and saved as WebP (`smallSquarePhoto`), then shown as a round preview with Save and Cancel. Save calls `savePhoto` in `api.ts`: it uploads into the learner's own folder of the Supabase `avatars` bucket (`<user id>/photo-<time>.webp`), saves the address with `saveProfile`, then deletes the old file. If anything fails the old photo stays. `Avatar` (in `Welcome.tsx`) draws the photo or initials everywhere: profile button, profile menu, Ask Steppy chat, portfolio. The backend (`update_me` in `main.py`) only accepts an address inside the learner's own folder. `saveProfile` is the one function that saves profile changes (screen first, undone if the server says no).
- **Goal and hours:** `GoalChoices` and `HoursChoices` (in `ChooseTrack.tsx`, used by Home's Settings too) are the tap-to-choose buttons. `ChooseTrack` has three steps (track, goal, hours); the track is saved on Continue, and goal/hours are saved on Continue (or not at all on "Skip for now"). Questions already answered are not asked again. In Home's `Settings`, `save()` updates the screen at once, sends the change and shows a toast ("Saved ✓" for 2 seconds, or "Couldn't save, try again" and the old choice comes back). `finishEstimate()` in `Home.tsx` turns chapters left, `MINUTES_PER_CHAPTER` and the hours into weeks.
- **The design system (`index.css`, Job 3):** every look comes from one place. Size and space steps follow an 8px grid. Type classes: `.display` (landing headline), `.h1` (screen title), `.h2` (section), `.h3` (card title), `.small`, `.eyebrow`. Shapes: `--radius-card` (24px) and `--radius-control` (16px). Depth: `--shadow-card`, `--shadow-lift`, `--shadow-pop` and one orange glow `--glow-accent` (only on the main button). Ready-made pieces: `.card`, `.inset` (a soft box inside a card), `.hero` (the blue banner), `.chip` (small pill), `.lift-card` (a card that rises when pointed at), `.check` and `.radio` (tick boxes), `.skeleton` (loading shapes). To change the look of the whole app, change the token or class there, not each screen. Only transform and opacity animate.
- **Dark mode:** colours are names (`bg-card`, `text-link`, `bg-night`...) defined in `index.css`; the `.dark` class on `<html>` swaps their values. `index.html` sets the class before the first paint; `getTheme`/`setTheme`/`useTheme` in `api.ts` keep the choice (`localStorage` key `theme`: `light`, `dark`, or no key = follow the phone). The inline script in `index.html` also sets the `color-scheme` and `theme-color` meta tags and a plain page background, so there is no white flash. `setTheme` fades the colours with the browser's View Transition (opacity only; skipped with "reduce motion"). There is no sun/moon button any more (removed in the "certificate, landing and phone polish" job). The choice is made in two places only: **Profile > Settings > Appearance** (System, Light, Dark, with a small preview of each; the code is in `Profile.tsx`) and the Appearance rows of `ProfileMenu` in `App.tsx`. System (no saved key) follows the device live. The phone has a top bar (logo, profile menu) in `Layout`.
- **Pictures:** our own SVGs are in `frontend/public/illustrations/`. To use a real unDraw picture, download it by hand and save it with the same file name.
- **Landing page, public data:** two routes need no login: `GET /api/public/sample-question` (the first quiz question of the first track's first lesson, with its answer and explanation) and `GET /api/public/opportunities` (the latest 8 open opportunities, only title, type, organisation and dates). `Welcome.tsx` shows them in "Try a question now" (nothing is saved) and the "Open right now" strip (hidden when there are none). The example certificate is the same drawing, clearly labelled "Example".

## Other files

- `AGENT_LOG.md`: a log of every step.
- `README.md`: how to run and deploy.
- `render.yaml`: backend deploy settings (Render).
- `frontend/wrangler.jsonc`: the Cloudflare Worker for the website (name `skillstair`, files from `./dist`, and `single-page-application` so an app address like `/learn` opens `index.html`).
- `frontend/public/_headers`: cache rules for the live website (Cloudflare reads it from `dist`). The website calls the backend directly at `VITE_API_URL`, so the backend allows the website's address with `ALLOWED_ORIGINS` (CORS, `read_allowed_origins` in `main.py`).
- `DEPLOY.md`: the step-by-step guide to put the app live (Render, Cloudflare, Supabase, R2).

## Motion
The app uses one animation library, `motion` (Framer Motion). `main.tsx` wraps the app in `LazyMotion` and `MotionConfig reducedMotion="user"`. Screens use `m.div`, `m.li` etc. (never `motion.div`) for things that need timing: the landing logo building itself and scroll reveals in `Welcome.tsx`, the confetti and padlock in `Lesson.tsx`, and the progress ring in `Learn.tsx`. Simple effects use the CSS classes in `index.css` instead. The lesson page saves the finished lesson's id in `sessionStorage` (`justDone`) so the Learn page can pop its tick.

## The lesson page and its data
**The frame stays, the lesson swaps.** `Lesson.tsx` has an outer `LessonPage` (outline, top bar, bottom bar, phone sheet) that never leaves the screen, and an inner `LessonBody` (video, quick check, practice) that has `key={lesson.id}` so its answers start fresh for every lesson. While the next lesson loads, the old one stays on screen a little dimmed (`switching`). Grey skeletons show only on the very first load of the page. The highlighted outline row follows the address, and locked rows are plain `div`s, so they show their lock without any request. When a lesson opens, the next and previous lessons (never a locked one) are loaded in the background, and the next lesson's video starts loading its first bytes.

`GET /api/chapters/{id}` sends everything the page needs in one answer: the lesson (not its `transcript`: only Ask Steppy reads that, on the server), the questions, `previous_id` / `next_id`, the course title and the whole `outline` (modules, each lesson's state `done` / `open` / `locked`, minutes, whether it has a quiz, and the progress percent). The backend decides the states (`outline_of` in `main.py`), and it also refuses to open a locked lesson, so the lock is not only on the screen. Passing a quiz (`POST /quiz`) or pressing Mark complete (`POST /done`) saves a `ChapterProgress` row for that learner in the database and answers with `first_pass`, `module_done` and `course_done`. The page uses these to play the tick, the padlock, the module badge with confetti, and the "you reached the top" moment. The percent is `done / total x 100`, rounded with .5 going up (`percent_of`).

- **Captions and "Ask Steppy about this moment" (`Lesson.tsx`, `Guide.tsx`, `App.tsx`, `main.py`):** the **CC** pill sits on the video (`toggleCaptions`; the choice is saved in `localStorage` "captions"; with no caption file it shows a "coming soon" note instead). The browser draws the captions itself from the `.vtt` file, one caption at a time (`video::cue` in `index.css` makes them big and white on dark). The "Ask Steppy" tool under the video calls `askAboutMoment(seconds)` in `api.ts`, a page event that `AskSteppy` (in `App.tsx`) hears: it opens the panel and hands `GuideChat` a `prefill` ("About 3:20: "). When the question is sent, `momentOf` reads the time from the start of it and `askGuide` sends it as `video_time`. In `main.py`, `guide_context` adds a `<moment>` part made by `moment_text`: the captions between `time - 30 s` and `time + 15 s` (`caption_cues` reads and `parse_captions` splits the `.vtt` file named by `captions_url`), or an estimated part of the lesson transcript when there is no caption file. The Steppy rules allow the marker `[jump 3:20]`; `Inline` in `Guide.tsx` turns it into a "Jump to 3:20" button that calls `jumpVideoTo`, which the lesson page hears (`onJumpVideo`).
- **Offline downloads (`api.ts` section "Downloads for offline", `Downloads.tsx`, `public/sw.js`):** `downloadLesson` reads the video piece by piece (so the progress circle moves; Cancel aborts it) and puts three entries into the browser's Cache Storage box `skillstair-downloads-v1`: `/offline/<user id>/<lesson id>/video`, `/captions` and `/meta` (title, size, date, practice task). The meta is written last, so a half-finished download never shows. `useDownloads` gives screens the list and the downloads in progress. `openDownload` turns the saved video and captions into temporary `blob:` addresses for the offline player. `markWatched` / `syncWatched` remember a lesson watched offline and send its progress when the internet is back. `sw.js` keeps the app's own files (page first from the internet, files from the box first) and never touches `/api/`, videos or other websites except the Google font files. `registerOffline` starts it (live build only) and later tells it which files the page used, so every screen's code is kept. The signed-in id is also kept in `localStorage` "lastUser", so the app still opens offline.

- **View as learner (`api.ts`, `App.tsx`, `main.py`):** the profile menu switch calls `setViewAsLearner`, which saves `viewAsLearner` in `localStorage` and reloads. From then on `call()` and `askGuide()` add the header `X-View-As: learner` (`viewHeaders`). In `main.py` a small middleware (`read_view_as`) puts that into the `viewing_as_learner` flag for the request, and `is_admin_now(user)` is used instead of `user.is_admin` for the lesson locks (`open_ids_of`), the project locks, `/api/me` and the admin routes. The header can only remove admin power.

## Streaming video (HLS) and chapters
A lesson can have two optional extra fields in `content.json`: `hls_url` (the `master.m3u8` link that `tools/prepare_video.py` prints) and `chapters` (a list of `{start, title}`, `start` in seconds). The backend keeps them in two columns of the `chapters` table (`hls_url`, `video_chapters`), `seed.py` checks them (`check_chapters`: first start at 0, starts going up, every chapter has a title) and `GET /api/chapters/{id}` sends them as `hls_url` and `chapters`. `frontend/public/course.json` has them too.

**How the player picks a way to play (`LessonBody` in `Lesson.tsx`):** `mode` is one of three words. `'native'` when the browser plays HLS itself (Safari, iPhone: `canPlayNativeHls`), `'hlsjs'` when it has `MediaSource` (almost every Android phone and laptop; the `hls.js` library is loaded with `import()` only then, so lessons without a stream never download it), and `'mp4'` for everything else AND whenever the stream fails (a fatal hls.js error switches to the MP4 at the same second, using the `resume` ref). A lesson with no `hls_url` behaves exactly as before.
- The video tag only loads metadata until you press play (`preload="metadata"`); hls.js is created with `autoStartLoad: false` and `startLoad()` runs on the first play or seek.
- **Quality:** `level` is `'auto'`, `'normal'` (720p) or `'low'` (360p). Auto starts at 360p and steps up when the connection is good. Data saver (the profile setting) forces 360p and hides Auto. For an MP4 lesson the menu has only the two old options.
- **Offline downloads still use the MP4** (`downloadLesson` is not changed).

**Chapters (`ChapterBar` in `Lesson.tsx`):** a row of pieces under the video, one per chapter, each as wide as the chapter is long. Press or tap a piece to jump to its start (a real `<button>`, 44px tall touch area; its title shows as a tooltip on hover or tap). Under the bar it shows "Chapter 2 of 3: title" and the time, and it listens to the video's own events (`timeupdate`, `seeking`), so it does not make the page re-render while the video plays. The tools row also has a "Chapters" button that opens the list; tapping a row calls `jumpTo`. Before play the length comes from the lowest playlist (`lengthOfPlaylist` adds up the `#EXTINF` lines), so the bar is the right size at once.

**`tools/prepare_video.py`** (runs on Faridat's laptop only): checks `ffmpeg` and `npx wrangler`, finds `videos/<id>.mp4` (or downloads it from the public R2 link), makes the 720p and 360p streams (`make_hls`), uploads them to `hls/<id>/` in the bucket 8 files at a time with 3 tries (`upload_all`), finds the slide changes with ffmpeg's scene detection (`find_slides`, `parse_scene_times`, `slides_from_times`; changes less than 3 s apart are ignored), makes captions with `make_captions.py` (`captions_step`) and prints all the links plus a ready-to-paste `chapters` list (`chapters_json`). The pure parts (parsing, slide list, upload plan) are tested in `test_main.py`.

## Speed tools in the app
- **Speed report:** `GET /api/health/speed` (admins only) answers the average and slowest time per endpoint since the server started. `time_and_cache` in `main.py` fills it and also sets the `Cache-Control` word on every answer.
- **Web Vitals (`api.ts`, bottom):** `watchWebVitals` (started in `main.tsx`) uses the browser's own `PerformanceObserver` to read LCP, CLS and the slowest click (INP) for each screen. `screenChanged` (called by `App.tsx` when the address changes) closes the numbers of the screen you left. They are printed in the browser console in development only. PostHog and Sentry are not set up, so `sendVitals` is where a call to them would go.
- **Speed budget:** `sizeBudget` in `vite.config.ts` stops `npm run build` when the first-visit JavaScript is over 170 KB gzipped, the CSS over 20 KB, or one lazy piece over 130 KB.

## The first page and sign-in: "product story" look
- **Gradient pictures (`public/illustrations/fluid-wide`, `fluid-tall` and `fluid-card`, `.avif` and `.webp`):** soft flowing gradients in Skillstair colours (deep navy base, an orange glow in one corner, a little blue light), painted once on my laptop and saved as small pictures (AVIF about 5 KB, WebP about 12 KB), so the phone never has to draw them. `.fluid` (always navy, in light and dark mode) in `index.css` puts the picture on a `::before` layer; the first line of each rule is the WebP, the second line is the AVIF (`image-set`), and a browser that cannot read the second line keeps the first. The very slow drift (`fluid-drift`, 40 seconds, transform only) runs only while the panel is on screen (`data-live="1"`, set by `Fluid` in `Welcome.tsx`) and never with "reduce motion". `index.html` asks for the navy AVIF early on `/` and `/signup` only, so it is part of the first paint and not a late extra picture (this kept the Largest Contentful Paint the same).
- **`useInView(ref, amount, margin)` (in `api.ts`):** true while the element is on screen. It is the one small helper behind the drift and the demos.
- **The step demos (`Welcome.tsx`: `PlayerMock`, `PassMock`, `PracticeMock`, `PortfolioMock`, `CertificateMock`, shown by `HowSteps`):** small copies of the real app screens built from the same classes (`card`, `chip`, `eyebrow`, `Steppy`), not screenshots. Each is ONE CSS timeline in `index.css` (`.dm-...` classes, every part 10 seconds, so they stay in step). `Demo` builds the pictures only when you are about to reach them (400px early), sets `data-live="1"` while at least 40% is on screen, and `.demo[data-live='1']` switches the animations from paused to running: they start when first seen, loop with a pause on the last picture, and pause when you scroll away. Only `transform` and `opacity` move. The plain style of each part is the FINISHED picture, so with "reduce motion" (where `index.css` turns all animation off) people see the final frame. Screen readers get one sentence per demo (`role="img"` and `aria-label`).
- **`ProgressMock` and `Fluid` (exported from `Welcome.tsx`):** the Home progress card picture (staircase, streak, XP, Steppy) and the gradient panel. The hero and the laptop side of the sign-in page share them. `SignUp.tsx` is split on laptops (gradient left, form right) and has a short gradient header above the form on phones.
- **Stand-in fonts:** the "Fallback" faces in `index.css` now have a regular and a bold version, each measured against the real font, so text moves less when the real font arrives.

## The rebrand: blue-and-white, "liquid light" (Parts 1 to 6) (the colours were replaced by "Navy & Sunset", see the last section; the structure below still holds)
- **Colours live in one place:** the `@theme` block (light) and the `:root.dark` block at the top of `index.css`. Screens never write a hex colour; they use names: `bg-brand` (main buttons, bars, rings), `text-link` (blue TEXT; never use `text-brand` for words, it is too weak on the dark page), `bg-wash` (very light grey sections), `bg-sky` / `bg-pale` (soft blues), `text-ink` / `text-muted`. Errors are `bg-danger-tint text-danger-text` (red). To change the blue, change `--color-brand` and its friends in those two blocks.
- **Orange (`bg-accent`, `bg-accent-tint`, `text-accent-text`) is ONLY for Steppy, XP, streaks and celebrations.** If you need a "highlight" for anything else, use blue.
- **The gradient:** three small pictures in `public/illustrations/` (`fluid-wide`, `fluid-tall`, `fluid-card`, AVIF and WebP). CSS classes: `.fluid` (wide), `.fluid .fluid-tall`, `.fluid .fluid-card`, and `.hero` (the Home/Build cards). Use them on a rounded panel with white text on top, never behind a whole page of text. The `Fluid` component in `Welcome.tsx` is the same thing with a slow drift while on screen (`shape="wide" | "tall" | "card"`).
- **Two main-button looks:** `btn-blue` on white surfaces, `btn-light` (white, blue text) when the button sits on the gradient. One main button per screen.
- **The five landing demos** (`Welcome.tsx`): `PlayerMock`, `PassMock` (quick check passed, padlock opens, staircase climbs, Steppy cheers), `PracticeMock` (checklist ticks), `PortfolioMock` (three projects, a "Coming soon" CV tag, public link), `CertificateMock`, and `AskMock` (the side note). Each uses only transform and opacity; their keyframes are the `dm-*` ones in `index.css`. `AskMock` "types" the question with a cover of the bubble's own colour that slides away in steps (`dm-type`), so no width or text is animated.
- **Hero picture (`HomeMock`):** a small HTML copy of the Home screen. If you change the real Home layout a lot, update it so the landing does not lie.
- **Sign in:** `SignUp.tsx` reads `?mode=in` (the landing's "I have an account"), has a show/hide password button (`showPassword`) and puts a "next step" button inside the two most common errors.

## Landing page, conversational redesign (Part 6)
- **`GET /api/public/first-lesson`** (`main.py`): the only lesson that is open without login. It returns the title, track, module, length, `video_url`, `video_url_low` and `captions_url` of lesson 1 of the first active track, and nothing else (no quiz, no id). It never takes an id, so nobody can ask for Lesson 2 with it. A test (`test_public_first_lesson_is_open_but_nothing_else`) checks that every other lesson route still answers 401 without a login.
- **`TryLesson`** (`Welcome.tsx`): a designed poster card (blue gradient, `Lesson 1 · 5 min`, the title, a big play button, Steppy) sits on top of a plain `<video preload="none">`; the card is also the video's `poster` (a small SVG made in `posterOf`). Pressing play hides the card and plays the real video, which only downloads then. While the box is on screen, a silent 6-second loop of the small (360p) video plays behind the card, but only when `previewAllowed` says so: there is a `video_url_low`, Data saver is off (Settings, or the phone's own setting) and "reduce motion" is off. `crossOrigin` is set only when captions exist. With no `video_url` the section is not shown. After the video ends, a card asks for a free account (quick check, saved progress and Lesson 2 need one).
- **`TryQuestion`**: the real Lesson 1 question; Steppy thinks, then celebrates or encourages. Nothing is sent or saved.
- **Top bar:** `fixed`, see-through with a soft blur (`backdrop-blur-md`); after 24 px of scrolling it becomes slimmer and gets a thin line. The height is swapped at once (not animated), and an empty block keeps the page from jumping.
- Note: `course.json` is a public file that already lists every lesson's video address (since the speed job). The new endpoint does not change that; it only gives the landing page a clean way to show Lesson 1.
- **Sounds (`soundIsOn`, `playChime` in `api.ts`):** off until the learner turns on "Sounds" in Settings (Home). `playChime()` makes two soft sine notes with Web Audio (no files); `playChime(true)` makes three rising notes for a finished module. `Lesson.tsx` calls it when a quick check is passed and 0.6 s after the level-up screen appears. It does nothing with "reduce motion" or when sounds are off.


## The demos on the landing page (`Welcome.tsx`)
- `useClock(running, length)`: one `requestAnimationFrame` clock that loops every `length` seconds. Every demo is a function of the time `t`, so nothing is hidden in CSS keyframes.
- `Pointer`: the "You" cursor. It moves along a curved path between the elements marked `data-spot`, with easing and a short pause before each press.
- `Frame`: the device around a demo (phone or browser window) with the app's own bars. The `app` prop says which: `lesson` (lesson top bar + Previous/Continue), `tab` (top bar, tab bar, or sidebar when wide) or `none`.
- `Demo` / `DemoBody`: builds a demo only when it is near the screen, runs it only while visible, shows the finished picture with "reduce motion", and gives screen readers a plain sentence.
- `useFacts()`: the real course facts (lesson titles, module, number of lessons, projects) from `/course.json` via `usePublicCourse()` in `api.ts`, plus the free sample question.
- `OpportunitiesSection`: real opportunities from `/api/public/opportunities`, or clearly labelled "Example" cards when there are none.
- `/api/public/sample-question` also returns `demo_answers` (only for the one free sample lesson) so the quiz demo answers correctly. `course.json` now carries `projects`; `seed.py` writes them.

## The certificate, the verify page and phone polish (certificate job)
- **`Certificate.tsx`** draws the certificate as ONE SVG (`CertificateSheet`, A4 landscape, 1123x794): a navy side panel (logo, QR code, certificate ID) and a cream page with a very faint repeating "skillstair". The text is real SVG text, so it stays sharp when zoomed or printed. SVG does not wrap text by itself, so `textWidth`, `wrapWords`, `fitSize` and `layoutName` measure it: a long name goes on two lines, long skills wrap, long project titles get smaller. The QR code is made by our own small encoder in the same file (`qrSquares` and the helpers `gfMultiply`, `errorBytes`, `formatBits`, `penalty`); it only handles short links, which is all we need.
- **`printCertificate()`** is "Download PDF": it asks the browser to print only the certificate (print rules at the end of `index.css`, page set to A4 landscape), so the PDF is vector and the same as the screen.
- **`CertificateActions`**: Download PDF, Copy verify link, Add to LinkedIn (`linkedinAddress` builds the prefilled link).
- **`/verify/:id`** is the public page (same file, default export): it calls `GET /api/verify/{id}` and shows only name, track and date. IDs look like `SKL-XXXX-XXXX-XXXX` and come from `new_certificate_id` in `backend/main.py` (random, 60 bits).
- **`Welcome.tsx`**: `CertificatePreview` (type your name, nothing is saved) and `ScrollWords` (words go from grey to full colour while you scroll; two headlines only).
- **Fonts**: Cormorant Garamond, Pinyon Script and Herr Von Muellerhoff (the handwritten signature, `SIGNATURE` and `INK` in `Certificate.tsx`) in `public/fonts/`, loaded only when a certificate is on screen.
- **Phones**: `index.css` has a phone rule making small paragraphs 16 px, a landscape rule `.player-box` (video fits the short screen), and `scroll-padding-bottom` for the keyboard. Tap areas of 44 px: add `min-h-11`, or make the whole row a `<label>` (see `PracticeText` in `Lesson.tsx`).
- **Testing on phones**: the Playwright audit lives outside the project (`skillstair-certificate-mobile-screenshots/e2e/audit.mjs`).

## Sign in with a code, the track picker and "Notify me"
- **`api.ts` (login part)**: `sendCode(email, name?)` asks Supabase to email a 6-digit code (with a name it is a sign-up and an account is made; without, it is a sign-in and no account is made). `checkCode(email, code, sentAt)` checks it and, when right, saves the login like any other sign in. A problem comes back as a `CodeProblem` with a `kind` (wrong, expired, wait, noaccount, offline) so the screen knows what to do. Supabase says "wrong" and "expired" in the same words, so "expired" means "more than `CODE_MINUTES` since we sent it".
- **`SignUp.tsx`**: `CodeBoxes` is the six boxes (type, paste or autofill; Backspace goes back; the first box has `autocomplete="one-time-code"`). `askForCode` sends a code (first time, "Resend code", or after one expired); `confirm` checks the six digits (called by itself when the sixth is typed); `arrive` decides where to go (a learner with no track goes to Choose a track). The old password sign-in is still there behind "Use it".
- **Emails**: `docs/email-templates/` holds what to paste into Supabase (see its README for the settings).
- **`ChooseTrack.tsx`**: `OpenTrackCard` (a track you can start: real numbers from `GET /api/tracks`), `SoonCard` (coming soon, still tappable), `NotifySheet` (bottom sheet on phones: what we know about the track + "Notify me when it's ready"). The time total is only shown when every lesson has a `duration_min`.
- **Backend**: `TrackInterest` table (one row for each learner and track), `POST /api/tracks/{id}/notify` (saves once), `GET /api/me` also returns `notify_tracks`, `GET /api/admin/interest` (counts for the Admin "Track interest" tab).


## Lesson thumbnails and posters (thumbnail job)

- **`LessonThumb` in `Welcome.tsx`:** the one picture shown before any lesson video plays (lesson page, landing "Watch Lesson 1", Home "Continue", small version in the lesson list). Its parts: `ThumbArt` (white background, three blue glows and the ribbons), `ThumbLogo`, the play disc. `size="small"` hides the words; `soon` shows "Video coming soon"; `onPlay` makes the whole thing a button; `loading` shows a spinner in the disc.
- **Ribbons:** `ribbonsOf(moduleNumber, steps)` makes the ribbons; `ribbonSlices` cuts one curve into thin four-corner slices and colours each by how much it faces us (light blue = faces us, dark blue = back). `seededNumbers(moduleNumber)` is a tiny repeatable random-number maker, so the same module always gets the same ribbons. Results are remembered in `ribbonCache`, so a page with many thumbnails draws each shape once.
- **No video data before the press:** in `Lesson.tsx` and `TryLesson` the `<video>` has `preload="none"` and no `src` until `started` is true. `startVideo(second)` sets `started` and remembers where to begin (`resume`); the video's `onLoadedMetadata` (`restorePlace`) moves to that second and plays. `onPlaying` hides the thumbnail.
- **Numbers:** `numbers_of(chapters)` in `main.py` gives each lesson its module number and its number inside the module (the same counting as `tools/make_posters.py` and `PosterPage`).
- **`PosterPage` + `tools/make_posters.py`:** the hidden page `/poster/<code>` draws the thumbnail at 1280 px; the tool photographs it with headless Chrome and makes the WebP with ffmpeg. `seed.py` calls it through `make_posters_note()` (never fails the seed).

## Sign up, sign in and Google (sign-up job)

- **`api.ts`:** `signUp` (`/signup`; an empty `identities` list means "this email already has an account"), `resendCode` (`/resend`, type signup), `checkCode` (`/verify`, type signup), `signIn` (password; kinds `wrong`, `unconfirmed`, `wait`, `offline`), `resetPassword`, `setNewPassword`, `googleSignIn` (sends the page to Supabase `/authorize?provider=google`). Every Supabase problem goes through `problemFrom`, so the words are the same on every screen (`AuthProblem.kind` tells the screen what to do next).
- **The way back from Google (and from the reset email):** Supabase brings the login in the address after the `#`. `sessionFromLink` (old) saves it; `googleReturn` / `returnProblem` say whether we sent the learner to Google (a note in `sessionStorage`) and whether the address carries an error; `finishReturn` cleans it.
- **`SignUp.tsx`:** one screen with `mode` (`up`, `in`, `reset`, `new`) and three special views (`signingIn`, `card` = `google` or `exists`, and the code step `asked`). `once()` makes every button ignore a second tap. `arrive(fresh)` decides where to go: a new account (just confirmed) goes to Choose a track; an existing one goes back to the page they wanted or Home with "Welcome back". `finishing` stops the "already signed in, go Home" rule from fighting `arrive`.
- **Signed out for safety:** `keepSession(null)` after a refused renewal, or a 401 from our backend (`call`), writes a note; `SignUp` shows it and the app's own redirect brings the learner back to the same page.
- **Backend `current_user`:** a new profile takes the name and https photo from the login (`identity_of`); an existing one only fills an empty name, and an empty photo right after a Google sign-in (`just_signed_in_with_google`).



## The admin area (admin job)

- **Who may enter:** `admin_user` in `backend/main.py` (the login check plus `is_admin`). EVERY admin route has `Depends(admin_user)`; the page redirect in `Admin.tsx` is only for looks. `test_every_admin_route_is_blocked_for_learners_and_visitors` loops over all routes starting with `/api/admin`, so a new route that forgets the check fails the test.
- **Logging:** `log_admin(db, admin, action, target)` adds a row to `admin_activity`; call it BEFORE `db.commit()` so the change and its log line are saved together. Never put a learner's messages or a password in `target`.
- **Admin routes (all in `main.py`, at the end):** `/api/admin/dashboard`, `/learners` (search, 30 a page), `/learners/{id}`, `/learners/{id}/disabled`, `/learners/{id}/admin`, `/content`, `/interest`, `/interest/{track_id}`, `/announcements` (GET, POST, PUT, DELETE), `/certificates/{code}`, `/steppy`, `/activity`; the old `/opportunities` (now with DELETE and tags), `/reviews`. Learners use `GET /api/announcements` and `POST /api/announcements/{id}/dismiss`.
- **Pausing:** `Profile.disabled`. `current_user` answers 403 for a paused account, so every private route stops at once. `set_login_ban` also asks Supabase to block the login (best effort). `working_admins` keeps at least one admin.
- **Emails:** only Supabase's `auth.users` has them. `emails_of` / `ids_with_email_like` read it and fall back to "no emails" on any error, so tests (SQLite) and a locked-down database still work.
- **Ask Steppy numbers:** `ai.check_limit` writes an `AiLimitHit` row (who and when) before it answers 429. Messages are never sent to the admin page.
- **`Admin.tsx`:** one file. `Admin` is the frame (sidebar, phone bottom bar, `Sheet`); each page is a function in the same file (`Dashboard`, `Opportunities`, `Learners`/`LearnerDetail`, `ContentStatus`, `Interest`, `Announcements`, `Certificates`, `AskSteppy`, `Activity`, `Reviews`). Small helpers: `Page`, `Confirm` (use it before every delete or serious change), `Empty`, `Badge`, `Mark`, `Stat`, `Bars`. The page is chosen by `?tab=` in the address. Tables use the classes `th`, `td`, `tr` at the top: a table on a laptop, one card per row on a phone.
- **Home banner:** the `Announcements` function in `Home.tsx`.
- **New tables:** see `backend/migrations/005_admin.sql` (the backend creates them by itself when it starts).


## Navy & Sunset: the second rebrand (colours, gradients, sign-up look)

- **Where the colours live:** still only in `index.css` (the `@theme` block for light, `:root.dark` for dark). Screens use names, never hex. The names kept from the blue version, with their NEW meaning: `brand` = Burnt Orange `#C2410C` (main buttons, selected chips, user chat bubbles: the only thing white text may sit on besides navy), `link` = Burnt Orange text, `accent` = Sunset Orange `#F97316` (progress bars, highlights, Steppy, the logo's top step: NEVER behind white text), `night` = Deep Navy `#0B1533`, `midnight` = Midnight Blue `#1B2B5C`, `page` = Cream, `wash` and `pale` = Mist, `sky` = Peach, `accent-tint`/`accent-text` = Peach and Rust. New: `hint` (Soft grey `#64748B`, only on cream or white, used for placeholders), `focus` (the focus ring `#EA580C`), `gold` (the certificate seal).
- **Which orange?** If the thing has TEXT on it (button, chip, bubble, step number): `bg-brand`. If it is only a bar, ring or dot: `bg-accent`. If it is a link or a small label: `text-link`. A soft highlight box: `bg-sky` with `text-accent-text`.
- **Renamed classes:** `btn-blue` is now `btn-main` and the colour `onblue` is now `onnavy` (the old names were colours). `btn-light` (the button on a navy panel) is now Burnt Orange with a thin light edge.
- **The navy pictures:** `fluid-wide`, `fluid-tall` and `fluid-card` (navy gradient, an orange glow in one corner, a faint blue glow in another) are painted by a laptop-only script (outside the project) with numpy and ffmpeg; the files themselves are what is committed.
- **Thumbnails and posters:** `LessonThumb` keeps its design on a cream picture with navy ribbons and an orange tip (`BLUE_RIBBON` and `DEEP_RIBBON` are the two navy ribbon palettes; the old names stayed). After any change in `Welcome.tsx`, run `python tools/make_posters.py` again (it redraws every poster by itself because the design changed) and commit `frontend/public/posters/`.
- **Steppy:** his building blocks were blue; they are repainted navy in `Steppy.tsx` (his orange body is unchanged).
- **Sign-up page:** a rounded navy panel (`Fluid shape="tall"`) with the headline, two small floating cards (only from 1280 px wide, so nothing can touch the form) and a staircase of plain boxes with Steppy (`mood="climb"`) on step 3. On a phone: a short navy header (logo, headline, Steppy waving) and the form sheet overlapping it by 24 px (`-mt-6`).

## The service worker and a new release (the "black and white page" fix)

**What went wrong.** A returning visitor's browser had an old service worker with a kept copy of an old `index.html`. That page asked for CSS and JS files with fingerprints in their names (like `index-AbC123.css`). After a deploy those names no longer exist, and our website answers a missing file with the app's own page (status 200, but HTML), so the browser got "HTML" where it wanted a stylesheet: no styles, a black and white page. The old worker also kept such a wrong answer as if it were the file, so the problem stayed. Incognito has no old worker, so it worked.

**The fix, in `public/sw.js` (the worker) and `index.html` + `api.ts` (the page):**
1. **Pages are network-first.** `openPage` always asks the internet (`cache: 'no-cache'`, never the browser's own copy). The kept first page is used only when the request fails, which means there is no internet.
2. **A "file" must be a real file.** `isRealFile` says no to any answer that is not OK or is HTML. Such answers are never kept, and the install step and the "keep" list use the same check (`keepFile`).
3. **If the page still points at a missing file** (a style or script under `/assets/` fails to load, or a screen's code fails to load: `vite:preloadError`), the small script in `index.html` throws away the kept copies of the app (`skillstair-shell-...`, never the downloads) and reloads the page once from the internet. It never reloads twice in one minute (`sessionStorage`), so there is no loop.
4. **A new worker takes over at once** (`skipWaiting` after install, `clients.claim` on activate). It deletes every `skillstair-shell-...` box of an older release. The lessons saved for offline are in `skillstair-downloads-v1`, which the worker never touches. `register('/sw.js', { updateViaCache: 'none' })` makes sure the browser never uses an old copy of `sw.js` itself.
5. **A tab that is already open** keeps working. When the new worker takes over, `checkRelease` in `api.ts` fetches the newest page and compares its main code file with the one the tab runs; only if they differ the bar says "New version ready. Refresh", and Refresh simply reloads. A tab opened after the deploy is already new and says nothing.

**How it was tested** (scripts outside the project): release A was built, visited; release B was made with every asset renamed and A's files removed; the revisit was styled with no clearing, a deep address (`/learn`) too, the old box was deleted and the downloads box kept; a stale page with missing files reloaded exactly once (with and without a worker) and never looped; offline reload worked before and after an upgrade.


## Certificate, landing and phone polish (branch dev)

- **Landing hero (`Welcome.tsx` `HeroWords`, `index.css` "hero-word", "hero-fade", "hero-up"):** the headline is real text in the page, one `<span>` per word. With motion allowed, each word fades in while rising 12px, 60ms after the one before (`--i` is the word number), then the sentence (`--d: .5s`), the two buttons (`.62s`) and the picture (`.72s`) follow; it all ends at 1.17s. Only opacity and transform change. With "reduce motion" the rules are not applied, so everything is simply there. The space between words sits OUTSIDE the moving span (a space at the end of an inline-block is dropped).
- **Scroll text reveal (`ScrollWords` + "scroll-word" in `index.css`):** pure CSS. The headline defines a view timeline (`view-timeline: --headline`), each word fades from 22% to full opacity over its own part of the scroll (`animation-range`, `--w` = word number, `--n` = word count). It sits inside `@supports (animation-timeline: view())` and `prefers-reduced-motion: no-preference`; everywhere else the words are in full colour. No JavaScript runs while scrolling. It is used on two headlines only ("Earn your certificate", "Ready for your first step?").
- **Phone menu on the first page (`Welcome.tsx` `PhoneMenu`):** under 768px the links are hidden and a 44px button (`aria-label="Open menu"`) opens a full-height panel from the right: links, Sign in, and the main button, with the logo and an X. It closes with the X, a tap on the dark area, or Escape; Tab goes round inside; the focus goes to the X on open and back to the button on close; the page behind does not scroll (`overflow: hidden` on `<html>`, put back on close). It is drawn with `createPortal` into `<body>`, because the top bar has a blur and a `fixed` panel inside a blurred bar would only be as big as the bar. 768px and wider shows the links in the bar. The slide is "menu-panel" in `index.css` (transform only, none with "reduce motion").
- **Bottom sheets on phones:** the profile menu (`ProfileMenu`, "down" placement), the player's Quality and Parts menus (`Lesson.tsx`) become sheets at the bottom edge on phones: `fixed inset-x-0 bottom-0`, `max-h-[70dvh]` or `85dvh`, scrolls inside, safe-area padding, a dark area behind to tap. Other dialogs were already sheets.
- **Keyboard (`api.ts` `keepFieldInView`, started in `main.tsx`):** when a field gets the focus, after 350ms it is scrolled to the middle of what is still visible if the keyboard hides it. On a phone the starter-question chips of Ask Steppy hide while the box is being typed in (`group-focus-within/ask`).
- **Landscape phone lesson (`index.css` `.land-hide`, `.land-sr`, `.player-box`):** when the screen is wider than tall and shorter than 500px, the lesson label, the chips and the hint above the Continue bar are hidden, the title is read out but not drawn, and the video is sized from the height, so the whole video and the Continue bar fit.
- **Chips wrap:** Opportunities filters and Ask Steppy starter questions wrap onto more lines (no sideways swipe rows).
- **Certificate:** paper is #FBF8F1 (a very light vignette around it); the top step of the logo in the seal is Sunset Orange. The LinkedIn button uses the old `profile/add` link; LinkedIn's own help says prefill may no longer work, so the page also shows the ID and the verify link.
- **The "no sideways scroll" check** is `overflow_check.mjs` (outside the project, Playwright): 578 page loads, 9 widths x light/dark x every screen, plus phone landscape on the lesson page; it exits with an error if any page is wider than the screen. `SELFTEST=1` proves it can fail.

## The CV builder (branch dev)

- **The screen** (`screens/CV.tsx`): loads with `GET /api/cv`, keeps your changes on the screen, and `PUT /api/cv` saves the whole CV at once. Adding, editing, deleting and reordering are only changes to the lists before you save. The sections are in a fixed order. `fillIn()` adds your name, Skillstair certificate and approved projects once (the CV remembers them in `filled`, so a deleted one does not come back); you still press Save.
- **Nothing is written for you.** "Add my Skillstair skills / projects" copies what you earned (from `GET /api/portfolio`) only when you press it.
- **Templates and PDF** (same file): `content()` turns your boxes into a name, a contact line and sections of paragraphs. `Paper` draws them as the live preview and `downloadPdf()` draws the same list into an A4 PDF, so the two always hold the same words. `TEMPLATES` holds the only differences between Classic, Modern and Compact (alignment, colour, lines, sizes). The template you pick is remembered on the device (`cv-template` in localStorage).
- **The backend** (`main.py`, "My CV"): there is no user id in the address. It uses the id from your login, so you only ever get your own CV.
- **The table** `cvs` (`migrations/006_cv.sql`): you run this file by hand. It turns on row level security with no policy, so Supabase's public keys can read nothing. The backend still can, because it connects as the owner of the table. `create_tables` in `database.py` never makes this table on Supabase.

## Portfolio details (branch dev)

- **The screen** (`screens/PortfolioForm.tsx`): loads `GET /api/my-portfolio`. Each change is written to this device at once (`keepDraft` in `api.ts`) and sent with `PUT /api/my-portfolio` after 1.5 seconds. If the network drops, it tries again. Signing out removes the device copy.
- **Draft and published:** the draft is private. `POST /api/my-portfolio/publish` copies it, with today's approved projects, finished skills and certificate, into `published`. Only that copy is public.
- **Who can see it:** `shown_portfolio()` in `main.py` is the one place for `/p/name` and `/portfolio/ID`. Private or taken down means 404. A portfolio that was never published from the form shows what it showed before.
- **Link names:** `portfolio_slugs` keeps every name a learner had, so old links work and nobody else can take them.
- **Pictures:** the backend checks them, redraws them with Pillow (no location data), and stores them in the private `portfolio` bucket under the learner's id. Pages get links that last one hour. Removed or replaced pictures are deleted once neither draft nor published uses them.
- **The tables** (`migrations/007_portfolio.sql`): you run this by hand. Row level security is on with no policy.
