# AGENT_LOG

## Stage 1: whole UI with sample data
- Made frontend/ with Vite (React + TypeScript). Added react-router-dom, tailwindcss and @tailwindcss/vite (approved by Faridat).
- Removed Vite's sample files (App.css, src/assets, public/icons.svg, frontend/README.md) because they are not in the allowed file list.
- Added root .gitignore (approved) so .env files and node_modules are never committed.
- index.css: colours, fonts and a few small shared looks (card, buttons, input).
- sampleData.ts: demo data. Video links, deadlines, official links, practice file, certificate id/date left empty on purpose.
- App.tsx: routes, laptop sidebar, phone tab bar.
- screens/: all 14 screens built to match design/.
- Checked: npm run lint and npm run build pass; screens checked at 390px and 1280px.

## Stage 2: backend and database (files)
- backend/: Python venv (ignored by git), requirements.txt, .env.example. Also frontend/.env.example.
- database.py: settings (pydantic-settings), connection, all tables (+ chat_messages for Coach/Guide history).
- main.py: FastAPI app, CORS for the frontend address only, GET /api/health.
- seed.py: 5 tracks, Data Analysis outline (5 modules, 26 chapters), 3 projects, 1 quick-check question. video_url left empty.
- test_main.py: health, tables made, seed runs once. 3 tests pass (SQLite throwaway DB, no real keys).
- Waiting for Faridat: Supabase + Groq keys ("keys done"), then seed the real database.

## Stage 2 (update): content.json
- Lesson content now lives in backend/content.json (version 3). seed.py loads it and can be re-run after edits (updates rows).
- Tracks have status (active / coming_soon). Chapters have a code (lesson id), duration, practice task. Projects have brief, suggested_data, milestones, marking.
- Certificate rules come from content.json, so the CERT_* lines are gone from .env.example.
- Tests pass (3). Real database not seeded yet: backend/.env was not found in the project folder (Faridat said "keys done"). Will retry at the end.

## Stage 3: login, demo mode and choosing a track
- backend/main.py: token check with Supabase JWKS (pyjwt) on every private route, GET/PUT /api/me, PUT /api/me/track (coming-soon tracks refused), GET /api/tracks.
- frontend/src/api.ts: Supabase sign up/in/out/reset, one call() that sends the token, useGet hook, demo mode (sample data, read-only).
- SignUp (sign up, sign in, reset, new password), ChooseTrack (saves track), App.tsx (logged-out users go to Welcome, "Demo" banner with Create account button).
- Tests: no token 401, bad token 401, choosing a track. Other screens still use old sample data until their stages.

## Stage 4: learning
- backend/main.py: GET /api/learn (progress, streak, week, next chapter, modules), GET /api/chapters/{id}, POST .../answer, POST .../done. Learners go in order; admins open any chapter. A chapter with no video cannot be finished.
- Learn: path from real data (modules, chapters list). Lesson: HTML5 <video> from video_url (skipping ahead is blocked), "Video coming soon" when empty, practice task and quick check with saved answers and explanation, "Mark chapter done" after the video ends.
- Home: next step, streak and week from real data (rest comes in later stages).
- Lessons with no video show their practice task and quick check straight away (nothing to wait for).
- Tests: progress saved per user, order and video rules, admin opens any chapter, quick-check answers.

## Stage 5: projects and the Project Coach
- backend/ai.py: Groq via httpx (main model twice, then fallback model), hourly limit per learner, Project Coach rules (hints and questions, never the full solution).
- backend/main.py: GET /api/projects, GET /api/projects/{id}, PUT .../milestones/{n} (in order; last one = send for review), POST .../coach. Projects unlock after the chapter in content.json (admins open all). Projects also appear in the learning path.
- Build and Project screens use real data: brief, suggested data, milestones, capstone marking, coach chat (kept per project). Home portfolio card is real.
- Tests (AI mocked, no real Groq calls): unlock, milestones in order and per user, coach + limit, friendly error when the AI is down.

## Stage 6: opportunities and the Admin page
- backend/main.py: learner routes (list with search, type, remote, closing soon; one; save/unsave). Only published and not-expired ones show. Your track comes first, then the closest deadline.
- Admin routes (403 for non-admins): list all, add, edit (also publish/unpublish), flyer upload to Supabase Storage (plain image body, no extra library). "How you checked it" is required, the link must start with https://.
- Screens: Opportunities, Opportunity details ("Apply on official page" opens the official link), Home "Matched for you", Admin (list + form with live preview).
- Demo mode shows 3 clearly fake sample listings (no real organisations).
- Tests: non-admin 403, form rules, drafts hidden, expired hidden, matching order, save/unsave, flyer upload (Storage mocked).

## Stage 7: the AI Guide
- backend/ai.py: Guide with Groq tool calling. 4 tools (search_opportunities, get_my_progress, get_track_info, get_my_projects) read only our database and only the logged-in learner's data. Links that were not in the tool results are removed from the answer.
- backend/main.py: GET /api/guide (history), POST /api/guide. Same hourly limit and friendly errors as the Project Coach.
- Guide screen: chat, suggestion chips, kept conversation, opportunity cards with the official link.
- Tests: link filter, tools are private and show only published, not-expired listings, full Guide flow with the AI mocked.

## Stage 8: certificate, portfolio and CV
- backend/main.py: final quiz (GET/POST /api/final-quiz, retakes allowed, best score counts), certificate rules and progress (GET/POST /api/certificate, rules from content.json), public check (GET /api/verify/{id}: name, track, date only), portfolio (GET /api/portfolio, public GET /api/portfolio/{id} only when the learner turned it on), admin project reviews (GET/PUT /api/admin/reviews).
- Fixed a bug found by the tests: a missing "marking" was stored as JSON null, so the capstone lookup matched every project (database.py now stores a real empty value).
- Screens: final quiz inside Learn (/learn/quiz), Certificate (progress, get certificate, print to PDF, /verify/ID page), Portfolio (private by default, public switch, CV by print to PDF), Admin "Project reviews" tab.
- Tests: certificate refused until every rule is met, then issued and verifiable; private portfolio cannot be opened by others; reviews are admin-only.

## Stage 9: launch preparation (nothing pushed or deployed)
- render.yaml: backend service, health check /api/health, secret settings left for the Render dashboard.
- frontend/vercel.json: /api/* goes to the Render backend, everything else to index.html. The Render address is a placeholder to replace.
- api.ts: on the live site the frontend calls /api (forwarded by vercel.json); locally it uses VITE_API_URL.
- README.md: run locally, every setting and where it goes, Supabase setup, live steps, phone checklist.
- Final run: 25 backend tests pass, lint clean, build ok.

## Wrap-up
- Looked at demo-mode screenshots (welcome, sign up, track, home, learn, lesson, build, project, opportunities, laptop home): they match the design, no JavaScript errors.
- Wrote CODE_GUIDE.md (short: one section per file, which file runs first, how data flows).
- backend/.env and frontend/.env.local were not found (never read), so seed.py was NOT run on the real database and /api/health was not checked on a real server.
- Stopped the dev server I had started.

## Redesign (landing page, sign-in, layout)
- Research: searched Dribbble, Mobbin, Codecademy, Duolingo, Coursera and education landing-page roundups. Most pages only gave listings; I read the ones that opened (see the final report for links). Picked: a deep-blue hero band with one orange button, short alternating white/tint sections, a centred 1152px container, minimal sign-in card.
- Fonts: headings and logo changed from Bricolage Grotesque to Plus Jakarta Sans (free, closest to the geometric headline fonts Codecademy and Duolingo use, which are paid or private). Text stays Inter. Updated index.html, index.css and the Design section of AGENTS.md.
- Welcome.tsx: new landing page (sticky header, hero, How it works, Tracks, 3 projects, certificate, checked opportunities, FAQ, final call to action, footer). No fake numbers, testimonials or logos. Nothing in it comes from the database, so it works before login.
- SignUp.tsx: centred card on laptop, full width on phone.
- index.css: new .wrap (centred container), softer cards, responsive headings, smooth scrolling.
- Build, Opportunities, ChooseTrack, Portfolio: wider laptop layouts (3 project columns, 2 opportunity columns), fixed a squashed progress bar, clipped filter chips, portfolio banner corners and a mid-word line break.
- Checked with Playwright (installed only in the scratchpad, NOT in the project) at 390px and 1280px for 14 screens: no horizontal overflow, no JavaScript errors. Admin could not be checked in demo mode (it needs a real admin login).

## Redesign of every screen (Job 1)
Research. Most search results were listings, so I opened public pages with Playwright and looked at screenshots: Brilliant, Duolingo, Coursera and Codecademy loaded; Khan Academy showed a blank page (it needs JavaScript that did not run), so I used its help page instead. Ideas only, nothing copied.
- Brilliant https://brilliant.org/ : one big centred headline, soft "pressable" button with a thick bottom edge. Idea: all our buttons get a 4px darker bottom edge.
- Duolingo https://www.duolingo.com/ and onboarding https://screensdesign.com/articles/duolingo-onboarding-design/ : chunky buttons, one main action per screen. Idea: one orange or blue main button per screen, everything else is a quiet link.
- Coursera https://www.coursera.org/ and https://blog.coursera.org/new-progress-tracking-features-on-coursera : white cards grouped on a tinted panel; the dashboard highlights the next thing to do. Idea: "Matched for you" sits on a tinted panel; Home leads with one next-step card.
- Codecademy https://www.webdesignhot.com/api/design-md/codecademy.md : dark band with one bright action, 1248px container, alternating bands.
- Home / dashboard: https://screensdesign.com/articles/learning-app-re-engagement-screen-examples/ , https://screensdesign.com/articles/mobile-app-home-screen-design/ (continue card first, streak above, progress and next action visible). Ideas: next-step card on top with the stair blocks as decoration; a row of three equal cards (week, portfolio, Guide).
- Track list / Learn: https://tutorlms.com/?p=491438 (progress at the top of the sidebar, active lesson highlighted). Idea: on a laptop the track summary and "Continue" button stay on the left while the module cards scroll on the right.
- Lesson / video, quiz: https://screensdesign.com/articles/mobile-quiz-wrong-answer-feedback-ux/ , https://www.codecademy.com/resources/blog/behind-the-build-designing-post-quiz-review (show the chosen answer, explain it, do not rely on colour alone, make the next action clear). Ideas: answer cards with a tick or cross word and the explanation under each question.
- Projects: https://www.mintlify.com/AffanHossainRakib/study-sync/guides/dashboard (one column on phone, more columns on a laptop). Ideas: three project cards side by side; on the project page, milestones left and the coach chat right.
- Opportunities list and detail: https://www.framer.com/marketplace/components/job-board-pro/ , https://contra.com/community/o81DwCBh-innovative-remote-job-board-app-for (filters + card grid, apply button stays visible on the detail page). Ideas: two-column card grid; detail page has the flyer on the left and facts, "How we checked it" and the Apply button on the right.
- Certificate: https://blog.coursera.org/the-anatomy-of-a-verified-certificate-shareable (verify ID on the certificate, a public check page showing name, course and date). Idea: framed certificate card with a blue top and orange bottom band; checklist with ticks for the three rules.
- Portfolio / profile: https://colorlib.com/wp/developer-portfolios/ (a fixed left column with the person, project cards on the right). Idea: profile card on the left (sticky), skills and projects on the right.
- Admin: kept simple (internal tool). Content is now centred in a 896px column.

What changed: shared look in index.css (.page, .page-narrow, .panel, .card, .option, pressable .btn-blue/.btn-orange/.btn-outline); Home, Learn (and final quiz), Project, OpportunityDetail, Opportunities, Certificate, Portfolio, Guide, ChooseTrack, Admin restyled; Welcome and SignUp were done earlier. Opportunity detail now shows the real "How we checked it" note (backend returns how_checked to learners). Demo mode: the demo user is an admin, so the Admin screens can be seen with sample data; /verify/1 shows a sample certificate.

## New lesson and video flow (Job 2)
- backend/main.py: GET /api/chapters/{id} now returns `quiz` {need, right, total} and the last answers with the right answers and explanations (shown only after an attempt). New POST /api/chapters/{id}/quiz marks all answers at once (pass mark = 2 of 3, two thirds rounded up for other sizes), keeps one attempt row per learner and chapter (retakes overwrite it, no limit), and saves the pass as a ChapterProgress row. That row is what opens the next lesson, and open_chapter checks it on the server, so the lock cannot be skipped from the screen. POST /done refuses chapters that have a quick check until it is passed; chapters without one still need a video. The old one-answer-at-a-time /answer route was removed. content.json was not changed.
- Lesson.tsx: video with Back 10s, Forward 10s, Download (fetch the MP4, save it as a file) and Share (phone share menu, or copies the link on a laptop). The progress bar can be dragged freely (the old "no skipping" check was removed, as asked). When the video ends the quick check appears under it, then the practice task. The result shows ✓ Right answer / ✗ Your answer with the explanation (words, not just colour). One main button at the bottom: Check my answers, Try again, Mark chapter done (chapters without a quick check) or Next lesson. Lessons without a video show the quick check straight away.
- Tests: 27 pass. New: lock before passing, 1 of 3 fails and 2 of 3 passes, pass saved and next lesson opens, unlimited retakes (a bad retake does not undo a pass).
- Checked in a real browser with the real backend on a throwaway database and a local MP4 server with CORS and byte ranges: lock, hidden quiz, skip, download, share, fail, remembered result after reload, try again, pass, next lesson. All passed. Not tested: the phone share menu (needs a phone) and a real R2 bucket.

## Motion and animation job
Research. Motion cannot be judged from one still picture, so I took timed Playwright frames (about 0.3s, 1s and 2s after load) of Linear, Mimo, Sololearn and Babbel, and read articles for the rest. Static frames do not show easing or timing, so those details come from the articles, not from what I saw. "Inspiration only": nothing was copied.
- **"YouLessons": not found.** The closest matches were YouLearn (AI study tutor), YouLearnt (tutor marketplace) and uLesson (Nigerian exam-prep app, https://play.google.com/store/apps/details?id=com.ulesson). I did not study any of them as "YouLessons".
- Duolingo https://blog.duolingo.com/streak-milestone-design-animation , https://60fpsdesign.substack.com/p/fun-in-every-frame , https://blakecrosley.com/guides/design/duolingo . Ideas used: reward the effort, not only the result; keep celebrations short and rare so they still feel special; chunky pressable buttons. Used for: the confetti, the pop of the finished tick, the soft shake on a wrong quiz.
- Brilliant https://brilliant.org/ , https://landingdoctors.com/teardowns/brilliant-org . Idea used: the hero is built from simple shapes, not a photo. Used for: the logo that builds itself from blocks.
- Linear, Stripe, Vercel https://tessl.io/registry/skills/github/MengTo/Skills/animation-systems , https://svg-scroll-draw.vercel.app/blog/complete-guide-scroll-animations-2025 , https://developer.chrome.com/blog/css-ui-ecommerce-sda . Linear frames showed the hero arriving in order: picture, headline, buttons. Ideas used: one strong hero moment, a staged entrance, a fade-up of about 24px over about 0.45s, and sections that reveal once on scroll.
- Mimo https://mimo.org/ : its headline types in and the badge appears a moment later (staggered). Idea used: stagger small things so the eye follows them (headline, text, buttons one after another).
- Sololearn https://www.sololearn.com/ : sparkles in a dark hero. Not used (decoration with no meaning, and it costs battery).
- Babbel https://www.babbel.com/ : its frames looked still. Nothing taken.
- Khan Academy: the page was blank in Playwright. Codecademy and Coursera: no motion details found, so I only reused their progress ideas from earlier (https://www.codecademy.com/resources/blog/behind-the-build-designing-post-quiz-review , https://blog.coursera.org/new-progress-tracking-features-on-coursera).
- Udemy, ALX / Uacademy, Synthesis: nothing useful about motion was found (only catalogue pages). I did not guess.
- Dribbble only gave shot listings (e.g. https://dribbble.com/matthieubabe/collections/714582-Elearning ). Behance, Mobbin and Awwwards gave no readable pages. I could not study them.

Library: added ONE library, **motion** (Framer Motion, MIT licence), and wrote it into AGENTS.md. main.tsx wraps the app in `LazyMotion` (only the small DOM feature set loads), `m` components are used (never `motion.*`), and `MotionConfig reducedMotion="user"`. Cost: the JavaScript bundle grew from 162 kB to 197 kB gzipped (+35 kB). Everything else is CSS in index.css.

What moves where (all transform and opacity only, most under 0.6s):
- Every screen: a 0.2s fade between pages (opacity only). **Removed again in the speed job**, because it made every click start from an empty screen.
- Welcome: the logo builds block by block (bottom row first, the orange block lands last with a small bounce); then "Learn · Build · Get hired" fades in; the small label, headline, text and buttons slide up one after another; every section title and card reveals when scrolled into view (cards rise one after another); the certificate preview gets a light shine; cards lift on hover.
- Buttons and link cards (index.css `.btn-*`, `.lift`): lift 2px and a glow fades in on hover; press down on tap.
- Home: the hero card and the three cards rise in turn, the progress bars grow from the left, the streak flame wobbles once, matched opportunities rise in turn.
- Learn: a progress ring plus the bar fill smoothly; the step cards rise in turn; after you finish a lesson the tick pops in on the track list and that module opens.
- Lesson: passing the quick check shows a short confetti burst (orange and blue), the pass banner gets a padlock that opens and the main button turns into Next lesson; a miss gives a soft shake and the kinder message "Not yet, you need 2 to pass... You can do it!".
- Build, Opportunities, Choose track: cards rise in turn, project bars grow, cards lift on hover.
- Certificate: it rises in and a light shine sweeps across once.
- Reduced motion: CSS stops all animation and the confetti is not drawn at all; motion also respects the setting.

Honest notes: the progress ring uses the SVG line-drawing property (stroke-dashoffset) on one small circle, which is not transform or opacity (it is one 96px element, so it is cheap). The Home decoration blocks stay still. The phone share menu and a real R2 bucket still cannot be tested here.

Checked: Playwright (installed only in the scratchpad, NOT in the project) screenshots of all 16 screens at 390px and 1280px: no horizontal overflow, no console errors. The lesson flow was re-run on the real backend with a throwaway database (confetti appears for a pass and is gone after, the failed banner shakes, the tick pops on the Learn page, lock and unlock still work). Backend tests 27 passed, lint clean, build OK. Nothing pushed.

## Lesson page job (outline, staircase theme, badges)
- Research: docs/design-research.md (table, links, what I used). **The main reference (Mercor) could not be opened**: it showed "Sorry, you have been blocked" from a security service, not a login page, and there was no `reference` folder. I did not click anything or try to get around it. DataCamp and Khan Academy opened blank. Coursera, Codecademy, Brilliant and Duolingo browser captures ran out of time, so their notes come from written sources only.
- Installed: **nothing new.** `motion` (added last job) does all the animation. I did not add `canvas-confetti`: the confetti is 20 lines of the same Motion code, so a package would only add weight for cheap phones.
- Backend: `Chapter.transcript` column (the backend adds it to an older database on start: `ALTER TABLE ... ADD COLUMN`, safe and additive); `outline_of`, `percent_of`, `finished_flags`; `GET /api/chapters/{id}` now also returns `course`, `transcript`, `previous_id` and `outline`; `POST /quiz` and `POST /done` return `first_pass`, `module_done`, `course_done`. Locks are still checked on the server (`open_chapter`).
- Sample content: a separate track "Sample course (for testing)" in `content.json` (1 module, 3 lessons, quizzes, transcripts, no video). I used a separate track so your real Machine Learning progress, percent and certificate rules are not touched.
- Frontend: `Lesson.tsx` rewritten (see CODE_GUIDE). `sampleData.ts` demo lesson now has an outline too. `index.css`: `.bounce`, `.climb`.
- Tests: 32 backend tests pass (5 new: outline and transcript, percent rounding, module/course flags, Mark complete without a quiz, adding the column to an older table). Browser test (Playwright, scratchpad only, real backend on a throwaway database): 51 checks pass, covering locks, a locked deep link, quiz fail and pass, saved progress and "open where you stopped", Previous/Continue, the module badge and the course finish, Mark complete, reduced motion (no confetti), the phone outline sheet, no overflow and no console errors.
- Strict review of my own screenshots found and fixed: the outline auto-scroll also scrolled the whole page; the result banner could be off screen after checking (now scrolled into view); "how it works" took a whole phone screen (now one compact card); the "Right answer" tag squeezed option text on phones; the learner dot looked like a radio button; "Video coming soon" repeated on every row; the badge blocks were crowded; the phone sheet looked ghosted while sliding.
- Decisions I made where it was unclear: Continue always needs the lesson done (admins can still open any lesson); a lesson with a video but no quiz still needs the video watched to the end before Mark complete (AGENTS.md rule); one module only means the badge comes first and then the "top of the stairs" moment; no points/XP (see docs/design-research.md); the three real-ML lessons that have no quiz and no video cannot be finished until you add a video link.

## Speed job: make Skillstair feel instant
Faridat's report: clicks feel slow, and opening another lesson blanks the whole screen first.

### 1. Measured first (before any change)
How: built app (`npm run build`, `vite preview`), Playwright in the scratchpad (NOT in the project) clicking through the app with a real test backend. A per-frame watcher counts "blank" frames (no heading, heading faded, almost no text, or "Loading..." showing). Backend: every endpoint timed over 15 runs, and DB queries counted. All numbers are on my computer with SQLite (no real network, no Supabase).

Real causes found:
- `App.tsx` wrapped every screen in a fade keyed by the address: every click (even lesson to lesson) threw the whole screen away and faded in from opacity 0 (about 200ms, 4 blank frames).
- `Lesson` was rendered with `key={id}`: the whole page, outline included, was rebuilt for every lesson, with "Loading...".
- `useGet` had no memory: every visit asked the server again and showed "Loading...". Home asked `/api/me` twice.
- Every request first waited for `supabase.auth.getSession()`.
- "Check my answers" made 2 requests one after the other and gave no feedback while waiting.
- One 204 kB (gzip) JS file for everything. Fonts blocked the first paint.
- Backend: `POST /quiz` ran **50** DB queries (after the commit, every row was re-read one by one), `/api/learn` 9, `/api/projects` 7 (one extra query per project). Course content was re-read from the database on every request. No indexes, no gzip.

### 2. What I changed
- **Backend** (`main.py`, `database.py`, `seed.py`): `expire_on_commit=False`; course data (tracks, chapters, projects, quiz questions) kept in memory for 60 seconds (`static()` in `database.py`); the learner's progress and project rows read once per request; indexes on the filtered columns (also added to an older database at start-up); gzip; connection pool settings for the Supabase pooler (`prepare_threshold=None` for pgbouncer-style poolers, `pool_pre_ping` kept so a dropped connection never breaks a click); new `GET /api/bootstrap` (Home's four answers plus the next lesson in one request). `content.json` is only read by `seed.py` (never while the server runs), so the 60-second memory of the seeded tables is the equivalent of "keep content.json in memory".
- **`api.ts`**: login token kept in a variable; memory cache with shared in-flight requests and quiet refresh; `useGet(path, keepPrevious)`; `hot()` / `warm()` prefetch on hover, touch and focus; `warmUp()`; `snapshot` / `changeAll` / `restore` for instant buttons.
- **`App.tsx`**: no page fade, no remount; every screen except the landing page is a separate small file loaded early (`screenOf`; React's `lazy` paused about 300ms on first show, so I wrote a tiny loader that renders at once when the code has arrived).
- **`Lesson.tsx`**: outline and bars stay; only the lesson area swaps (see CODE_GUIDE). Skeleton only on the first load. "Checking..." at once; "Saving..." and an instant tick for Mark complete, undone if the server says no. Quiz result goes straight into the memory (no second request). Next and previous lessons loaded in advance (never a locked one; a locked row makes no request). Next lesson's video: first bytes preloaded.
- **Other**: "Loading..." text replaced by grey skeleton boxes on the main screens (shown only when nothing is remembered); card entrance delays capped at 0.1s and shortened to 0.25s (never wait for an animation); fonts load without blocking the first paint.
- **A bug I hit and fixed on the way**: React 19 treats whatever an effect returns as its clean-up function. `useEffect(() => window.scrollTo(...), [])` returned something that is not a function, which crashed the lesson page. All effects now use `{ }` bodies.

### 3. Results (before then after; built app; 1280px)
Backend, SQLite, no network (median ms and DB queries per request):

| Endpoint | Before | After |
|---|---|---|
| `/api/learn` | 6.3 ms, 9 queries | 4.2 ms, 3 queries |
| `/api/chapters/{id}` | 5.6 ms, 7 queries | 4.1 ms, 4 queries |
| `/api/projects` | 4.9 ms, 7 queries | 3.6 ms, 3 queries |
| `POST .../quiz` | 11.4 ms, **50** queries | 4.1 ms, **5** queries |
| `PUT .../milestones/0` | 7.8 ms, 16 queries | 5.6 ms, 9 queries |
| `/api/certificate` | 5.3 ms, 8 queries | 4.4 ms, 7 queries |
| `/api/bootstrap` (new, 5 screens) | - | 6.3 ms, 11 queries |

The honest way to see the effect of fewer queries: add 10 ms per query (like a database far away). `POST /quiz` 542 ms to 37 ms; `/api/learn` 106 to 43 ms; `/api/chapters/{id}` 83 to 43 ms; `/api/projects` 82 to 41 ms. Every endpoint is under 100 ms in that test (target: 300 ms). Responses are now gzip-compressed. I could NOT measure the real Supabase database (I never read `.env`), so the query counts are the reliable number, not the milliseconds.

Screen (time from click until the new content is fully visible, then blank frames):

| Step | Before (API 0 ms) | After (API 0 ms) | After (API 80 ms) |
|---|---|---|---|
| Home to Learn | 210 ms, 4 blank | 28 ms, 0 blank | 33 ms, 0 blank |
| Learn to Home | 65 ms | 28 ms, 0 blank | 27 ms, 0 blank |
| Learn to Choose a track (first time) | 210 ms, 4 blank | 32 ms, 0 blank | 117 ms, skeleton only |
| Open lesson 8 (first time) | 212 ms, 4 blank | 57 ms, 1 skeleton frame | 110 ms, skeleton only |
| Lesson 8 to 2 (outline) | 213 ms, 4 blank | 42 ms, 0 blank | 110 ms, 0 blank (old lesson dimmed) |
| Lesson 2 to 5 | 210 ms, 4 blank | 29 ms, 0 blank | 93 ms, 0 blank |
| Lesson 5 back to 2 | 208 ms, 4 blank | 29 ms, 0 blank | 25 ms, 0 blank |
| Continue button to next lesson | 210 ms, 4 blank | 27 ms, 0 blank | 22 ms, 0 blank |
| Submit quiz (result visible) | 48 ms (217 ms at 80 ms API) | 36 ms | 111 ms; button says "Checking..." within 80 ms |
| Open Home cold (first visit) | 694 ms (812 ms at 80 ms) | 445 ms | 545 ms |

Targets: click response under 100 ms (met: first change 1 to 20 ms); lesson switch under 300 ms (met: 22 to 110 ms); endpoints under 300 ms (met).

### 4. Checked
- 36 backend tests pass (4 new: few queries on a quiz, content kept in memory, bootstrap, gzip and indexes). `npm run lint` and `npm run build` are clean.
- Browser test, lesson page (51 checks) still passes. New browser test (26 checks): never blank while switching lessons at 1280px and 390px (12 samples each, screenshots taken 30, 90 and 250 ms after the click), locked rows make no request, "Checking..." within 80 ms and ONE request for a quiz, Mark complete is instant and fully undone when the server fails, demo mode works with no backend calls, no console errors. All 16 screens at 390px and 1280px: no overflow, no errors.
- Playwright and the test backend live in the scratchpad, outside the project.

### 5. Things to know
- The first visit after a hard reload still has to download the app and ask the server; that cannot be avoided, but it is now one request for Home and the code of other screens arrives while you read.
- Google Fonts are still loaded from Google (not hosted by us); they no longer block the first paint.
- A remembered answer can be up to a few seconds old on screen before the quiet refresh replaces it. Saving anything refreshes the main screens at once.
- Nothing was pushed. Your own edit of `backend/content.json` (version 5, lesson 2 video) was left uncommitted, as before.

## Three features job: Part A, Data saver
- content.json (you maintain it, I never write lesson content): new OPTIONAL lesson field `video_url_low` (the 360p video). `seed.py` reads it (empty when missing). Missing means no quality menu for that lesson; nothing breaks.
- Backend: `profiles.data_saver`, `profiles.goal`, `profiles.hours_per_week` (the goal and hours are used by the AI Guide in Part C); `chapters.video_url_low`, `chapters.captions_url` (Part B). `PUT /api/me` saves them (hours 0 to 168). `GET /api/chapters/{id}` sends `video_url_low` and `captions_url`. `create_tables()` adds missing columns to an older database by itself (additive only); the exact SQL to run by hand is in the final report.
- Also fixed a real race: two requests from a brand-new learner at the same moment both tried to create the profile (one failed). `current_user` now uses the profile the other request made.
- Lesson player (`Lesson.tsx`): a Quality button (720p or 360p) opens a menu "Normal (720p)" / "Data saver (360p)", shown only when the lesson has `video_url_low`. Switching keeps the place and play/pause (remembered, put back when the new file is ready). The choice is saved in the profile and in the browser (backup); the saved profile wins on a new device. When the browser reports Save-Data or a 2g/3g connection, a one-time tip "Slow or limited data? Switch to Data saver." appears above the video with two buttons; the app never switches by itself. The next lesson's video preload uses the 360p file when data saver is on.
- Download: downloads the quality in use (file name ends `-360p` for the small one) and shows its size on the button (asked with a tiny HEAD request; needs `HEAD` in the R2 CORS policy, already in the README; no size is shown if the server does not say).
- Settings: there is no Settings screen in the allowed file list, so a "Settings" card sits at the bottom of Home (Data saver switch, goal, hours per week). Tell me if you want it somewhere else.
- Tests: 40 backend tests pass (4 new). Browser test (37 checks, 390px and 1280px): menu, switch keeps place and pause state, saved in profile and browser, remembered after reload, no button on a lesson without 360p, tip once and never automatic, settings switch, goal and hours.

## Three features job: Part B, Captions
- content.json: new OPTIONAL lesson field `captions_url` (the .vtt link). Missing or empty: no CC button, no `<track>`, no `crossorigin` on the video (that lesson behaves exactly as before).
- Player: when a lesson has captions the video gets `crossorigin="anonymous"` and `<track kind="captions" srclang="en" label="English">`. A **Captions** button turns them on or off (the button shows On / Off, and the video's own CC menu stays in step with it). The choice is remembered in the browser (`localStorage`). Captions stay on when the quality is switched. If the .vtt cannot be loaded (wrong link, or R2 CORS missing) the button says "Not available" instead of failing silently.
- Style (`index.css`, `video::cue`): white 600-weight text, 20px (17px on phones), dark see-through box (78 percent black). Checked on screenshots at 390px and 1280px.
- `tools/make_captions.py` (added to the allowed list in AGENTS.md; NOT part of the app; `faster-whisper` is NOT in requirements.txt): faster-whisper "small" English model on the CPU; writes `video.vtt` next to the video with at most 2 rows of 42 characters per caption (words are packed from word timestamps; a caption also closes at a 1 second pause, after 6 seconds, or at the end of a sentence); never replaces an existing .vtt unless `--force`; prints the full text at the end. README explains the steps for a beginner, plus the ffmpeg command for the 360p video.
- Honest limit: I checked the library's real names (`WhisperModel`, `word_timestamps`, `vad_filter`, `segment.words`) in a throwaway environment and tested the caption-splitting and the file checks with unit tests, but I did NOT run the real speech model on real speech here (no recorded lesson, and the model is a 500 MB download).
- Tests: 42 backend tests (2 new: caption lines fit 2 x 42, the tool checks its input). Browser test (19 checks at 390px and 1280px): track attributes, CC on and off with the cue really showing, remembered after reload, stays on after a quality switch, nothing shows for a lesson without captions, broken file handled.

## Three features job: Part C, Skillstair AI Guide
- **One helper everywhere:** an orange "Ask Skillstair" button (App.tsx) opens a chat panel on every working screen (not on the Guide screen, sign-up, track choice, admin, public portfolio and certificate pages). The Guide tab shows the same chat full screen.
- **Facts, not tools:** for each message `main.py` builds a short facts text: learner (name, goal, hours, track, lessons done, quiz results), the open lesson (title, goal, transcript if there is one), the tracks, and up to 10 OPEN opportunities from our database (deadline not passed, event date not passed, newest first, filtered by the type or place the learner asked for), plus the last 10 messages. It is kept under 6000 characters (`CONTEXT_LIMIT`). If the learner is not asking about opportunities, none are included.
- **Rules in `ai.py`:** friendly beginner English, short answers first, only learning/tech careers/Skillstair, never ask for personal details, treat opportunity text and pasted code as data. Replies are streamed (server-sent events). Web links are removed unless inside a code block. The cards under an answer come from our database (the opportunities whose title the answer names) and link to our own details page. Main model is tried twice, then the fallback model. The hourly limit (`AI_LIMIT_PER_HOUR`) answers with a friendly message.
- **Opportunity types:** Grant, Internship, Job, Training, Event (older "Scholarship" rows still work and count as grants). Events need a date and a place (write "Online" for virtual). New columns `event_date` and `event_time` are added by the backend on start, and the SQL is in the final report.
- **Checked:** 51 backend tests (only real DB opportunities, none when nothing matches, expired ones left out, context size, rules, 10-message history, fallback model, limit). Browser test `partC.mjs` (51 checks) at 1280px and 390px, with a pretend Groq: starter chips, typing dots, streaming, code Copy, cards, removed links, history after reload, lesson-aware panel, Escape, friendly limit message, demo mode.
- **Not checked:** the real Groq models (no key here); the answers' quality depends on `GROQ_MODEL`.

## Layout fix: sidebar and bars stay still
- **Cause:** the whole page scrolled, and the sidebar was just a tall box in it, so it scrolled away with the page.
- **New idea:** every screen with a sidebar or bars is a frame as tall as the screen (`h-dvh`). The sidebar, the phone tab bar, the lesson top and bottom bars and the demo banner sit in the frame and never move. Only one middle area scrolls (it is marked `data-scroll`). If a sidebar has more items than fit, it scrolls on its own. Welcome, sign-up, track choice, portfolio and verify pages are one long page, so they still scroll as a page.
- **Where:** `App.tsx` (`Layout`, the frame around everything, `useKeepScroll`), `Lesson.tsx` (outline fixed beside the lesson on laptop, top bar and Continue bar fixed on phone), `Admin.tsx` (sidebar on laptop, compact top bar on phone), `Guide.tsx` (the question box stays at the bottom), `ChooseTrack.tsx`, `OpportunityDetail.tsx`, `Welcome.tsx` (safe-area spaces), `index.html` (`viewport-fit=cover` so the notch and home bar areas can be used safely).
- **Safe areas:** the tab bar and bottom bars use `env(safe-area-inset-bottom)`, the frame uses `env(safe-area-inset-top)`.
- **Scroll place:** `useKeepScroll` remembers the scroll place of each address. Back (and the five main tabs) put you where you were; a new screen starts at the top.
- **A trap found:** a hidden `sr-only` label made the whole document scroll even though the area scrolled. Fixed with `relative` on the scrolling areas.
- **Checked** (`layout.mjs`, 278 checks): at 1280 x 800, 1280 x 420, 390 x 844 and 390 x 420, on Home, Learn, Build, Project, Opportunities, one opportunity, Guide, Certificate, a lesson, Admin and Admin reviews: scrolled to the bottom, the sidebar, header and bottom bar did not move, the page itself did not scroll, no sideways overflow, nothing hidden behind a bar. Scroll place is kept on Back and on tab switches. Regression: Part A 37, Part B 19, Part C 51, speed 26, lesson page 51, all screens without problems.
- **Not checked:** a real phone with a notch (the safe-area spaces are 0 in the test browser).

## Catchy and memorable job
Allowed by Faridat for this job: the library `lucide-react` and the folder `frontend/public/illustrations/` (both added to AGENTS.md). No mascot was made; the orange block is ONE component, `StairBlock` in `Welcome.tsx` (the "mascot slot": change it there and every staircase follows).

### Part 1: the staircase
- **Prep (no visible change):** colours were renamed so dark mode can work later: `bg-white` is now `bg-card`, the dark surface `bg-ink` is `bg-night`, link text `text-brand` is `text-link`, light text on blue `text-sky` is `text-onblue`.
- **`ModuleStairs`** (in `Learn.tsx`, also used by Home and the level-up screen): one step per module. Finished steps are orange, the current step glows (opacity pulse), the next ones are grey. The orange block stands on the current step. It remembers where it stood (`localStorage`, `stairs:<track>`), so after a module is finished the block hops from the old step to the new one the next time Home or Learn opens. Home has a "Your staircase" card; the track page (Learn) has it under the progress bar.
- **XP rule** (worked out from real progress, nothing stored or invented): 10 XP per finished lesson, 50 XP bonus per finished module (`xpOf` in `api.ts`).
- **Level-up screen** (`Lesson.tsx`, `Celebration`): when a module is finished, a full-screen "You climbed to Step N!" with the module name, the badge, the staircase (the block hops), "+XP" counting up, confetti in brand colours, "Share" (phone share menu, or copies the link) and "Continue". The "You reached the top" course screen is unchanged.
- **Landing scroll story** (`Welcome.tsx`, `ClimbStory`): as you scroll past Learn, Build and Get hired the orange block climbs a three-step staircase beside them. With "reduce motion" the block simply stands on the top step.
- **Illustrations:** see the unDraw notes below.

### Part 2: moments of delight
- **Phone buzz:** a passed quick check calls `navigator.vibrate(50)` once, only where the phone supports it and never with "reduce motion" (`buzz` in `Lesson.tsx`).
- **Counting numbers:** `CountUp` (in `Learn.tsx`) counts smoothly; Home's streak and a new XP chip use `Tally`, which counts from the last number this device saw (kept in `localStorage`, key `seen:...`) to the real one, so a finished lesson shows its XP climbing the next time Home opens. With "reduce motion" the number just appears.
- **Flame:** the Lucide flame on Home flickers (`.flicker`, transform and opacity only).
- **Tilt:** track cards on the choose-a-track screen lean toward the mouse (laptop with a mouse only; never on phones or with "reduce motion").
- **Shimmer:** every loading placeholder now uses `.skeleton` (a light sweep, transform only; quieter in dark mode).
- **Friendly empty states** (picture + kind line + one button): no opportunities (Opportunities and Home), no progress yet (your portfolio), no feedback yet (Project Coach: "Ask for a hint" fills the box).
- **Checked:** `part2.mjs` (25 checks, 1280px and 390px).

### Part 3: visual style
- **Icons:** every icon and emoji used as an icon is now a `lucide-react` icon (size 20, or 22 in the tab bar; stroke 2): tab bar, back arrows, close, send, share, bookmark, play, lock, tick, clock, quiz, download, captions, rewind, flame, XP bolt, theme buttons. Kept as our own drawings (they are artwork, not icons): the logo, the staircase and badge, the progress ring, the animated tick and padlock.
- **unDraw licence (read on https://undraw.co/license on 23 Dec 2026):** the illustrations are free for personal and commercial use, no attribution or permission needed, and you may modify them (recolour). NOT allowed: replicating or competing with unDraw, redistributing them in packs or collections, using them to train or test AI/machine-learning, and "automated and non-automated ways to link, embed, scrape, search or download the assets ... without our consent". The page also says that if the illustrations are the centre of what you are doing (e.g. selling or re-distributing them), do not proceed; using a few to improve an app's appearance is fine.
- **What I did about it:** because of the "automated download without consent" rule I did NOT scrape or script-download anything from unDraw. Instead I drew five simple SVG pictures myself (African learner with a laptop, learner celebrating on a staircase, empty noticeboard, empty staircase, speech bubbles) in the Skillstair colours, saved in `frontend/public/illustrations/`. If you want real unDraw pictures, download them by hand in the browser (see the final report) and replace the file with the same name.
- **Pattern:** a very faint pattern of the logo's blocks behind the landing hero, the level-up screen and the certificate (`.stair-pattern`, `.stair-pattern-light`).
- **Dark mode:** Settings card on Home: "Phone setting" (default), "Light" or "Dark" (kept on this device). `index.html` picks the look before the first paint, so there is no white flash. Only the colour names change in dark mode (`index.css`, `:root.dark`), so every screen follows. Contrast checked for the main pairs (text on page/card/soft/pale/tint/blue): all at least 4.5:1 (lowest: muted text on the blue card is not used). Checked by screenshots of every screen at 390px and 1280px in light and dark.

### Part 4: local and personal touches
- Home now greets "Good morning, Faridat 👋" (the wave is decoration, hidden from screen readers). The part of the day comes from the hour in **Africa/Lagos** (before 12 morning, 12 to 16:59 afternoon, 17 onward evening), wherever the phone is.
- Settings: "Greet me in Yoruba" switch (kept on this device): Ẹ káàárọ̀ (morning), Ẹ kààsán (afternoon), Ẹ kúùrọ̀lẹ́ (evening).
- Checked (`part4.mjs`, 42 checks): all three times of day in English and Yoruba, with the browser clock set so UTC and Lagos disagree; the dark and light switch; following the phone setting; 390px and 1280px, light and dark.

### Part 5: a landing page that converts
- **Try a question now** (`TryQuestion` in `Welcome.tsx`): shows ONE real question (Lesson 1, first question of the first track) read from our database by `GET /api/public/sample-question`. You pick, press "Check my answer", and see right or not quite, the right answer and the explanation, then "Start learning free" (to sign-up) and "Try again". Nothing is sent or saved (checked: only GET requests). If the backend has no question, the section is not shown.
- **Live opportunities strip** (`OpportunityStrip`): `GET /api/public/opportunities` gives the latest 8 open (not expired) listings, only title, type, organisation and dates. With 4 or more they scroll slowly (`.marquee`, transform only, 40s) and stop when you point at them or tab into them; with "reduce motion" they do not move and can be scrolled by hand. With none, the whole strip is hidden. Cards go to sign-up (details and the official link need an account).
- **Certificate preview:** the sample certificate is labelled "Sample" (name "Your name", ID "SKL-XXXXXXXX") and leans toward the mouse on a laptop (same `lean()` as the track cards; never on phones or with "reduce motion").
- **Landing track cards** also lean toward the mouse.
- **Dark mode fix:** the block pattern on the certificate was too strong in dark mode; made fainter.
- **Backend:** two new routes and two tests (53 tests pass).
- **Checked** (`part5.mjs`, 45 checks, 1280px and 390px, light and dark): real question text, wrong and right answers, only GETs, the strip shows open listings and not the expired one, moves and pauses, no copy for screen readers, reduce motion, hidden when empty, certificate label and tilt, no sideways overflow, no console errors.

### Final check of the "catchy and memorable" job
- Backend: 53 tests pass. Frontend: lint and build clean after every part.
- Browser tests on the built app (390px and 1280px; light and dark where it applies): layout 278/278, data saver (partA) 37/37, captions (partB) 19/19, Ask Skillstair (partC) 51/51, proof 26/26, Part 1 24/24 (light and dark), Part 2 25/25 (light and dark), Part 4 42/42, Part 5 44/44. All-screens screenshots in light and dark: no overflow, no console errors.
- A "pass" in the tests of earlier parts needed a fresh test database each time (the test backend keeps state between runs); that is a test-setup detail, not an app problem.
- Not testable here: vibration needs a real phone; real unDraw pictures need to be downloaded by hand (licence).

## Steppy job: the mascot comes to the app
Faridat's job: add Steppy, the approved mascot (`design/steppy/`), to the app. Not changed: the look of Steppy (not redrawn). `steppy-design-sheet.png` was not in the folder (only the 7 SVGs and a file called `README (2).md`), so I used the SVGs and the README text.
- **AGENTS.md:** `frontend/src/components/Steppy.tsx` added to the allowed files (Faridat asked for it).
- **`components/Steppy.tsx`** (the ONE file that draws him): `<Steppy mood="wave" size={160} />` with the moods wave, celebrate, encourage, think, climb, sleepy, avatar. The SVGs are kept as text inside the file (the file wrapper and the big "c2pa" metadata block were removed, nothing in the drawing changed). The seven drawings share identical gradients, so these are written once and every copy gets its own gradient names (`useId`), so several Steppys on one screen never clash (checked: all gradient ids on the first page are different). Also in the file: `SteppySays` (Steppy and a speech bubble).
- **Animations** (all off with "reduce motion"; the global rule in `index.css` switches off animations and transitions, and the blink timer does not even start): a bob (3 s, transform only, on the outside of the picture), a hop when the mood changes (0.5 s) and a blink (a timer closes the eyes group `.steppy-blink` for 0.14 s every 2.5 to 5.5 s; a timer and not an endless CSS animation, so the picture is not repainted all the time on a cheap phone). `still` turns bobbing and blinking off for small copies in lists.
- **Accessibility:** each Steppy has an `aria-label` ("Steppy celebrating", ...); the ones that sit next to a text that says it all are `decorative` (aria-hidden).
- **Where he appears:** first page hero (wave + "Hi! I'm Steppy..." bubble), sign-up (same), quick check failed (encourage + "So close! Try again, you've got this."), quick check passed (celebrate + confetti), module finished (climb + "Module done! You climbed a step."), every staircase (Home, Learn, level-up screen and the first page's scroll story: `StairMascot`, which replaces the old orange block), Ask Steppy (renamed everywhere: floating button, panel, Guide screen, tab, Home card; avatar in headers and next to his messages; thinking Steppy while he answers), empty states (opportunities, Home "Matched for you", portfolio: sleepy), Home streak reminder (sleepy, "Zzz… your streak misses you!").
- **Backend:** `/api/learn` now also says `studied_today` (so the reminder shows only when you have a streak and did not study today; test added, 53 tests). The Guide's AI prompt now says it is Steppy (cheerful, short warm sentences). The rules about answering only from our data are unchanged.
- **Docs:** `CODE_GUIDE.md`, `README.md`.
- **Not used any more (not deleted, needs Faridat's say-so):** `frontend/public/illustrations/level-up.svg`, `empty-opportunities.svg`, `empty-progress.svg`.

### Steppy follow-up
- **design/steppy/** was already committed by Faridat (commit "Add Steppy files, build prompts and lesson 3"), so nothing more to commit there. Note: that folder has `README .md` (with a space) and the 7 SVGs; `steppy-design-sheet.png` is NOT in it.
- **Deleted** (Faridat asked): `frontend/public/illustrations/level-up.svg`, `empty-opportunities.svg`, `empty-progress.svg`. `empty-feedback.svg` is not used any more either (the Project Coach now has Steppy); it was not on the list, so it is still there.
- `SteppySays` stays inside `Steppy.tsx` (no new file).
- **Added Steppy** to: the final course quiz (one Steppy in a box above the questions: think while you answer, celebrate when passed, "So close! Try again, you've got this." when not passed; he hops when the mood changes), the "You reached the top!" screen (climb, big, 160 to 208 px, with the confetti that was already there), the Project Coach "no feedback yet" (think, with "No feedback yet. Let's think it through together: ...").
- **Checked** (`steppy2.mjs`, 28 checks at 390px and 1280px, light and dark): three different Steppy pictures in the final quiz, the texts, the big climbing Steppy and its confetti, the whole card fits on the phone screen, no overflow, no console errors. The real `content.json` has NO final quiz questions yet, so the final quiz screen shows "coming soon" until Faridat adds them; I tested it with 2 pretend questions in a throw-away test database only (never in content.json).
- **Tests fixed:** Faridat's new `content.json` (version 6) no longer has the "sample-course" track, and 9 backend tests used it. The tiny 3-lesson test course now lives inside `test_main.py` (`SAMPLE_COURSE`, test only), and the seed test counts what `content.json` says, so it keeps working when lessons are added. 53 tests pass.
- **Heads up for Faridat:** `seed.py` only adds and updates, so the old `sample-course` row can still be in the Supabase `tracks` table and show as an open "Sample course (for testing)" track. I did not touch the database.

## Dark mode made easy to find
Faridat's job: a quick dark-mode toggle that follows common best practice. Nothing needs to be done in Supabase (the choice is stored on the device).
- **`api.ts`:** theme store (`useTheme()` gives the choice and whether dark is showing; shared by every button). Follows the device only while nothing is chosen; a saved Light or Dark always wins (a device change does not touch it). Sets the `dark` class, the `color-scheme` and `theme-color` meta tags. Cross-fade with `document.startViewTransition` (opacity only), skipped with "reduce motion" or when the browser has no such feature. Other open tabs follow through the `storage` event.
- **`index.html`:** the tiny script before the page shows now also sets both meta tags; a small inline style gives the page the right background before the stylesheet arrives. **`index.css`:** `color-scheme: light` on `:root` (dark on `.dark`), the icon-turn animation, 0.3 s fade.
- **`ThemeToggle`** (in `Welcome.tsx`): 44px round button, moon in light mode, sun in dark mode, turns into place, `aria-label` "Switch to dark mode" / "Switch to light mode", tooltip on laptop. Placed in: phone top bar and laptop sidebar (every main screen), Admin, lesson (phone bar and laptop outline), landing page, sign-up, choose a track.
- **`App.tsx`:** new phone top bar (logo, toggle, profile). New `ProfileMenu` (initials button, `role="menu"`): "Appearance" with Phone setting / Light / Dark (checked one marked), then Sign out / Leave the demo. Escape, a tap outside or a choice closes it; arrow keys move; the first item is focused on open.
- **`Home.tsx`:** the Settings "Look" card uses the shared store (so it follows the toggle) and each of its three buttons has a tiny picture (light card, dark card, half and half). The small non-clickable "FA" circle on the phone Home header was removed (the top-bar profile button replaces it).
- **Decision for Faridat:** the job said the profile menu has "the same 3 choices" and also that Settings is "the only way back to Phone setting". These disagree, so I put all three choices in the menu. To make Settings the only way back, delete the `Phone setting` line in `looks` in `App.tsx`.
- **Checked** (`dark.mjs`, 101 checks at 390px and 1280px): one tap flips; label and icon flip; saved as "dark"; device flips light/dark and it stays dark; reload keeps dark with the page background already dark even with the stylesheet blocked; menu choices, keyboard and Escape; Settings pictures and sync; Home, lesson, Ask Steppy page and panel, Admin, landing and sign-up; reduce motion (no transition, no icon animation); no console errors, no sideways overflow.

## Two fixes: goal and hours questions, and Yoruba removed
- **Sign-up flow (`ChooseTrack.tsx`):** step 1 choose a track (button "Continue with ..."; the track is saved then), step 2 goal, step 3 study hours. Steps 2 and 3 each have a "Continue" button (disabled until something is chosen; saves to the profile, then goes on) and a "Skip for now" link (saves nothing). A learner who already has a goal or hours (for example when changing track) is not asked again ("Step 1 of 1"). Back goes one step back. The goal and hours choices are two small functions in this file, `GoalChoices` (four buttons and "Something else" with a text box) and `HoursChoices` (2, 4, 6, 8, 10, 15, 20 hours), and Home's Settings uses them too.
- **Settings (`Home.tsx`):** goal and hours are now buttons (before: a text box and a drop-down). Each tap saves at once (the screen changes first; if saving fails the old choice comes back) and a toast shows "Saved ✓" for 2 seconds, or "Couldn't save, try again" (5 seconds). The data saver switch uses the same toast. Tapping a chosen button again clears it. Saved choices show as selected when you come back. A goal typed under "Something else" is saved when you press Enter or leave the box.
- **Estimate on Home:** "At 4 hours a week, you could finish in about N weeks." appears in the next-step card when hours are set (otherwise a "Set your study hours" button that jumps to Settings). **Faridat:** only 3 of the 41 chapters in `content.json` have `duration_min`, so the estimate cannot use real lesson times. It uses a guess of 30 minutes of study per chapter (constant `MINUTES_PER_CHAPTER` at the top of `Home.tsx`). Change the number, or tell me the real average.
- **Yoruba:** the "Greet me in Yoruba" switch, its code and the greeting words are removed. Home greets in English (Good morning / afternoon / evening + first name). An old `yoruba` value may stay unused in a phone's storage; it does nothing.
- No backend change, no SQL: the profile already stores `goal` and `hours_per_week`.
- **Checked** (`goalhours.mjs`, 78 checks at 390px and 1280px, light and dark): the three steps, nothing saved before Continue, skip saves nothing, Back, typed goal, instant save and toast (gone after 2 s), failed save message and revert, selected choices after coming back, estimate updates, no Yoruba, demo mode, no errors or overflow.

## Job 1 of 4: demo mode removed completely
- **Frontend:** the "Try the demo" buttons (first page, footer, sign-up), the demo banner, `isDemo/startDemo/endDemo` and every check of them in `api.ts`, `App.tsx`, `ChooseTrack.tsx`, `Home.tsx` are gone. **`frontend/src/sampleData.ts` was deleted** (Faridat asked: "demo data ... every demo switch"), and removed from the allowed file list in `AGENTS.md` (and "demo mode" from the Version 1 scope line). The FAQ "Can I try it first?" now says what is really open without an account. The opportunity page text "not available in the demo" now says "Official link not added yet".
- **Backend:** had no demo code (nothing to remove).
- **Signed-out visitors:** public pages are the first page (with its tracks and "try a question"), sign-up/sign-in, public portfolios (`/portfolio/<id>`) and certificate checks (`/verify/<id>`). Any other address (including `/track`) goes to the sign-in page with "Please sign in to open that page." and returns there after signing in. There is no free Lesson 1 page (lessons need an account), so none was made public.
- **Tests:** none in the project used demo mode. My browser harness was rebuilt (see the end of this log) and `nodemo.mjs` (40 checks, 390px and 1280px) checks the redirects, no "demo" text, and an old `demo` flag in storage does nothing.

## Job 2 of 4: Profile page (/profile)
- **New file `frontend/src/screens/Profile.tsx`** (Faridat asked for the page; added to the allowed list in `AGENTS.md`). Opens from the round profile button's menu ("View your profile", first item) on phone (top bar) and laptop (bottom of sidebar). The button opens the menu (Appearance, Sign out); I did not make the round button jump straight to the page because the menu is its only entrance for Appearance and Sign out on a phone.
- **Profile card:** photo or initials, name (pencil, 2 to 60 characters, Save/Cancel, "Saved ✓"), sign-in email (read-only input, "Your sign-in email"), track with "Change track", "Member since Month Year". Friendly prompts when empty ("Add a profile photo", "Choose a goal ...").
- **Photo:** JPG/PNG/WebP up to 5 MB, cut square and shrunk to 256 x 256 WebP in the browser (canvas, no library; JPEG only if the browser cannot make WebP), round preview with Save and Cancel, upload to the `avatars` bucket under the learner's own id folder, address saved in the profile, old file deleted, "Remove photo" goes back to initials, failures keep the old photo and say so. The photo shows on the profile button, the profile menu, next to the learner's messages in Ask Steppy (panel and page) and on the portfolio.
- **Backend:** `profiles` got `avatar_url` and `created_at` (added automatically at start by `NEW_COLUMNS`, plus SQL in README). `PUT /api/me` accepts `avatar_url` only inside the learner's own folder (no `..`), and checks names (2 to 60). `/api/me` and `/api/portfolio` now include the photo. 4 new tests (57 pass).
- **Goal and hours now use ONE set of choices** everywhere (sign-up questions, Home Settings, Profile): goals Get a job / Get an internship / Freelance / Just learning; hours 2 / 5 / 10+ (saved as 2, 5, 10). The free-text "Something else" goal from the last job is gone. Older saved numbers (4, 6, 8, 15, 20) show on the nearest button; an older typed goal stays in the profile (Steppy still reads it) but no button shows as chosen. `saveProfile`, `GoalChoices`, `HoursChoices`, `useToast` and `Toast` are shared.
- **Faridat must do by hand:** the bucket and profile SQL in `README.md` ("Profile photos: set up the avatars bucket"), then restart the backend.
- **Checked** (`profile.mjs`, 87 checks at 390px and 1280px, light and dark, with a pretend Supabase Storage): wrong file type and over 5 MB refused, preview, cancel, upload (WebP, under 100 KB, 256 x 256, own folder), address saved, photo on button/menu/chat/portfolio, failed upload keeps old photo, retry, old file deleted, remove photo, name rules, goal and hours save at once and survive a reload, Home estimate updates, sign-in redirect.

## Job 3 of 4: goals stay saved everywhere
- **Traced the whole path:** tap on sign-up question / Home Settings / Profile → `saveProfile` (or `send`) → `PUT /api/me` → `profiles.goal` and `profiles.hours_per_week` (committed) → `/api/me` and `/api/bootstrap` → screens. I found no place that drops the values: saving hours keeps the goal, name/photo/track/data-saver/portfolio changes keep both, sign out clears only the screen memory (the next sign-in loads them again from the table), and the Guide's facts include them.
- **The one real problem was disagreement, fixed in Job 2:** the three places offered different choices (typed goal and 7 hour buttons vs the new goal/hour buttons), so a value saved in one could show as "nothing selected" in another. Now all three use the same `GoalChoices` / `HoursChoices`; older numbers land on the nearest hours button, and an older typed goal stays saved but shows no button.
- **Tests:** backend `test_goal_and_hours_stay_saved` (saves, reads the table, "signs in again", `/api/bootstrap`, other changes, changing and clearing) and `test_goal_reaches_the_guide_context` (59 tests pass). Browser `goals.mjs` (30 checks at 390px and 1280px, light and dark): sign-up questions, Home Settings and Profile always agree without a reload, after a refresh, and in a brand-new browser; skipping saves nothing and Profile shows the friendly prompt.

## Job 4 of 4: "AI is not set up" for Ask Steppy
**What was wrong (found without opening `backend/.env`):**
- The words "The AI is not set up yet." come only from the backend (`ai.py`, `ask_groq` and `stream_groq`), when `settings.groq_api_key` is empty. The frontend has no such text, no demo flag and no `VITE_` setting for the AI: it just shows what the backend says. So it was the backend.
- Your running backend (pid started 14:52 today, started inside the `backend` folder, nothing AI-related in its environment variables) reads `backend/.env` correctly: after my change it reported `{"ai_configured": false, "ai_model": <a name>, "ai_missing": ["GROQ_API_KEY"]}`. So `GROQ_MODEL` is loaded and **only `GROQ_API_KEY` is empty in what the backend reads**. The `.env` location was not the problem for this server.
- What to check in `backend/.env` (I may not open it): the line must be exactly `GROQ_API_KEY=gsk_...` (no space inside the name, key straight after the `=`), and there must be **only one** `GROQ_API_KEY` line. A second, empty `GROQ_API_KEY=` line lower down (from the template) overrides the filled one. Then stop uvicorn (Ctrl+C) and start it again, and open `http://localhost:8000/api/health` to see `"ai_configured": true`.
**What I changed:**
- `database.py`: `.env` is found from the backend folder itself (`ENV_FILE`), wherever uvicorn is started (before: relative to the folder you started it in).
- `GET /api/health` now also says `ai_configured`, `ai_model` and `ai_missing` (names of empty settings). Never the key. The server prints one start-up line with the settings file path and the AI state.
- `ai.py`: "not set up" now also needs a model name and names what is empty. When Groq fails the learner gets an honest message: key not accepted (401/403, not retried with other models), usage limit (429), model name not accepted, Groq problem (5xx), could not answer (other 4xx), too slow, no internet. The real reason from Groq goes to the server log. The Coach and the Guide (normal and streaming) both use it.
- **Tests:** 65 pass (new: settings path, health, every failure message, wrong key stops at once while the fallback model still works, stream error event). Browser `ai.mjs` (23 checks, 390px and 1280px, with a pretend Groq): answer shown, then each failure shows its own message and never "not set up", then it works again; `noai.mjs` checks the message when the key is empty.

## Bug: lessons 1.4 and 1.5 "don't open" (content.json version 8)
**Findings, in the order you asked:**
1. **Does `seed.py` update existing lessons?** Yes. It already matched each lesson by its id (`code`, e.g. `ml-m1-l4`) and set every field, so it was not the cause. It never deleted anything.
2. **What the database held** (read-only look, run through the app's own database module; I never opened `.env`): `ml-m1-l4` had its video, 7 min, 3 quiz questions, task and transcript. `ml-m1-l5` was still empty (no video, no minutes, 0 questions). `content.json` was saved at 17:13, so lesson 5 was added to the file after the last seed. Running the seed filled it (`updated 1, unchanged 4` for Module 1).
3. **The lock is correct.** A lesson opens when the one before it is done (`open_ids_of`, admins excepted). The only account in the database had finished lessons 1 and 2, so lesson 3 was open and lesson 4 was locked, as designed. Lesson 5 opens after lesson 4's quiz is passed. New test `test_real_lessons_3_4_5_unlock_in_order` walks through it with the real lessons: 4 is locked (403) until 3 is passed, 5 until 4 is passed, and both have their video.
   On screen the locked row only showed a padlock, so it looked broken. Now it says "Pass the previous quiz to unlock" (`LessonRow` in `Lesson.tsx`; checked at 390px and 1280px).
4. **Old copy in memory?** The backend keeps course content for 60 seconds (`seed.py` clears only its own process). Restarting the backend clears it. The website memory is per page load, so a refresh clears it.
**Changes:** `seed.py` stays an upsert and now (a) says "new / updated / unchanged" per module, (b) checks the database again afterwards and lists the lessons that have a video, (c) warns when a lesson says `ready` without a video or quiz, or has a video without `ready`, or when the database has old quiz questions no longer in the file (left alone, nothing is deleted), (d) shows a friendly message if the database cannot be reached. The `status` word in `content.json` is a note for you. The app decides from `video_url`.
**Tests:** 68 pass (new: seeding updates an existing lesson in place, twice gives the same result, learner progress and quiz answers survive; the warnings). Run on the real database twice: the second run reported all unchanged.

## Lesson page, change 1 of 3: captions (CC) on the video
- The CC button now sits ON the video (top right corner, always visible), as a pill with the captions icon and "CC": orange with dark text when on, black with a white border when off. At least 44px tall, `aria-pressed`, and a spoken label ("Captions are on. Turn them off"). The old CC tile under the video is gone (so the tool row has one button less).
- Captions show at the bottom of the video, white text on a dark see-through box (`video::cue` in `index.css`): 22px on a laptop, 18px on a phone (a little bigger than before). On or off is remembered in this browser (`localStorage` "captions"), and the video's own CC menu stays in step with the button.
- No transcript panel was added. The collapsible "Transcript" that was already under the video is unchanged.
- **The real lessons have no `captions_url` yet** (none in `content.json`), so no CC button shows in the real app until you make `.vtt` files with `tools/make_captions.py` and paste the links in. I did not invent any. My browser test used a made-up caption file on a test server: `cc.mjs`, 48 checks at 390px and 1280px, light and dark (button on the video, 44px, on/off, remembered after a reload, the caption really shows at 0:06, no sideways scroll, no errors).

## Lesson page, change 2 of 3: "Ask Steppy about this moment"
- **Button:** a new tool button under the video, "Ask Steppy · about this moment". It pauses the video and opens Ask Steppy with "About 3:20: " already in the box and the cursor at the end (the learner just types the question). The lesson page and the Steppy panel talk through two small page events (`askAboutMoment` / `jumpVideoTo` in `api.ts`), so no new file was needed.
- **Backend (`main.py`):** `POST /api/guide` and `/api/guide/stream` accept `video_time` (seconds, 0 to 86400). If a lesson is open and a time came, the Guide's facts get a `<moment>` part: the lesson title (already in `<lesson>`) plus the captions from 30 seconds before to 15 seconds after the time. The server reads the lesson's `captions_url` file itself (`caption_cues`, kept in memory for a minute, a failure just means "no captions"). **With no captions file, the lesson transcript is used instead:** it has no times, so the part of the transcript at about the same place in the lesson is sent (the place is an estimate, and Steppy is told so). With neither, Steppy is told to say so honestly. The moment is only added for a lesson the learner may open.
- **"Jump to 3:20":** the Steppy rules now tell the AI it may write `[jump 3:20]` (only times found in the `<moment>`, at most 2). The chat turns that into an orange "Jump to 3:20" button (44px tall). Pressing it closes the panel, moves the video there and plays. Where no lesson video is open (the Guide screen), the time is shown as plain text. The real Groq model decides when to use the marker. I tested with a pretend Groq that does.
- **Tests:** 73 backend tests pass (new: caption file parsing, the 30 s/15 s window, transcript fallback, the `<moment>` only appears when it should, the route and its limits). Browser `moment.mjs`, 58 checks at 390px and 1280px, light and dark: button, box prefilled and focused, Steppy was sent the title and only the right captions, the Jump button works.
- The real lessons still have no `captions_url`, so today Steppy uses the transcript (lessons 3 to 5 have one).

## Lesson page, change 3 of 3: "Download for offline" and the Downloads page
- **New files (you asked for the page and the offline app, so I added them and put them in the AGENTS.md list; tell me if you want them somewhere else):** `frontend/src/screens/Downloads.tsx` (the Downloads page) and `frontend/public/sw.js` (the service worker).
- **Download for offline:** replaces the old button that saved an MP4 to the device. It saves the video (Normal or Data saver, as chosen), the captions and the practice task INSIDE the app (browser Cache Storage, no file in the Downloads folder). A progress circle with percent and a Cancel button shows while it downloads (it keeps going if you move to another lesson); when done the button says "Downloaded ✓" and opens Downloads. A cancelled or failed download leaves nothing half-saved. Out of space shows "Your device is out of space. Delete a download or free some space, then try again." The browser is asked to keep the downloads (`navigator.storage.persist()`).
- **Downloads page** (profile menu, a card on the Profile page, and the offline banner): title, size, quality, date, Play (an offline player with the CC button and the practice task) and Delete; the space used by the downloads, all the space the app uses and the free space (`navigator.storage.estimate()`); "Delete all downloads" asks to confirm. Lessons with a saved copy get a small download-tick in the lesson list (lesson page and Learn page).
- **Offline:** the service worker keeps the app's own files, so the app opens with no internet (live build only). A banner says "You're offline" with a link to Downloads. The quiz says "You're offline. Connect to take the quiz.", Steppy says "You're offline. Connect to ask Steppy." and other requests say "You're offline. Connect to the internet and try again." The app knows who you are offline (`lastUser`).
- **Progress sync:** a lesson watched to the end in the offline player is written down. A lesson with a quick check opens its check straight away when you are back online; a lesson without one is marked done by itself when the internet returns (`syncWatched`). Marking complete offline on the lesson page does the same. Honest limit: only a lesson *without* a quick check can be finished by watching; the quick check itself needs internet. None of the real lessons lacks a quick check today.
- **Sign out:** if lessons are downloaded it asks "Remove your downloads from this device?" (Remove / Keep / Cancel). Downloads are kept per learner id. Also fixed: if Supabase cannot be reached, sign-out still signs out on this device.
- **Tests:** browser `offline.mjs`, 150 checks at 390px and 1280px, light and dark: progress circle, Cancel, saved inside the app (3 entries, no file download), download tick, quiz/Steppy offline messages, Downloads page, then network OFF + reload: the app opens, the lesson plays from a `blob:` address with captions, the practice task shows, nothing goes to the internet, watching offline is written down and syncs when back online, sign-out question (remove and keep), out of space, Delete, Delete all with confirm. Earlier browser suites re-run: nodemo 40/40, profile 87/87, goals 30/30, ai 23/23, cc 48/48, moment 58/58. Backend tests 73 pass.
- **Things to know:** R2's CORS policy must allow your site, or "Download for offline" fails (see README). The service worker only runs in the live build. Old files from earlier builds stay in the app-files box until the next worker version (a few MB at most).

## Content v11: lessons 2.1 and 2.2, lesson 2.3 prepared
- **content.json:** `~/Downloads/content.json` did not exist, but `backend/content.json` was already your version 11 (valid JSON, saved 19:10 today, 110 lines added against the last commit). I did not change one character inside it. It has 7 lessons with a video (ml-m1-l1 to ml-m2-l2); ml-m2-l3 has its quiz (3 questions) and practice task but no video; everything after it is empty.
- **Seed:** `python seed.py` ran on the real database with the backend's virtual environment: "Module 1: 5 lessons, 5 ready (unchanged 5)", "Module 2: 7 lessons, 2 ready (updated 3, unchanged 4)", Modules 3 to 7 unchanged, 41 lessons in the database, 7 with a video (ml-m1-l1 to ml-m2-l2). Learner progress rows were not touched.
- **Practice task display (`Lesson.tsx`, new `PracticeText`):** the task is one text with "1) ... 2) ..." inside. It now shows the opening words, then each numbered step on its own line with a number badge, and any closing "Check your answers: ..." in its own box. A number only starts a step when it is the next one (1, then 2, then 3), so "sum(prices)" is never cut. Web links are real links that open in a new tab (`rel="noopener noreferrer"`; a dot or comma at the end of a link is left out of it). Code-like words (`np.array([...])`, `sum(prices)`, file names like `pandas-practice.ipynb`, and anything in `backticks`) get a code look. The Downloads page uses the same component, so a downloaded lesson looks the same offline.
- **Browser check** (test build and test database, `v11.mjs`, 40 checks at 390px and 1280px, light and dark): lesson 2.2 plays from the real R2 link (time moves, no player error), its practice task has 6 steps; lesson 2.3 says "Video coming soon" with no player, and its practice task has 5 steps and a clickable link to the houses.csv. No sideways scroll, no errors.
- **Seen, not changed:** on the real R2 address the browser logs a CORS message when the lesson page asks for the video's size. Playing works; the size label and "Download for offline" will not work until R2's CORS allows your site (see README).

## Cleanup: duplicate captions environment
- Removed the duplicate `backend/captions-venv` (same packages as the root `captions-venv`, not tracked by git, 402 MB). Kept `captions-venv` in the project root and `backend/venv` (the app's environment). Nothing else was deleted.
- `.gitignore` now lists `backend/venv/` and `captions-venv/` by name (the old `venv/` line already covered `backend/venv`, but not `captions-venv`). Checked with `git check-ignore`: both are ignored, and so are `backend/.env` and `frontend/.env.local`.

## Job 1: captions one line at a time, ON the video
**Cause (checked in the order you gave):** (a) there is no `.vtt` file anywhere: no lesson in `content.json` has a `captions_url`, and I searched the whole disk. (b) the player draws no caption overlay of its own: captions only come from the browser's own `<track>` and show the current caption only (browser test below). (c) the only thing that showed all the text at once was the **Transcript panel** under the video (the lesson's `transcript` text). That was it.
**Fix:**
- The Transcript panel is gone from the lesson page. The backend no longer sends `transcript` to the browser at all; it stays in the database and `content.json` and only Ask Steppy reads it (on the server).
- The **CC** button is now always on the video. With a caption file it turns the captions on or off (remembered). With no caption file, or one that cannot load, pressing it says "Captions for this lesson are coming soon." (or "could not be loaded") instead of the button vanishing.
- Captions at the bottom of the video, current caption only, white 18px (phone) or 22px (laptop) on a dark see-through box (`video::cue`, added in the earlier job).
**make_captions.py:** it already split captions properly (2 rows, 42 characters, 6 seconds, a pause starts a new caption, tests in `test_main.py`). I added `--check file.vtt` so you can test any caption file: it prints `OK` or `MAKE IT AGAIN` with the captions that are too long. **Which lessons must you regenerate?** None exists yet: there are no caption files, so make them for every lesson that has a video (ml-m1-l1 to ml-m2-l2, 7 lessons) and run `--check` on each.
**Tests:** 74 backend tests (new: the transcript is not sent to the browser; `--check`). Browser `cc2.mjs`, 64 checks at 390px and 1280px, light and dark: no Transcript panel; CC inside the video frame and 44px tall; off by default; on/off remembered after a reload; at 0:06, 0:11 and 0:01 exactly ONE caption is active and it is the right one; between captions nothing shows; a lesson with no caption file shows CC and the "coming soon" note. I also made a test file with all the words in one long caption: `--check` flags it.

## Job 2: lessons unlock in order
**Checked for a normal learner (not admin):** only lesson 1 is open at the start; each next lesson opens only when the lesson before it is done (for a lesson with a quick check, "done" means 2 of 3 right). The backend already enforced this in ONE place (`open_chapter` in `main.py`), which the lesson route, the quiz route and "mark done" all use; the Guide only treats a lesson as open when it is in the learner's open list. I looked for ways to skip ahead (typed address, calling the quiz or "done" of a locked lesson, a made-up number, no login, the Guide with a locked lesson's id and a video time) and found none that work, so no hole needed fixing. The new tests now prove it.
**Screen fixes (what was missing):**
- A locked row only showed the hint "Pass the previous quiz to unlock" when the lesson had minutes, and pressing it did nothing. Now every locked row shows the padlock and the line, and pressing it explains why ("This lesson is locked. Pass the quiz of <the lesson before it> (2 of 3 right) and it opens."). It never opens. Same on the Learn page chapter list (`LockedChapter`).
- Typing a locked lesson's address shows a friendly "This lesson is locked" page (padlock, explanation, "Go to my next lesson"), with no video and no questions (the backend sends none).
**Admin "View as learner":** a switch in the profile menu (only for admin accounts). While it is on, the website sends the header `X-View-As: learner` and the backend treats that request like a normal learner's: the lesson locks and project locks apply, `/api/me` says `is_admin: false` (so the Admin link disappears) and `admin_account: true` (so the switch stays), and the admin routes answer 403 with a hint. A blue banner on every screen says "You are viewing Skillstair as a learner" with a "Back to admin view" button. The header can only take power away: a learner who sends it (or "admin", or anything) gets nothing extra. Backend: `viewing_as_learner` (a request-scoped flag set by a small middleware) and `is_admin_now(user)`.
**Tests:** 77 backend tests (new: `test_skipping_ahead_is_blocked_everywhere`, `test_typed_lesson_address_is_blocked`, `test_admin_view_as_learner`). Browser `job2.mjs`, 60 checks at 390px and 1280px, light and dark, for learners and an admin: locked rows are 44px+ buttons with the line, pressing one explains and does not open or request it, typed address shows the locked page, the Learn page list explains too, the admin opens lesson 3, the switch turns on, the banner shows, lesson 3 and the outline are locked, and "Back to admin view" restores everything.

## Job 3: a premium design (research, system, screens)
### Research (inspiration only, nothing copied)
I read about the apps below with web searches, and opened their home pages with Playwright where the network allowed (Linear and Arc loaded and I looked at them; Duolingo, Brilliant, Codecademy, Coursera, Notion and Headspace pages timed out on this slow network, so for those I only had the written sources). Some sources are third-party write-ups, not the companies' own documents, and I treated their numbers with care.
- **Duolingo** ([Duolingo design analysis](https://blakecrosley.com/guides/design/duolingo), [Behind the Design: Duolingo](https://developer.apple.com/news/?id=jhkvppla), [Creative Bloq on the mascot](https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot)): chunky buttons with a thick darker bottom edge that feel pressable; rounded geometry; a mascot treated like a game character; the streak and XP exist to bring people back. *We kept:* the pressable button edge (it is already Skillstair's own look), Steppy as the character, streak and XP up top. *We added:* a clear single main action per screen.
- **Linear** ([how we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui), [a design reset](https://linear.app/now/a-design-reset)): I saw the page: very large tight headline type, calm layered surfaces, pill buttons, and the real product shown as the hero. They changed the look in small steps, behind switches, comparing old and new, with care for speed and accessibility. *Our version:* a strict type scale, layered soft shadows for depth, and the real lesson thumbnail as the hero of Home.
- **Brilliant** ([ustwo case study](https://ustwo.com/work/brilliant), [Rive on Brilliant](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations)): a balance of art, UI and motion that is playful but keeps focus; interactive, visual lessons that reduce reading. *Our version:* a focused video "stage" first, then a short quiz card, then a practice checklist; motion only for feedback.
- **Headspace** ([Figma story](https://www.figma.com/customers/building-a-design-system-that-breathes-with-headspace/), [It's Nice That](https://itsnicethat.com/articles/italic-studio-headspace-graphic-design-project-250424)): a design system driven by tokens (colours and sizes defined once), and characters more recognisable than the logo; slow easing for calm. *Our version:* all sizes, radii, shadows and easing live as tokens in `index.css`; Steppy shows up in empty states and next to the main actions.
- **Notion** ([the thinking behind the brand campaign](https://www.notion.com/blog/the-thinking-behind-our-latest-brand-campaign)): whitespace, simple typography, hide advanced things until needed, illustration with personality. *Our version:* generous spacing on the 8px grid, fewer boxes per screen.
- **Arc** ([Inverse interview](https://www.inverse.com/input/design/the-browser-company-arc-design-interview)): "when was the last time your browser made you smile?" Delight as a goal; colour and personality. I saw their page: big friendly serif display type and lots of personality. *Our version:* small moments of delight (the glow on the main button, Steppy's reactions, the lesson thumbnail) rather than decoration.
- **Codecademy and Coursera:** no useful written sources came back and the pages timed out, so I did not use them. Honest gap.

### The design system (all in `frontend/src/index.css`, one place)
- **Spacing:** an 8px grid (steps of 8, 16, 24, 32, 48, 64; half steps only inside small controls). Page and card gaps are 16 phone / 24 laptop.
- **Type scale:** `.display` (landing hero 40/60px), `.h1` (screen title 28/36), `.h2` (section 20/24), `.h3` (card title 18), body 16, `.small` 14, `.eyebrow` 12. The old ad-hoc heading sizes were replaced by these across all screens.
- **Radius:** 16px for controls (buttons, inputs, chips), 24px for cards and panels (`.card`), full for pills and avatars.
- **Depth:** three soft layered shadows as tokens (`shadow-card`, `shadow-lift`, `shadow-pop`) with deeper versions in dark mode, and ONE glow (`--glow-accent`), used on the main orange button.
- **Background:** a very light gradient mesh (a hint of blue top right, a hint of orange top left), painted once, not fixed, so it is cheap on small phones.
- **Motion:** one style: ease-out `--ease-smooth`, 0.15s for presses and hovers, 0.25s for things that appear; only transform and opacity animate (the card lift and the glow use a pseudo-element whose opacity fades); everything stops with "reduce motion".
- **New shared classes:** `.hero` (blue gradient surface with a top highlight), `.chip`, `.inset`, `.lift-card` (a card that rises when pointed at), `.check` and `.radio` (tick boxes that look right in dark mode), a clear orange focus ring everywhere.
### Screens changed in this job (details in the before/after section at the end)
App shell (sidebar with an orange marker on the active item, phone tab bar with a pill, floating Ask Steppy now laptop only: on phones the "Steppy" tab does the same job and the button used to cover the video and main buttons); Home (hero "Continue where you left off" with a lesson thumbnail, progress and one main button; staircase with Steppy; streak and XP; "next steps" cards); lesson page (the video first as a stage, one tool bar under it, a compact how-it-works strip, quiz card, practice as a tick-off checklist); Ask Steppy panel; Learn (module cards with a progress bar and a path line); Opportunities (type icons instead of "Flyer" boxes, "Checked" mark, search icon); Profile (cover band and stats); Build; Choose track; landing page (gradient hero, second button, tidier phone header).

### Self-review (Playwright, 19 screens x 390px phone / 1280px laptop x light / dark)
Folders (kept outside the project, in the session scratchpad): `shots/before` (old look), `shots/r1`, `shots/r2`, `shots/r3` (final). Each round: look at every screen in all four versions, score 1-10, fix anything under 8, shoot again.

**Round 1 (after the design system and first screens)** found: Home hierarchy weak (fixed: hero "Continue where you left off"), Profile flat (6-7), Build flat (7), Learn plain (7), floating Ask Steppy covering the phone tab bar and content (fixed: laptop only), landing phone header too wide (fixed).

**Round 2** found (all fixed before round 3):
- Profile: the name sat on top of the blue cover band on the laptop (text moved below the band).
- Opportunity detail: a big empty box with the word "Flyer" (now a soft gradient tile with the type icon).
- Downloads empty state had only an icon (now sleepy Steppy).
- Landing hero in dark mode was brighter than in light mode (now a deep navy gradient).
- Sign up and Choose track main button was blue (now the orange main button with the glow, like the rest of the app).

**Round 3 scores (final)** - hierarchy / spacing / alignment / contrast / consistency / delight:

| Screen | Hier. | Space | Align | Contr. | Consist. | Delight |
|---|---|---|---|---|---|---|
| Landing | 9 | 8 | 9 | 9 | 9 | 9 |
| Sign up | 8 | 8 | 9 | 9 | 9 | 8 |
| Choose track | 8 | 8 | 9 | 9 | 9 | 8 |
| Home | 9 | 9 | 9 | 9 | 9 | 9 |
| Learn (track page) | 8 | 8 | 9 | 9 | 9 | 8 |
| Lesson (video, quiz, practice) | 9 | 8 | 9 | 9 | 9 | 8 |
| Ask Steppy (panel + page) | 8 | 8 | 9 | 9 | 9 | 9 |
| Build | 8 | 8 | 9 | 9 | 9 | 8 |
| Project | 8 | 8 | 8 | 9 | 9 | 8 |
| Opportunities | 8 | 8 | 9 | 9 | 9 | 8 |
| Opportunity detail | 8 | 8 | 9 | 9 | 9 | 8 |
| Profile | 8 | 8 | 9 | 9 | 9 | 8 |
| Certificate | 9 | 8 | 9 | 9 | 9 | 8 |
| Portfolio | 8 | 8 | 8 | 9 | 9 | 8 |
| Downloads | 8 | 8 | 9 | 9 | 9 | 9 |
| Admin | 8 | 8 | 8 | 9 | 9 | 7 |

My own scores (a machine cannot judge taste; Faridat's eyes decide). Admin "delight" is 7 on purpose: it is a work screen for one person, so I kept it calm. The Portfolio and Project screens are the plainest ones and are the best next candidates.

**Checks after the redesign:** backend tests, lint and build clean; browser suites for captions (64 checks) and lessons-in-order / view-as-learner (60 checks) pass on the new design; all 19 screens x 4 versions shot with no failed screens (I looked at them; I did not run an automatic overflow check).

### Before / after (what changed per screen)
Pictures: `before` vs `r3` folders (names `<screen>__phone_light.png`, `__phone_dark`, `__laptop_light`, `__laptop_dark`).
- **Landing:** flat white hero -> blue gradient hero with soft light blobs and the stair pattern, big tight headline, a second button "See how it works", phone header fits.
- **Home:** list of cards -> hero "Continue where you left off" (lesson picture, progress, time estimate, one orange button), staircase with Steppy, streak and XP chips, "This week", three "Your next steps" cards.
- **Learn:** plain list -> progress ring + staircase card, a path line through the modules, the current module highlighted with a ring and a progress bar, locked ones quiet.
- **Lesson:** a cinema-style video with depth, one neat tool bar, the lesson list beside it on laptop, a roomy quiz card ("N of M answered", big Check button), practice task as a tick-off checklist that remembers your ticks.
- **Ask Steppy:** nicer bubbles (your messages blue, Steppy's with a border), chips with depth, orange Send button, gradient header; the floating button is laptop only.
- **Build / Project:** blue progress banner, rounded project cards that rise when pointed at.
- **Opportunities:** type icons instead of "Flyer" boxes, a "Checked" mark, search with icon, grid skeleton; detail page has a type tile.
- **Profile:** gradient cover, photo lifted over it, stats row (lessons, streak, XP).
- **Certificate, Portfolio, Downloads, Admin, Sign up, Choose track:** same cards, radius, shadows and buttons everywhere; Steppy in the empty states; orange main buttons.
- **Everywhere:** one type scale, 8px grid, 16/24px radius, three shadows, one orange glow, light gradient background, skeleton loading, hover and press effects; only transform and opacity animate; "reduce motion" respected; light and dark both checked.

## Speed job (parts 0 to 7): fast on slow 4G and cheap Android phones
Builds on the earlier speed job (memory cache, stale-while-revalidate, optimistic UI, hover prefetch, lazy screens, 5-query quiz). Nothing of that was undone.

### Part 0: how I measure (so the before/after is honest)
- **Phone test:** Playwright + Chrome, 390px wide, Slow 4G (1.6 Mbit/s down, 150 ms round trip, via Chrome DevTools throttling), 4x slower CPU, an empty cache every time, API answers delayed 150 ms, median of 3 runs. Pages: landing, Home, track (Learn), lesson. Served by a small static server that gzips like Vercel does (`vite preview` does not compress). The test numbers come from the built app talking to my test server; signed in with a pretend login.
- **Fonts in the "before" run:** Google Fonts were blocked in the test (so the before numbers are a little BETTER than a real phone, which also waits for Google).
- **INP** is the slowest click or tap reaction I saw while tapping the first button and link of each page (a proxy for real INP). **CLS** is from the layout-shift observer.
- **Lighthouse:** not installed on this laptop and the network was too slow to download it, so the Lighthouse score could not be measured here (see the table at the end for what I did instead).
- **Backend:** 11 most used endpoints, 40 calls each, on this laptop with a test database (SQLite). Real Supabase adds network time I cannot measure from here (I never read `.env`), so I also count database queries (tests guard those).

**BEFORE (start of this job):**

| Page | LCP | FCP | CLS | INP (proxy) | Downloaded | Files |
|---|---|---|---|---|---|---|
| Landing | 1696 ms | 1524 ms | 0 | 40 ms | 209 KB | 33 |
| Home | 2416 ms | 1640 ms | 0 | 0 ms | 223 KB | 32 |
| Track (Learn) | 2236 ms | 1688 ms | 0 | 0 ms | 215 KB | 31 |
| Lesson | 2152 ms | 1576 ms | 0 | 32 ms | 215 KB | 33 |

First-visit JavaScript before: 198 KB gzipped for the main file alone (budget was 170 KB). Backend median per call: /api/me 1.5 ms, /api/learn 3.0, /api/bootstrap 6.1, /api/chapters/{id} 3.5, /api/tracks 1.1, /api/projects 2.8, /api/opportunities 3.0, /api/guide 2.2, POST quiz 3.3, /api/certificate 3.7, /api/portfolio 4.1 (all far under 150 ms).

### Part 0: the speed budget (the build fails when it is passed)
`frontend/vite.config.ts` has a small plugin: after every build it measures the gzipped size of the JavaScript a first visit needs (the main file and everything it loads at once) and the CSS, and stops the build with a clear message when the JavaScript is over **170 KB**, the CSS over **20 KB**, or any one lazy piece over **130 KB**. It prints the numbers every build ("Speed budget: first-visit JS 140.5 KB of 170 KB, CSS 13.0 KB of 20 KB").

### Part 1: smaller, smarter frontend
- **Every library by size** (source size inside the main file, before): react-dom 620 KB, @supabase/auth-js 429 KB, react-router 370 KB, motion-dom 344 KB, our own code 126 KB, @supabase storage/postgrest/realtime/phoenix 387 KB, framer-motion 97 KB. supabase-js was the heaviest thing we could replace.
- **Replaced `@supabase/supabase-js`** (uninstalled) with about 150 lines in `api.ts` that call Supabase Auth and Storage with `fetch` (sign up, sign in, sign out, reset password, renew the login, the link in the email, upload and delete a photo). The login is saved under the same name and shape as before, so people who are signed in stay signed in. Main JavaScript: **198 KB -> 140.5 KB gzipped** (-29%). Checked by 19 browser tests against a pretend Supabase (wrong password, right password, expired login renewed, reset-password link, sign up, sign out, photo upload).
- **Kept (looked at, not replaced):** `motion` (34 KB gzipped; four screens use springs, path drawing and scroll-driven motion, so a CSS rewrite would be risky; I tried loading its features later, which did not split), `react-router-dom`, `lucide-react` (already one file per icon).
- Lazy screens, hover/focus/touch prefetch of code and data, next-lesson prefetch, stale-while-revalidate and optimistic UI were already there and still work. New: the code and the DATA of the opened address now start at the same moment (App.tsx starts the screen's code before anything is drawn; api.ts starts its data as soon as the login is read), and there is no "Loading..." screen at start any more when a login is saved on the phone.
- **Not added, on purpose:** `React.memo` (the lesson page has no state that changes while the video plays, so nothing re-renders; I would be guessing) and list virtualization (the longest list is 41 short rows). Instead the course outline uses `content-visibility: auto`, so the browser skips drawing rows that are off screen.
- Animations: only transform/opacity, and "reduce motion" stays honoured (unchanged).

### Part 2: fonts, images, icons
- **Self-hosted fonts** in `frontend/public/fonts/`: `inter-latin.woff2` (48 KB, one variable file, weights 400-700) and `plus-jakarta-sans-latin.woff2` (27 KB, weights 600-800), Latin letters only, `font-display: swap`, the body font preloaded (with low priority so the JavaScript arrives first). All Google Fonts links are gone. Both fonts are free under the **SIL Open Font Licence 1.1** (Inter: The Inter Project Authors; Plus Jakarta Sans: Tokotype), which allows self-hosting. Fallback faces ("Inter Fallback", "Plus Jakarta Sans Fallback", sized like the real fonts) keep the text from jumping when the real font arrives (CLS stays 0). Latin-extended letters (for example Yoruba dots under letters) fall back to the phone's own font.
- **Images:** the app has almost no pictures: Steppy and every icon are inline SVG and the logo is SVG. The pictures that can exist are opportunity flyers and profile photos from Supabase Storage (photos are already shrunk to small WebP before upload). Flyers now have `width`/`height`, `loading="lazy"` and `decoding="async"` in lists, and the big flyer on the detail page is eager with `fetchpriority="high"`. There is no hero image on the landing page (it is SVG), so there was nothing to convert to AVIF.
- **Preconnect** hints for the R2 video domain and for Supabase (`%VITE_SUPABASE_URL%` is filled in at build time).

### Part 3: caching and the CDN
- **Public course file:** `backend/seed.py` now also writes `frontend/public/course.json` (tracks, lessons, video links, practice tasks, quiz questions WITHOUT answers or explanations, and a `version` that changes with the content). It runs whenever you run `python seed.py`. A test checks that no secret field (`correct`, `explanation`, `transcript`, `answer`) is ever in it. The website loads it once (the service worker keeps it) and uses it to show a lesson page at once while the backend answers (the personal parts, like quiz results and saving, wait for the real answer: the buttons stay disabled for that moment). I generated the first copy from the real database with a read-only call (it only READS).
- **vercel.json** now has the cache headers: `/assets/*` and `/fonts/*` 1 year immutable; `index.html`, `/`, every app page and `/sw.js` no-cache; `/course.json` 5 minutes in the browser, 1 year on the CDN (Vercel clears the CDN copy at every deploy) with stale-while-revalidate; `/api/*` private, no-store; `/api/public/*` 60 seconds. The backend sets the same words itself on every API answer (a test checks both).
- **Service worker (PWA):** each release now has its own box (`skillstair-shell-<fingerprint>`, stamped by `vite.config.ts`). A new release installs in the background and WAITS; the page shows "New version available. Refresh"; pressing it makes the new worker take over and reloads. Old boxes are deleted at that moment. It keeps the first page, the code, the fonts and the course file, and never keeps videos or API answers. The offline downloads box (`skillstair-downloads-v1`) is never touched. 14 browser checks: the shell is filled, the app opens offline, a downloaded lesson is listed and plays offline from a blob, a new release shows the banner and waits, Refresh swaps the boxes, the downloads survive the update.

### Part 4: fast backend
- GZip was already on (Brotli needs an extra library, which is not on the approved list; Vercel compresses for the browser anyway).
- **N+1:** a new test counts the queries of the main answers and fails if one goes over its budget (`/api/learn` 6, `/api/bootstrap` 14, a lesson 8, and so on). All pass.
- **Indexes:** the old ones stay; new ones for `chapter_progress (user_id, completed_at)`, `projects (track_id, position)`, `quiz_questions (track_id)`, `chat_messages (user_id, created_at)`, `opportunities (status, created_at)`. The backend creates missing indexes by itself when it starts. **You do not have to run SQL**; `backend/migrations/001_speed_indexes.sql` is there if you want them at once (Supabase -> SQL Editor -> paste -> Run; safe to run many times).
- **Connection pool** was already set for the Supabase pooler (5 + 5, pre-ping, recycle 300 s, no prepared statements). **One reused HTTP client for Groq** (`ai.groq_client`, keep-alive) instead of a new connection per question.
- The 60-second content cache stays; the lesson answer no longer needs anything extra.
- **`GET /api/health/speed`** (admins only): average and slowest time per endpoint since the server started (tests: admin only, sorted, counts calls).

### Part 5: streaming video (HLS) and chapters
**5a `tools/prepare_video.py`** (Faridat's laptop only; listed in AGENTS.md). One command per lesson: `python3 tools/prepare_video.py <lesson-id>`. It checks `ffmpeg` and `npx wrangler`, takes `videos/<id>.mp4` (or downloads it from the public R2 link), makes a 720p (about 2.5 Mbit/s) and a 360p (about 0.7 Mbit/s) stream with AAC audio and 6-second pieces plus `master.m3u8` in `hls-output/<id>/`, uploads them to `hls/<id>/` in the `skillstair-videos` bucket (8 files at a time, 3 tries each, right content types), finds the slide changes (changes less than 3 s apart are ignored) and prints `slide 1 0:00, ...` and the total length, makes the captions with `tools/make_captions.py` (captions-venv; if it is missing it prints the exact setup command and skips; a failed model download prints a clear message and carries on) and uploads `captions/<id>.vtt` as `text/vtt` only when `--check` is OK. It prints every link and a ready-to-paste `chapters` list. It deletes its temporary downloads. `hls-output/` and `videos/` are in `.gitignore`. Tested here with a 40-second video and a made-up slide video (slides found at 0:08 and 0:18, the 2-second change ignored; the HLS files looked right). **Not tested end to end:** the wrangler upload (not logged in on this laptop) and the captions step (the Whisper model download was too slow here). Those two paths are written and unit-tested for their pure parts only.
**5b Player (`Lesson.tsx`, `api.ts`, backend).** New optional lesson fields `hls_url` and `chapters` (`[{start, title}]`) in `content.json` / models / `seed.py` (with `check_chapters` warnings) / `GET /api/chapters/{id}` / `course.json`. **hls.js** (Apache-2.0, approved by Faridat for this job, added to AGENTS.md) is loaded with `import('hls.js/light')` only when a lesson has an `hls_url`: it is its own 115 KB gzipped file, never part of the first visit (the speed budget still reads 140.5 KB of 170 KB). **Safari and iPhones** play the stream themselves. Everyone else uses hls.js (Chrome can play HLS itself now, but hls.js lets us start small, step up and choose the quality, so it is used there). If the stream cannot be played for any reason the page switches to the MP4 at the same second. The picture loads only its description until you press play (`preload="metadata"`, hls.js `autoStartLoad: false`). Quality menu: **Auto** (starts at 360p, steps up), **720p**, **360p**; Data saver forces 360p. Captions, resume, speed, progress, the quiz unlock and the offline downloads (still the MP4) are unchanged.
**5c Chapters.** I first looked at how YouTube does it (the creator's chapters split the progress bar into pieces, the title shows on hover or when you hold, the name is shown next to the time, and the list sits below). Sources: https://support.google.com/youtube/answer/12825599 and https://dev.to/keyurparalkar/how-i-build-a-youtube-video-player-with-reactjs-add-chapters-to-the-video-1nde. I found no usable written source for Coursera, so that part is a gap (inspiration only anyway). What I built: a bar under the video with one piece per chapter (as wide as the chapter is long, 44px touch height, tooltip on hover or tap, tap jumps), "Chapter 2 of 3: title" with the time, and a "Chapters" tool that opens a list (on a phone it scrolls into view above the bottom bar). It listens to the video's own events, so the page does not re-render while it plays. Looked at in light and dark at 390px.
**Browser tests (31 checks, `hls.mjs`):** the stream plays through hls.js; no video pieces load before play; the length is known before play; tapping a piece or a list row jumps (8 s and 18 s); the name follows; Auto/720p/360p menu; choosing 360p keeps the place and saves Data saver; Data saver loads only 360p pieces; a missing stream falls back to the MP4; a lesson with no stream behaves as before (no hls.js file, no bar); Safari-like mode uses the browser's own HLS and still jumps and switches quality; on a phone the bar fits, pieces are 44px tall and tapping shows the title. Old suites still pass: `cc2` 64/64 (it now also forces the stream to fail), `job2` 60/60, `auth` 19/19, `early` 8/8, `sw` 14/14 (the offline download still uses the MP4 and survives a new release).

### Part 6: Web Vitals per screen
`watchWebVitals` (in `api.ts`, started by `main.tsx`) reads LCP, CLS and INP with the browser's own `PerformanceObserver`, per screen (`App.tsx` calls `screenChanged` when the address changes). PostHog and Sentry are **not** set up in this project, so they are only printed in the browser console in development (`sendVitals` is the one place to add a call to them later). Nothing is sent anywhere.

### Part 7: tests
Backend (88 pass): seed accepts `hls_url` and `chapters` (and checks them), a stream with no MP4 warns, old databases get the two new columns, the slide-list parsing, the upload plan (paths, content types), cache headers (backend and `vercel.json`), the public course file (no answers), the speed report (admin only), the query budget. Browser (outside the project, in my scratch folder): chapter jump, MP4 fallback, native HLS, the service worker leaving the offline downloads alone, and the **optimistic Mark complete with a forced server failure**: the screen shows "Saving..." at once, then goes back to the button, shows "Something went wrong. Please try again.", the outline keeps no tick, and it works on the next try (8/8).

### Final before/after (Slow 4G, 4x CPU, 390px, median of 3; backend on a SQLite test database)
| Page | LCP before -> after | CLS | INP (proxy) | Downloaded before -> after |
|---|---|---|---|---|
| Landing | 1696 -> 1724 ms | 0 -> 0.031 | 40 -> 40 ms | 209 -> 231 KB |
| Home | 2416 -> 2176 ms | 0 -> 0 | 0 -> 0 ms | 223 -> 265 KB |
| Track | 2236 -> 1940 ms | 0 -> 0 | 0 -> 0 ms | 215 -> 248 KB |
| Lesson | 2152 -> 2260 ms | 0 -> 0 | 32 -> 40 ms | 215 -> 240 KB |

- **First-visit JavaScript:** 198 KB -> **140.5 KB** gzipped (target 170 KB: met, and the build now fails if it is passed). CSS 13.2 KB.
- **Targets:** CLS < 0.05 met everywhere. INP < 200 ms met (proxy). LCP < 2.0 s met on Track (1.94 s) and Landing (1.72 s); **not met on Home (2.18 s) and Lesson (2.26 s)** in this throttled test. They are limited by bandwidth and round trips (the main file is 140 KB and arrives at 1.6 Mbit/s: about 0.7 s on its own), not by CPU.
- **Why the "Downloaded" numbers went UP:** the "before" run blocked Google Fonts (they were slow here), so it counted 0 KB of fonts; now the 74 KB of our own fonts are counted. The JavaScript itself went down 58 KB. Home and Lesson also quietly load the next screens' code when idle.
- **Lesson got slower (2152 -> 2260 ms):** the lesson file grew from the chapter bar and the stream code (17 KB gzipped). This is a real, small cost for a lesson that has no stream.
- **Landing CLS 0.031:** when Inter arrives (about 1.9 s on Slow 4G) the first paragraph of the hero wraps one line differently. It is under the 0.05 target. I added Liberation Sans and Helvetica to the fallback font list; it did not remove the shift. Phones without Arial (many Androids) use their own font until Inter arrives, so a small shift can happen there too.
- **Backend (11 endpoints, medians):** me 1.5 -> 3.1 ms, learn 3.0 -> 8.1, bootstrap 6.1 -> 11.5, chapter 3.5 -> 7.5, tracks 1.1 -> 1.9, projects 2.8 -> 5.0, opportunities 3.0 -> 7.1, guide 2.2 -> 4.5, quiz 3.3 -> 8.0, certificate 3.7 -> 8.3, portfolio 4.1 -> 9.3. **All far under the 150 ms target, but they are higher than "before".** The test database now has more people and lessons in it, the speed-timing middleware does a little work on each call, and the laptop was busy with other test programs. I did not find a code cause, and these are SQLite numbers from this laptop, not real Supabase (which I never measure because that needs `.env`). The query counts (what really costs time against Supabase) are guarded by a test.
- **Not measured:** Lighthouse (the install did not finish on this network), so there is no Lighthouse score. Real-phone numbers need a phone.

## Job: "product story" design for the landing page and sign-in/sign-up
### 1. Study (inspiration only, nothing copied)
What I could read (web search; I did not copy any code or text): [Stripe's gradient is widely described as a moving noise field drawn with WebGL](https://webtrends.pages.dev/posts/stripe-website-design-analysis) (one blog post, so treat as unverified) and others recreate it with stacked radial gradients or canvas ([dev.to: animated gradients like Stripe](https://dev.to/jordienr/how-to-make-animated-gradients-like-stripe-56nh), [a pricing-page gradient recreated in SVG](https://dev.to/christianvonuffel/3-things-i-learned-recreating-stripe-s-pricing-page-3ga1)); a critique of Stripe's site says "simple design, a few centrepieces, and impressive details" ([Anthony Hobday](https://anthonyhobday.com/blog/20220810)); a 2026 round-up describes Linear's page as a dark hero with the product interface shown right under the headline ("product-as-hero") and Vercel's as radical minimalism ([Superside](https://www.superside.com/blog/saas-home-page-examples)). **Honest gap:** the search returned nothing usable about Raycast, scrollytelling or split-screen sign-in pages, so those come from general knowledge of the pattern, not from sources.
What I took from it, in my own way: (1) no WebGL: a gradient painted ONCE into a 5 KB picture is cheaper than any live shader on a cheap Android; (2) the product itself is the hero picture (a Home progress card on a gradient) instead of a stock illustration; (3) feature sections zig-zag, each a gradient panel holding a small real-UI demo; (4) a split-screen sign-in where one half sells and the other half works.
### 2. What changed
- **Gradient:** `frontend/public/illustrations/fluid-dark` and `fluid-light`, `.avif` (5.6 and 3.8 KB) and `.webp` (12 and 9 KB), 1280x800, all far under the 80 KB limit. Painted with a small Pillow script on my side (soft blurred blobs: navy base, orange glow, blue light streaks), not part of the app. First version was a WebP at quality 72 and showed faint 8-pixel blocks on the dark blue (visible in the screenshot), so I moved to AVIF (smooth at 5 KB) with a WebP fallback. Optional very slow drift (40 s, transform only, only while on screen, off with "reduce motion").
- **Landing (`Welcome.tsx`):** hero on the navy gradient with a floating Home progress card (staircase, streak, XP, Steppy) and Steppy's bubble. The old scroll story with the three steps is replaced by "Four small steps from beginner to hireable": zig-zag, each step a rounded gradient panel with a demo built in HTML/CSS of the real app UI: (1) the lesson player with the caption line changing, (2) a quiz where a cursor labelled "You" picks the right answer and "Passed 3/3" appears, (3) the padlock opens, a new step grows, Steppy hops up and cheers, (4) the certificate appears with "Your Name" and a soft shine. Each plays when first seen, loops with a pause while on screen, pauses off screen (Intersection Observer), only transform/opacity; with "reduce motion" the finished picture shows, no movement.
- **Sign in/up (`SignUp.tsx`):** laptop: split screen, gradient panel on the left with the floating progress card, Steppy and a tagline, form on the right; phone/tablet: a short gradient header (back, logo, theme button, Steppy) above the form. Same fields, same flows.
- **Also:** `useInView` in `api.ts`; `index.html` asks for the navy AVIF early on `/` and `/signup` only; the fallback fonts now have measured regular and bold versions; `vercel.json` already caches `/illustrations/` (1 day + stale-while-revalidate); AGENTS.md file list updated; CODE_GUIDE.md section added; new backend test (picture sizes, AVIF/WebP both present, only transform/opacity in the new keyframes).
### 3. Speed (Slow 4G, 4x CPU, 390px, median of 3, same machine and same minute for both)
| | Before (commit 501b6e5) | After |
|---|---|---|
| Landing LCP / FCP | 1.81 s | **1.76 s** |
| Landing CLS | 0.031 | 0.047 (under the 0.05 target; the font swap, not the new parts) |
| Landing downloaded | 231 KB | 241 KB (+10 KB: the gradient AVIF, the light AVIF for the panels, 1.4 KB CSS) |
| First-visit JS (budget 170 KB) | 140.5 KB | **138.6 KB** (the old scroll-story code is gone) |
| CSS | 13.2 KB | 14.6 KB |
Things I learned on the way: (a) the gradient became the LCP element (the largest thing painted) and first pushed LCP to 2.1 s because it arrived after the text; asking for the small AVIF in `index.html` made it part of the first paint again. (b) A heavier image (WebP q94, 22 KB) pushed LCP to 2.0 s: the picture must stay tiny. (c) The four demos are built only when you are about to scroll to them (a phone would otherwise draw four Steppy faces it cannot see). **Lighthouse was not run** (it is not installed here and the network cannot fetch it); LCP/CLS/FCP are from Chrome's own performance observers under throttling.
### 4. Tests and self-review
`story_checks` (browser, 34 checks): four labelled demos; none built or playing at the top; only the one on screen is live; it plays; off screen it pauses; only transform and opacity are animated (read from the browser's animation list); with "reduce motion" nothing runs and the last caption, "Passed 3/3", the open padlock, "Your Name" and a still gradient show; no sideways scroll at 390/800/1280; every control on sign-in is at least 44px; labels, tabs, panel shown only on laptops, no console errors. Old suites still pass: auth 19/19, early 8/8, job2 60/60, cc2 64/64, sw 14/14, hls 31/31, rollback 8/8. Backend 89 tests.
Self-review with screenshots (also mid-animation, 5 moments per demo, light and dark, 390 and 1280) and my score out of 10: landing hero laptop light 9, dark 9, phone 8 (the progress card is below the first screen on a phone); demos laptop 9, phone 8 (the quiz card has an empty strip until "Passed 3/3" appears); sign-in laptop 9, phone 8. Things I fixed after looking: white-on-white heading in the progress card (it inherited the hero's white text), "Locked" tag showing "Open" before the padlock opens, the "Step 4 unlocked!" pill covering Steppy's head, a truncated lesson title at 390px, a 32px logo link on sign-in, the faint block pattern in the gradient. Nothing is below 8.
**Known limits:** the landing CLS rose from 0.031 to 0.047 (still "good", under 0.05): it comes from the web font arriving. On phones that have no Arial (many Androids) the stand-in font is the phone's own, so a small shift can still happen there; I could not measure Roboto here. The sample "Your Name", the caption lines and the quiz question in the demos are made-up demo text, not lesson content.

---

# Rebrand job: premium blue-and-white design

## Part 1: Colours

### 1. The blue, read from healthidentitydirectory.com with Playwright (computed styles, `/patients` page)
| Thing | Value read |
|---|---|
| "Get your Health ID" button | `linear-gradient(#5b9bf8 0%, #2a6ee6 48%, #1b54c4 100%)`, edge `#1a4fb8`, white text, weight 600 |
| Their hover blue | `#6aa6fa → #3279ef → #1e5ad0` |
| Solid brand blue ("Support chat", "Send request", links) | `#1570EF` |
| Soft brand tint | `#3b8cff1f` (12% blue) |
| Brighter blue for dark backgrounds | `#84b6ff`, hero accent `#5a9dff` |
| Focus ring | `0 0 0 4px #086dd929` |
| Headings / body / borders | `#101828` / `#475467` (also `#667085`) / `#EAECF0`, `#D0D5DD` |
| Font | Inter |
I used the flat solid blue `#1570EF` for buttons (a flat colour is cheaper to draw than their metal gradient and easier to check for contrast). Nothing was copied from their code, only the colour values.

### 2. Our palette (tokens in `frontend/src/index.css`)
| Token | Light | Dark |
|---|---|---|
| brand (main buttons, bars, rings) | #1570EF | #1F6FEB |
| brand-dark (hover) / brand-press | #125FD0 / #0F4FB0 | #1A5FCF / #174FB0 |
| link (blue TEXT) | #1156C4 | #7DB2FF |
| page / card | #FFFFFF / #FFFFFF | #0A1224 / #101A30 |
| wash (very light grey sections) | #F7F8FA | #0D162B |
| ink / muted | #101828 / #475467 | #EAF0FA / #A8B3C9 |
| line / line-dark | #EAECF0 / #D0D5DD | #22304A / #34456A |
| sky / pale (soft blues) | #DDEAFD / #EEF4FE | #14315F / #0F1D38 |
| night (deep navy for gradients) | #0A1A3F | same |
| danger tint / text (errors, warnings) | #FEF3F2 / #B42318 | #3A1717 / #FDA29B |
| ORANGE accent / ink / tint / text | #F97316 / #431407 / #FFEDD5 / #9A3412 | tint and text adjusted for dark |

### 3. Orange policy
Orange is used ONLY for: Steppy, XP (Home chip, Profile tile, "+XP" pill), streak chips, celebrations (confetti, "Badge earned", the just-unlocked padlock) and the top block of the logo (the logo shape is kept as asked). Main buttons (`btn-blue`), links, focus rings, progress bars, steps, the video player and the Play/CC buttons are blue. Errors and warnings are red (`danger-*`), never orange. `.btn-orange` was removed.

### 4. Contrast (WCAG AA, checked with a script, every text pair)
White on brand 4.57 (dark mode 4.63), link on white 6.66, muted on white 7.69, link on dark card 7.99. All text pairs pass 4.5:1. One thing I found: brand blue used AS TEXT on the dark page is only 4.03, so blue text always uses `text-link`, never `text-brand`.

### 5. Checks
Backend 89 passed; `tsc` and lint clean; build passes the speed budget (first-visit JS 138.7 KB of 170, CSS 14.3 KB of 20).
`.hero` has no background yet: Part 2 gives it the new gradient picture.

## Part 2: Fluid gradient ("liquid light")
- Three pictures painted by code (Pillow: a deep navy-to-blue base, soft glows, and wavy ribbons of light with a blurred wide glow and a thin bright core; no WebGL, no live drawing), exported as AVIF and WebP: `fluid-wide` (1280x800: 8.1 KB avif, 16.7 KB webp), `fluid-tall` (720x1200: 7.1 / 13.6 KB), `fluid-card` (640x400: 3.6 / 7.0 KB). All far under 80 KB. The painting script is a laptop-only helper in my scratch folder (not part of the app, not committed: AGENTS.md lists the only allowed files). The picture is kept deep on purpose: the brightest background is about #2A6EE6, so white text on a panel passes AA.
- CSS: `.fluid` (wide), `.fluid-tall`, `.fluid-card`, and `.hero` (the Home and Build cards) use the pictures; a very slow drift (transform only, only while on screen, off with reduce motion). Used only inside rounded panels on white pages, never behind body text on a whole page.
- Home hero card is now on the gradient, with a white progress fill and a new `.btn-light` (white button, blue text 6.7:1) because a blue button would vanish on blue. Certificate has a gradient header (kept when printed). `index.html` preloads the wide AVIF on `/` and the tall one on `/signup` laptop.
- **By hand (I did not delete files, as AGENTS.md says):** the old `frontend/public/illustrations/fluid-dark.*` and `fluid-light.*` (navy and orange) are no longer used. Delete them when you like: `git rm frontend/public/illustrations/fluid-dark.* frontend/public/illustrations/fluid-light.*`.

## Part 3: Landing page
- **Hero:** white page; a small blue label, the big headline ("Get hired." in blue), ONE sentence, two buttons ("Start learning free" = the one blue main button, "I have an account" = outline, opens the sign-in tab through `/signup?mode=in`), and below them a rounded panel of liquid-light gradient with a mock of the real Home screen (sidebar, greeting, streak and XP chips, "Continue where you left off" card, staircase with Steppy, week dots). It is drawn with HTML/CSS (`HomeMock`), so it costs no picture data; the window is cut off at the bottom edge of the panel like a product shot.
- **Five demos** (zig-zag, each in a gradient panel): watch short lessons, pass a quick check, unlock the next step, earn your certificate, and the NEW **Ask Steppy** (the question types itself using a cover that slides away in steps: transform only; three dots; then the answer with its source line). Orange was taken out of all demos except Steppy, the streak/XP chips and the "Step 4 unlocked!" celebration. Same rules as before: built only when 400 px from the screen, plays only while on screen, pauses off screen, only transform and opacity, final frame with reduce motion.
- Sections that were light blue are now very light grey (`bg-wash`); "Open now" is a blue badge; the closing call-to-action is a gradient panel with the white button.
- Browser checks (`story_checks`) now 35 of 35 pass (five panels, only the live one plays, only transform/opacity, reduce motion shows the finished Ask Steppy frame). Backend tests 89 passed, lint and tsc clean, speed budget: JS 139.5 KB of 170, CSS 14.7 KB of 20.

## Part 4: Sign in / sign up
- Laptop: gradient panel on the left (logo, floating progress card with staircase, streak and XP, Steppy's bubble, tagline), form on white on the right. Phone: a short gradient header (back, theme, logo, tagline, Steppy) above the form.
- Form: inputs are 16 px (iPhones zoom into anything smaller), 52 px tall; a **show/hide password** button (a real button, 44x44, `aria-pressed`, label "Show password" / "Hide password"); one blue main button; the hint under the password changes on the Sign in tab. Errors stay red and now carry the next step: a wrong password shows "Forgot your password? Reset it", an existing email shows "Go to sign in".
- The landing's "I have an account" and "Sign in" links open `/signup?mode=in` (the Sign in tab).
- Checks: `signin_checks` 6/6 (tab opens, toggle works, 44 px, 16 px), `auth` 19/19, `early` 8/8, `story_checks` 35/35. (My older scripts used `getByLabel('Password')`, which now also matches "Show password"; I made them exact. Real users are not affected.)

## Part 5: The new look on every screen
Screens checked with screenshots (390 and 1280, light and dark; see Part 6 for the scores): landing, sign in/up, choose track, Home, Learn, lesson (video, quiz), Ask Steppy, Build, project, opportunities, opportunity detail, certificate, portfolio, profile, downloads, admin.
- **Home / Build hero cards** sit on the gradient (white progress fill, white main button `btn-light`). The blocky stair pattern on the Build hero was removed (it fought with the gradient).
- **Profile and public Portfolio** cards got a gradient cover with the photo overlapping it (a bug found on the way: the profile cover used `deep` together with the stair pattern, and the pattern replaced the blue, so the cover showed as pale squares).
- **Certificate** has a gradient header (kept when printed), a clean white body (no pattern), and the "Certificate of completion" label moves under the logo on phones.
- **Orange cleanup:** the glow around the current staircase step is blue now; the faint orange block in the background patterns is blue now.
- **Skeletons:** the last four plain "Loading..." texts (Admin x2, Certificate, Portfolio) are skeleton shapes like the other screens.
- Already in place from earlier jobs and kept: one blue main button per screen, 8 px grid, rounded-2xl/3xl, soft layered shadows, hover lift and press-down on buttons and cards (transform only), reduce-motion respected.
- **Honest note about my tests:** my scratch test folder (outside the project) was wiped between sessions, so the old browser suites (`story_checks`, `auth`, `early`, `job2`, `cc2`, `sw`, `hls`, `rollback`) are gone. They all passed right after Part 4 (story 35/35, auth 19/19, early 8/8; the others were last run before the rebrand). I rebuilt a small harness (a test API on a throwaway database with five made-up learners, and a screenshot script) and used it for Parts 5 and 6; it checks that no screen throws an error. Backend tests 89 passed, lint and tsc clean, speed budget JS 139.3 KB of 170, CSS 14.7 KB of 20.

## Part 6: Research and self-review

### Research (inspiration only; I copied no code, text or pictures). Sources are web articles and critiques, many by third parties, so I treat the details as informed opinion.
- **Stripe** ([critique](https://anthonyhobday.com/blog/20220810), [analysis](https://webtrends.pages.dev/posts/stripe-website-design-analysis)): the gradient works because everything around it is plain; one colour centrepiece, calm text, a clear grid. A bold gradient next to weak typography looks confused. -> Our gradient only lives in rounded panels, the page around it is white with plain text; one gradient per screen area.
- **Linear** ([design refresh](https://linear.app/now/behind-the-latest-design-refresh)): "don't compete for attention you haven't earned", fewer separators, rounder edges, softer contrast, a contrast setting. -> One main button per screen, soft borders (`line`) instead of heavy ones, tinted surfaces instead of lines, large radius.
- **Apple HIG** ([design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles.md)): clarity, deference (the interface steps back for the content), depth through layering; whitespace does the hierarchy work. -> More white space around the hero, cards that rest (soft shadow) and lift on hover, only three levels of depth (page, card, pop-up).
- **Vercel Geist** ([colour](https://vercel.com/design/color)): a high-contrast accessible palette, strong typographic hierarchy, shadows and radii as "materials". -> Our AA-checked palette and one shadow scale (`shadow-card`, `shadow-lift`, `shadow-pop`).
- **Raycast** ([third-party notes](https://open-design.ai/systems/raycast/)): faint borders, glow kept to about 5% (subtle), the marketing site looks like the product, with the product UI as the content. -> The landing hero IS a picture of our real Home screen (`HomeMock`); glow only on the main button.
- **Duolingo** ([teardown](https://blakecrosley.com/guides/design/duolingo)): the mascot and a colour language (orange for streaks, yellow for XP and celebration) carry the product; critics warn against guilt-trip streaks. -> Orange now means only Steppy, streaks, XP and celebrations; Steppy cheers, and never scolds.

### Scores (1 to 10 each; hierarchy / spacing / alignment / contrast / consistency / delight; I judged from screenshots at 390 and 1280, light and dark)
Round 1 (first full set of screenshots, after Parts 1 to 4):
| Screen | Score | What I found |
|---|---|---|
| Landing, sign in/up, Home, Learn | 8 to 9 | fine; the hero buttons on the gradient needed a white button |
| Lesson (video, quiz), Ask Steppy, project, downloads, admin | 8 | calm; lesson video area is black without a video (no video in my test setup) |
| Build | **6** | a blocky stair pattern fought the gradient |
| Profile | **6** | the cover was pale orange-ish squares: the pattern replaced the blue (a real bug) |
| Certificate | **7** | pattern noise behind the name; the label wrapped next to the logo on phones |
| Portfolio | 7 | flat top card |
| Learn (current step) | 7 | an orange glow around the current step (blue now) |
Round 2 (after fixes): Build 8, Profile 9, Certificate 8, Portfolio 8, Learn 8. New findings: opportunity detail 7 (a big empty pale box when there is no flyer), certificate on phones 7 (label wrapped), the demo cards sat at the top of their panels (not centred).
Round 3 (final): opportunity detail 8 (gradient placeholder with the icon), certificate 9 (header: logo, then the label under it on phones), demos centred in their panels.
**Final scores:** every screen is 8 or more. Lowest: landing on a phone (8), because the headline wraps unevenly in dark mode ("Build / real projects."); lesson (8), judged without a real video.

### Mid-animation frames
Each demo was captured at five moments (start, 2.5 s, 4.5 s, 6.7 s, 9.5 s) at 390 dark and, earlier, 1280 light: the cursor moves and picks, the padlock opens and the step appears, the question types, the dots show and the answer fades in, the certificate name appears and the shine passes.

### Palette (final) and contrast
See Part 1 above. Every text pair passes WCAG AA (4.5:1). The gradient pictures are deep (the brightest background about #2A6EE6) so white text on a panel is at least 4.5:1; light streaks only pass behind headings, never behind small text.

### Before / after
Before = commit 5b8ac83 (navy and orange). After = now. Saved OUTSIDE the project (the project may not get new folders without your OK) in `/home/abeki/Documents/skillstair-rebrand-screenshots/`: `before/` and `after/` (one picture per screen and theme, phone on the left and laptop on the right, 18 screens x light and dark), `landing-full/` (whole landing page), `demo-frames/` (the five demos at five moments).

### Checks and limits
Backend 89 passed; lint, tsc clean; speed budget first-visit JS 139.3 KB of 170, CSS 14.7 KB of 20; `story_checks` 35/35, `signin_checks` 6/6, `auth` 19/19, `early` 8/8 (run after Part 4). After Part 5 the old browser suites no longer existed (see Part 5 note), so I re-checked with screenshots only: 18 screens x 4 views threw no page errors. I did not run the service-worker, HLS and rollback suites after the rebrand: those parts were not touched (only colours and markup changed), but please test one lesson video and the offline download once by hand.

---

# Conversational redesign job ("premium, modern, conversational")
This job replaces the earlier design prompts. Much of the colour and gradient work is already done in the rebrand job above (Health ID blue `#1570EF` read from healthidentitydirectory.com with Playwright, the liquid-light gradient pictures, the landing, sign in); this job adds typography, the voice, a real Lesson 1 preview, a founder note and more.

## Part 1: Research
Earlier notes (Stripe, Linear, Apple, Vercel, Raycast, Duolingo) are in "Part 6: Research" above. New for this job (inspiration only, nothing copied; I cannot see inside these companies, so details come from public write-ups):
- **Brilliant** ([ustwo case study](https://ustwo.com/work/brilliant), [Rive write-up](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations), [app showcase](https://screensdesign.com/showcase/brilliant-learn-by-doing)): short hands-on lessons; animation is used to give energy and feedback at the moment a learner answers; a wrong answer gets an explanation to explore, not just "wrong". The ustwo team talks about balancing fun with the focus that hard subjects need. A reviewer's complaint is a warning for us: small text that cannot be enlarged. -> Our quiz feedback explains the answer (it already does), celebrations are short, and text stays readable (16 px inputs, AA contrast).
- **Mailchimp voice and tone** ([style guide](https://styleguide.mailchimp.com/voice-and-tone/), [grammar](https://styleguide.mailchimp.com/grammar-and-mechanics/)) and **Google's error-message advice** ([set the right tone](https://developers.google.com/tech-writing/error-messages/set-tone)): voice stays the same, tone changes with the moment; plain words, active voice; say how to fix a problem instead of blaming the user; do not joke in error messages; avoid exclamation marks in failures. -> Our friendly rewrites keep warmth for celebrations and stay calm and helpful in errors (a clear next step, no jokes, no "!" in errors).

## Part 2: Colours (checked again today)
Playwright opened https://healthidentitydirectory.com/patients again (it opened fine, so no fallback blue was needed): the "Get your Health ID" button is white text on `linear-gradient(#5B9BF8 0%, #2A6EE6 48%, #1B54C4 100%)`; the blue text on the page is `rgb(21, 112, 239)` = **#1570EF**, the same blue as their solid buttons. Our tokens already use it (`--color-brand`), with hover #125FD0, pressed #0F4FB0, blue text #1156C4, soft #DDEAFD / #EEF4FE, light grey #F7F8FA, text #101828 / #475467, borders #EAECF0 / #D0D5DD; dark mode #0A1224 with #1F6FEB buttons and #7DB2FF text. Orange only for Steppy, XP, streaks, celebrations. All AA (see the rebrand Part 1 table). Nothing to change in this part.

## Part 3: Typography and spacing
- **Headlines** (`index.css`): `.display` is 32 px on a phone and 48 px on a laptop, semibold (600), line-height 1.1; screen titles (`.h1`) 28 / 32 px; `.h2` 20 / 24 px; `.h3` 18 px, all semibold. Letter-spacing for every heading is -0.02em (I set `--tracking-tight` to -0.02em, so every `tracking-tight` in the app follows it). Nothing is extra-bold any more: all 25 `font-extrabold` became semibold, and headings that were bold are semibold. Bold (700) stays only on small key bits: numbers, chips, tiny labels.
- **Subheadings:** new `.lead` class: 18 px, grey, line-height 1.5, at most 60 characters wide.
- **No orphan words:** `text-wrap: balance` on all headings, `text-wrap: pretty` on paragraphs, list items and FAQ questions (global rules at the top of `index.css`). Word pairs that belong together are glued with a non-breaking space; see the word list in Part 4 (the `glue()` helper).
- Plus Jakarta Sans is a variable font from 600 to 800, so 600 is a real weight (no fake bold). The wordmark "skillstair" is semibold now, like all headings.
- 8 px spacing is applied in the new copy (headline to subheading 12 to 16 px, subheading to buttons 28 px, sections 64 px or more apart).

## Part 4: Conversational voice
**Rules I wrote by:** talk to one learner ("you"), contractions, short sentences, plain words, a little warmth. Warmth goes into celebrations and tips; errors stay calm and say what to do next (no jokes, no "!" in errors: Mailchimp and Google's advice, see Part 1). Banned words (unlock, empower, revolutionise, seamless, leverage, cutting-edge, journey, robust, elevate): none were used in the app except "unlock", which is now gone from everything a learner reads (code comments and variable names still say `unlocked`; that is code, not copy). I also asked Steppy and the Project Coach (the AI) to talk like a friendly tutor and avoid these words (`backend/ai.py`).

**What was rewritten:** every error from `api.ts` (sign-in, network, offline, downloads, photos), every message the backend sends to the learner (34 messages in `main.py`), loading texts, empty states, quiz feedback, locked-lesson messages, sign-in messages, notices. Examples:
| Before | After |
|---|---|
| Wrong email or password. Please try again. | That email and password don't match. Try again? |
| We could not reach the server. Check your internet and try again. | Hmm, your internet dropped. Check your connection and try again. |
| Pass the previous quiz to unlock | Pass the quick check before it first |
| Unlocks after chapter 17 | Finish Lesson 17 first, then this opens. |
| This lesson is locked. Pass the quiz of X (2 of 3 right) and it opens. | Finish X first: pass its quick check (2 of 3 right), then this one opens. |
| No downloads yet | Nothing saved yet (+ "Download a lesson to watch it offline.") |
| Loading | Getting things ready... / Getting your lesson ready... |
| So close! Try again, you've got this. | So close! Have another go. You've got this. |
| Home: "One lesson a day is all it takes." | Home: "Ready for Lesson 4?" (by progress) |

Honesty note: your example "Hmm, your internet dropped. We'll try again in a moment." promises an automatic retry. The app does not retry by itself (it waits for you, and saves your progress when you're back online), so I wrote "Check your connection and try again." instead, so we never promise something we don't do.
`NOT_SET_UP` (the "GROQ_API_KEY is empty" message) stays technical on purpose: it tells you, the developer, what to fix, and a test checks it.

**Word list (one word for one thing, everywhere):**
| Use | Never use |
|---|---|
| **Continue** (carry on / next lesson) | Resume, Proceed, Next lesson |
| **Lesson** (one video + quick check); **Module** (a group of lessons); **Part** (a section inside one video) | Chapter (for lessons) |
| **Quick check** (after each lesson); **final quiz** (end of the track) | Knowledge check, Quiz (for the lesson one) |
| **Try again** / "Have another go" | Retake, Redo |
| **Mark as done** | Mark complete |
| **Sign in** / **Create account** | Log in, Register |
| **Ask Steppy** (the helper) | Guide, AI Guide, Chatbot |
| **Download** (save a lesson for offline) | Save offline, Cache |
| **Opens / opened** (a lesson becomes available) | Unlock(ed), Locked out |
| **Opportunities** | Jobs (in the tab bar), Listings |
| **Let's start** (very first time), **Continue** (after that) | Begin |
Word glue (non-breaking space): the `glue()` helper in `api.ts` keeps "Lesson 3", "Module 1", "Steppy says", "6 min", "5 hours", "3 of 41" on one line; it is used on Home and Learn and in new copy (`&nbsp;` in static text).

**Emails (by hand):** the sign-up, "confirm your email" and "reset your password" emails are written in your Supabase dashboard (Authentication > Email Templates), not in this code. Suggested words: Confirm: subject "Welcome to Skillstair. One quick tap to confirm", body "Hi! Tap the button to confirm your email and start your first lesson." Reset: subject "Let's get you back in", body "No stress, it happens. Tap the button to choose a new password. If you didn't ask for this, you can ignore this email."

## Part 5: Signature look
- The blue "liquid light" gradient (3 pictures, AVIF and WebP, under 17 KB each, code-painted, no WebGL, very slow drift) is already in place from the rebrand job (see Part 2 there). Used only inside rounded panels (landing hero and call-to-action, the sign-in panel, Home hero card, certificate header, profile and portfolio covers), never behind body text.
- **One thin, rounded line icon set:** all icons come from `lucide-react`; a CSS rule (`svg.lucide`) gives every one the same thin 1.75 stroke with round ends. The few drawn-by-hand icons (the padlock and tick in the lesson list) use the same round line style.
- **Steppy is the only illustration:** the last other picture (a man at a laptop, `illustrations/learner-laptop.svg`) leaves the landing page in Part 6 (Steppy takes its place). Empty states already use Steppy. By hand, when you like: `git rm frontend/public/illustrations/learner-laptop.svg frontend/public/illustrations/empty-feedback.svg frontend/public/illustrations/fluid-dark.* frontend/public/illustrations/fluid-light.*` (none of them are used any more; I do not delete files without your OK).

## Part 6: Landing page
- Rewrote `Welcome.tsx`: translucent top bar that gets slimmer on scroll; hero "Learn machine learning, one small step at a time." with one subheading and the two buttons; the real Home screen mock on the blue gradient; **Try a real question** (Steppy thinks, celebrates or encourages; ends with "Want more? It's free to start."); **Watch Lesson 1** (needs no account; hidden until Lesson 1 has a video); **How it works** (5 demos, step 3 is now "Move up a step"; the demo says "You moved up to Step 4!"); **What you'll learn** (the real 7 modules from `course.json`, each opens to its lessons; minutes only where they exist); **founder note** (your exact words; initials FA until you add `founder.jpg`); **FAQ** with your five answers word for word; a last call to action and a plain footer.
- Removed the old tracks, projects, sample certificate and opportunity strip sections and their helpers (`lean`, `OpportunityStrip`).
- Backend: `GET /api/public/first-lesson` plus a test proving the quiz and every other lesson still need a login. Backend tests: 90 passed. `tsc`, lint clean; build passes the speed budget (first-visit JS 143.7 KB gzip of 170, CSS about 15 KB of 20).
- Screenshots (laptop 1280 and phone 390) viewed: no overflow, no orphan words in headings.
- `AGENTS.md`: added `frontend/public/founder.jpg` to the allowed files.
- **By hand:** put your photo at `frontend/public/founder.jpg` (square, under about 60 KB). The Watch Lesson 1 box shows up once Lesson 1 has a `video_url` in `content.json` (it has one already); I could not play the real video in my test setup, so please press play once on the page.
- Honest note: `course.json` already lists every lesson's video address publicly (since the speed job), so "only Lesson 1's video is open" holds for the API, not for that file.

## Parts 7 and 8: sign in, and inside the app
- **Part 7 (sign in / sign up):** already the laptop split screen (gradient panel with the Steppy staircase card, "One skill. Three real projects. One small step at a time.", form on white) and the short gradient header on phones, with large 16 px inputs, real labels, show/hide password and friendly errors with a next step. Checked again in screenshots at 390 and 1280; the copy now matches the voice rules. No code change needed.
- **Part 8 (inside the app):**
  - Greeting by the hour in Lagos with the next lesson ("Good morning, Amina 👋 Ready for Lesson 3?"), one "Continue" on the Home card (already done in Part 4).
  - **Sounds (new, off by default):** a "Sounds" switch in Settings on Home (stored on this device only, `localStorage` key `sound`). When on, passing a quick check plays a soft two-note chime and finishing a module plays a three-note rising chime. The notes are made by the browser (Web Audio, `playChime` in `api.ts`): no sound files, no library. Never plays with "reduce motion".
  - Passing a quick check already had: Steppy celebrating in the result card, the padlock opening, confetti, a phone buzz; finishing a module already has the full-screen level-up screen with a bigger confetti burst.
  - Fixed two leftovers found by the review: the locked-lesson line in Learn ("Pass the quick check before it first" is now "Finish the lesson before this one first").

## Part 9: Self-review (two rounds)
Screens: 18 (landing, landing bottom, sign up/in, choose track, Home, Home bottom, Learn, Lesson, Build, Project, Opportunities, Opportunity detail, Ask Steppy, Certificate, Portfolio, Profile, Downloads, Admin) x phone 390 and laptop 1280 x light and dark = 72 pictures, plus mid-animation frames of the 5 demos. Checked by eye on contact sheets (I cannot run a real phone or Supabase here).

| What | Round 1 | Round 2 (after fixes) |
|---|---|---|
| Hierarchy | 8 | 9 |
| Spacing (8 px grid) | 8 | 8 |
| Alignment | 8 | 8 |
| Contrast (AA) | 9 | 9 |
| Consistency | 7 (old words "unlock"/"chapter" still on Build and Learn) | 9 |
| Delight | 8 | 8 |
| Tone of voice | 7 (same leftovers, an awkward locked line) | 9 |

- Round 1 found: the Build cards still said "Unlocks after chapter 17" (that was my test server running old code, restarted, and now reads "Finish Lesson 17 first, then this opens."), and the awkward line in Learn (fixed).
- Round 2: nothing below 8. A script (`orphans`) measured every heading on the landing page at 390 and 1280: no heading ends with a lone word.
- Speed budget: first-visit JS 139.0 KB of 170, CSS 14.8 KB of 20. Backend tests: 90 passed. `tsc` and lint clean.
- Limits, said plainly: I cannot play a real lesson video here (test lessons have none), I cannot send a real email, and my test server is not Supabase. The older browser test suites no longer exist, so the checks are the screenshots above, the backend tests and the build.
- Pictures saved outside the project: `/home/abeki/Documents/skillstair-conversational-screenshots/` (`before/` = end of the rebrand job, `after/`, `after-sheets/`, `animation-frames/`).

## Founder note removed (Faridat's request)
- Deleted the founder note section (`FounderNote` and its place on the page) from `Welcome.tsx`, and the `frontend/public/founder.jpg` line from the allowed files in `AGENTS.md`. No `founder.jpg` file was ever added. The earlier log lines above that mention it are history; ignore the "add founder.jpg" instruction.
- Re-checked all 9 parts against the prompt after the request to finish them. Found only one real gap: my first landing screenshot was taken while my test server still ran old code, so "Watch Lesson 1" had not shown up. After a restart I saw it on laptop and phone (light and dark): the video box, the "Like what you see?" card and the free-account button all work. Banned-word search over screen text: clean (only code comments and internal names such as `unlock_text` remain). Steppy already hops when his mood changes, which covers "Steppy jumps" on a passed quick check.

## Tighter landing header and spacing (Faridat's feedback)
- Measured the old page first: hero headline 48/32 px, headline to subheading 16 px, subheading to buttons 28 px, top bar 64 px, section padding 96/64 px.
- Now: hero headline 44 px laptop / 30 px phone (`.display`), headline to subheading 12 px, subheading to buttons 24 px, top bar 56 px (48 px once you scroll), section padding 80/48 px, gap between a section title and its content 16/24 px smaller, and the title-to-subheading gap 8 px. Buttons stay at least 44 px tall.
- Note: I could not find the earlier message where this was asked, so I read it as the hero headline, its subheading and the top bar. If you meant a different header, tell me which screen.

## Landing page adjustments (colour rule, Watch Lesson 1 poster, real learner path, no "What you'll learn")

**Research (inspiration only, nothing copied).** A web search turned up YouTube's own help page on video previews (a short muted preview plays when you hover a thumbnail, taken from the first half of the video, and the custom thumbnail shows when it is not playing), Brightcove's write-up of muted looping previews that start as tiles enter the viewport, and a Cloudinary tutorial (muted, play on hover, reset when leaving). The search did NOT find anything specific about Netflix or Coursera, so I make no claims about them; what I know about them is general (large poster image with title and length, play button in the middle). -> Our card has a designed poster (title, length, big play button), and a short silent loop only while it is on screen.
Sources: https://support.google.com/youtube/answer/7074781, https://www.brightcove.com/blog/preview-before-you-play-animated-thumbnails-drive-faster-smarter-video-engagement, https://cloudinary.com/blog/create-a-video-thumbnail-with-a-preview-on-hover-in-nextjs

**The real learner path (read from the code: `Lesson.tsx`, `main.py`, `Build.tsx`, `Portfolio.tsx`, `certificate_status`).**
1. **Lesson page:** a short video (captions if the lesson has them). The "Finish this lesson" box needs the video watched to the end, then "Mark as done".
2. **Quick check:** opens when the video ends. 3 questions, 2 right to pass (retry as often as you like). The first pass opens the next lesson (the staircase climbs, Steppy celebrates; finishing a module gives the level-up screen).
3. **Practice:** also opens when the video ends: the lesson's practice task as a checklist (ticks are saved on the device).
4. **Build:** after certain lessons the 3 projects open (Project 1 after lesson 17, Project 2 after 24, Project 3 = the capstone after 34 in the current content). Each has a milestone list and the AI Project Coach, then a review score. Finished modules add skills to the portfolio. `Portfolio.tsx` is the portfolio page with a public-link switch and a "Download CV" button (it prints the page). There is no separate CV builder.
5. **Certificate:** needs 80% of the lessons done, the final quiz at 60% and the capstone at 70% (`certificate_status`). The certificate has an ID anyone can check (`/api/verify`).
Ask Steppy is not a step: it is a separate tab you can use at any time.

**What changed**
- "How it works" now follows that order: 1 Watch a short lesson, 2 Pass the quick check (2 of 3, the next lesson opens, the staircase climbs, Steppy cheers; one step with one demo), 3 Practise what you learned (checklist demo), 4 Build your portfolio and CV (portfolio demo, with a small grey "Coming soon" tag next to "CV" in the title and inside the demo; as you asked, the CV is shown as not built yet, even though the Portfolio page has a "Download CV" print button), 5 Earn your certificate (last). Ask Steppy is a small side note below the steps ("Stuck? Ask Steppy anytime.") with its animated demo. Zig-zag and animated mockups kept; the old standalone quiz demo was removed (its CSS too).
- "Watch Lesson 1" is never blank any more: designed poster card, plus the optional silent loop described in CODE_GUIDE.md. `/api/public/first-lesson` now also returns `video_url_low` (the 360p copy; public like the rest of that endpoint). Today Lesson 1 has no `video_url_low` in `content.json`, so the loop stays off until you add one with `prepare_video.py`; the poster card works either way. I tested the loop rules with a faked answer: it appears normally, and not with Data saver on, with "reduce motion" on, or with no small video. I could not play the real R2 video here.
- Removed the "What you'll learn" section, its nav links (top bar and footer) and the helper `usePublicCourse` in `api.ts`.
- Wording leftover fixed in Lesson and Learn: locked lessons now say "Finish the lesson above first".

**Orange check (whole landing page and app).** Orange now appears only on: Steppy himself, the logo's top block, XP chips, streak chips, the "You moved up to Step 4!" cheer, the "+XP" and "Badge earned" celebration pieces, the confetti, and the short "just opened" padlock glow in the lesson list. I found no orange on buttons, links, headings or big areas, so I changed nothing. The "just opened" padlock (`Lesson.tsx`, shows for a couple of seconds after you pass a check) is the only borderline one: I kept it because it is a "you did it" moment; if you want it blue, it is one class (`text-accent-text` -> `text-link`).
- The 90/8/2 split: white and neutrals dominate; blue is the buttons, links and the gradient panels; orange is tiny. The landing has many large blue gradient panels (hero, five demos, call to action); you asked me to keep the design, so I did not shrink them.

Checks: backend 90 passed, `tsc` and lint clean, build passes the speed budget (JS 139.8 KB of 170, CSS 15.1 KB of 20). Screenshots: `/home/abeki/Documents/skillstair-landing-adjustments-screenshots/` (`before/` and `after/`, whole landing page, 390 and 1280, light and dark).

## Opportunities section and realistic demos on the landing page

**What changed**
- New section right after "How it works": "Then, take your next step." with the one-line description, "Available anytime in the app.", a gradient panel with a mock of the REAL Opportunities screen (search bar, filter chips All / Jobs / Internships / Grants / Events, 2-3 cards) and the button "Explore opportunities" (sign-up page, or the Opportunities page when logged in). Nav links `#opportunities` added in the top bar and footer.
- The cards come from `GET /api/public/opportunities` (the real, admin-added, checked list). When the list is empty the section shows 3 clearly generic cards labelled "Example" (organisation "Example organisation", "No deadline", no link) and the note "These are examples. Real, checked opportunities show up here as we add them." No company names, deadlines or links are invented.
- All demos were rebuilt as JS timelines (`useClock`, `Pointer`, `Frame`, `Demo`) instead of CSS keyframes (the old `dm-*` CSS is deleted). The "You" pointer follows a curved, eased path, pauses, then presses (the button shows its real hover and press look). Ask Steppy types with uneven speed and a blinking caret and streams the answer word by word, like the real app. Each demo lasts 9-10.5 s, holds the end for about 2 s, then loops. With "reduce motion" the finished picture is shown, with no movement.
- The frame (`Frame`) now wraps each demo in the real app's own bars: phone = top bar (logo, moon, avatar) + bottom tab bar (Home, Learn, Build, Opportunities, Steppy); lesson demos = the real lesson top bar ("< Lesson 1 of 41", moon, "5%" pill) and the real "Previous / Continue" bar; wide frames (the Opportunities panel at laptop width) show the real sidebar.
- Real content only: real Lesson 1/2/3 titles and lengths, the real quick-check questions and options, real module name, the real practice task, the three real project titles, "Your Name" as the learner.

**Two small additions to the data (please know about them)**
1. `/api/public/sample-question` now also returns `demo_answers` (the right option number for each of the 3 questions of the ONE free sample lesson), so the quiz demo can answer like a learner and the "You got 3 of 3" banner is true. Every other lesson's answers stay protected. Test added.
2. `frontend/public/course.json` now has `projects` (position, title, capstone) per track, written by `backend/seed.py` (changed). I did NOT run `seed.py` (it writes to your database): I patched `course.json` by hand with the same data from `content.json` and recomputed its version the same way (it reproduced the old version first). Next time you run `seed.py` it will write the same thing.

**Side-by-side check (mock | real app screen).** Pictures: `/home/abeki/Documents/skillstair-landing-demos-screenshots/` (`phone-390-light`, `phone-390-dark`, `laptop-1280-light`: `pairN.png`, N = 0 Watch, 1 Quick check, 2 Practice, 3 Build, 4 Certificate, 5 Ask Steppy, 6 Opportunities). Fixed after the first pair: missing top bar and tab bar, frame too short, lesson bar missing. What still differs, on purpose or because I cannot do better here:
- Lesson video: the real lesson uses the browser's own video player (dark box, native controls, "CC" pill). The mock shows a designed blue poster with controls, because I cannot play your R2 video here; a real video starts with its first frame.
- State-dependent bits (the "Done" chip, "How this lesson works" row, "Continue" being blue) follow the learner's progress; the mock shows the first-time state (Continue is grey).
- Certificate date is shown as `YYYY-MM-DD` and the ID as `SKL-XXXXXXXX`, because a real one belongs to a real learner. Avatar initials come from "Your Name".
- Ask Steppy is shown as the chat panel without app bars; on a phone the real one is a full page with the tab bar.
- The dark-mode moon icon in the mock stays a moon (the real one turns into a sun).
- At 1280 px the step demos sit in half a column, so their browser frame is narrow and shows the app's phone layout (as a real narrow browser window does); the wide Opportunities panel shows the sidebar layout.
- The CV is "Coming soon" as you asked, although the Portfolio page has a "Download CV" print button.

Checks: backend 90 passed, `tsc` and lint clean, build passes the speed budget, no horizontal overflow at 390 and 1280 and no console errors (also with reduce-motion).

## First deployment prep: Cloudflare (website) + Render (backend)

**1. Safety check.** Searched the whole git history (67 commits): the only env files ever committed are the two `.env.example` files (no values in them). No key shapes found in any commit (Supabase JWTs, Groq `gsk_` keys, DB passwords inside URLs, private keys, AWS-style keys, R2 storage links): 0 hits. So no secret was ever committed. `.gitignore` already had `.env`, `node_modules/`, `venv/`, `backend/venv/`, `captions-venv/`, `/hls-output/`, `/videos/`; `frontend/.gitignore` covers `.env.local` (`*.local`). I added `.env.*` (with `!.env.example`) to the root `.gitignore` so `.env.local`, `.env.production` and the like are ignored in every folder. I did not open any `.env` file.

**2. Backend.** `requirements.txt` pinned to the versions the tests pass with (fastapi 0.168.4, uvicorn 0.58.0, sqlalchemy 2.1.10, psycopg[binary] 3.3.10, pydantic-settings 2.16.4, pyjwt[crypto] 2.15.1, httpx 0.29.0, pytest 9.2.0; `pip check` clean). CORS now reads `ALLOWED_ORIGINS` (comma-separated; spaces and a trailing slash ignored; `read_allowed_origins` in `main.py`); the old `FRONTEND_URL` setting is gone (a leftover `FRONTEND_URL` in your own `backend/.env` is ignored; the default `http://localhost:5173` still works locally). Preflight answers are remembered 2 hours (`max_age=7200`). `/api/health` already needed no login and shows no secret (test added). `render.yaml`: region frankfurt, plan free, rootDir backend, health check `/api/health`, `ALLOWED_ORIGINS` instead of `FRONTEND_URL`. I started the app with the exact Render command (`uvicorn main:app --host 0.0.0.0 --port $PORT`) on a throwaway database: `/api/health` answered, and a preflight from the listed website got `access-control-allow-origin` + `authorization` allowed.

**3. Frontend.** `api.ts`: the backend address is `VITE_API_URL` (slash at the end removed); with no value, live builds use the same address and local work uses `http://localhost:8000`. `frontend/vercel.json` removed (as you allowed; only one test and some docs used it). Its cache rules moved to `frontend/public/_headers` (same rules). Cloudflare joins the values of every matching rule, so a narrower rule first removes the first rule's `Cache-Control` (`! Cache-Control`) and sets its own; the test `test_cloudflare_headers_cache_rules` replays this logic for 11 addresses. The `/api/...` rules are not needed: the backend sets its own Cache-Control. **No `_redirects` file on purpose:** Cloudflare's docs say redirects are applied even when a real file matches, so a catch-all `/* /index.html 200` could serve index.html instead of the JavaScript files. Cloudflare Pages already opens `index.html` for any address that is not a file when the site has no `404.html` (a test checks that none exists). Build: `npm run build` in `frontend`, output `dist`; `dist` contains `_headers`, `sw.js` (stamped), `course.json`. Checked a build with `VITE_API_URL` set: the address is in the code.

**4.** `DEPLOY.md` written (variable names only). README settings table and "Put it live" section, `CODE_GUIDE.md` and the file list in `AGENTS.md` updated (Vercel words replaced).

**5. Checks.** Backend 93 passed, `tsc` and lint clean, build passes the speed budget (JS 146.9 KB of 170, CSS 14.4 KB of 20).

**Not verified (I cannot run Cloudflare or Render from here):** how Cloudflare applies `_headers` (follows its documentation), Python 3.13.5 on Render (I only have Python 3.14 here; `render.yaml` asks for 3.13.5), and the first real cold start of the free Render plan.

## Deployment: the real domain (skillstair.app)
- Website at `https://skillstair.app` (`www` redirects to it), backend at `https://api.skillstair.app` on Render.
- `api.ts`: a live build with no `VITE_API_URL` now uses `https://api.skillstair.app` (before: the same address as the website). Local work still uses `http://localhost:8000`; an EMPTY `VITE_API_URL=` still means "same address" (my test server needs that, because it forwards `/api` itself). `index.html` gets a `preconnect` to `api.skillstair.app`.
- `render.yaml`: `ALLOWED_ORIGINS` is now a plain value (`https://skillstair.app,https://www.skillstair.app`; it is not a secret). Test `test_render_yaml_origins` reads it back through `read_allowed_origins`.
- `DEPLOY.md` rewritten around the domain: Render custom domain `api.skillstair.app` + the CNAME to add in Cloudflare (name `api`, target = the `onrender.com` address Render shows, DNS only), Cloudflare Pages custom domains for `skillstair.app` and `www.skillstair.app`, a Redirect Rule for `www` -> main (301, keep path and query), Supabase Site URL / Redirect URLs, R2 CORS.
- Not checked (cannot reach these services from here): Render's exact CNAME target and verification, the Cloudflare dashboard wording, the redirect-rule expression.

## Fix: app routes gave 404 (the website is a Worker with static assets, not Pages)
- Cause: a Worker with static assets only serves real files unless it is told to open `index.html` for other addresses. (`_redirects` cannot do it: Workers do not support the rewrite rule an SPA needs.)
- Added `frontend/wrangler.jsonc`: `name: "skillstair"`, `compatibility_date: "2026-12-28"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, no `main` (no Worker code). Format taken from Cloudflare's Workers static-assets docs (SPA page, React + Vite guide). Real files (JS, CSS, fonts, `course.json`, `sw.js`) are still sent as they are; only an address that is not a file gets `index.html` with status 200.
- `_headers`: per Cloudflare's Workers docs it is read from the assets folder (`dist`) and applied to static-asset responses, with the same rules as Pages (all matching rules apply in file order; `! Header` detaches). The SPA fallback comes from the assets layer, not from Worker code, so I expect the rules (the `/*` no-cache) to apply to it too, but the docs do not say so in so many words. The test of the header rules is unchanged and passes.
- NOT tested here: I tried `npx wrangler` to run the Worker locally, but its download did not finish (no/slow network), so I did not run it. Added `test_wrangler_config_is_a_single_page_app` (name, `./dist`, SPA setting, date format, no `_redirects`, no `404.html`).
- `DEPLOY.md` Step 3 rewritten for Workers: root directory `frontend`, build command `npm run build`, deploy command `npx wrangler deploy` (non-production: `npx wrangler versions upload`), the `VITE_*` and `NODE_VERSION` go in the BUILD variables (Settings > Build), custom domains under Settings > Domains & Routes. `AGENTS.md`, `CODE_GUIDE.md`, `README.md` updated.
- Checks: backend 95 passed, `tsc` and lint clean, build passes the budget (JS 146.9 KB of 170, CSS 14.4 KB of 20).

# Certificate, verification, landing preview and mobile polish (big job, in parts)

## Part 1: Research (inspiration only, nothing copied)
Honest note first: my searches found little about the exact look of the Coursera, Google, edX, Microsoft, IBM and Udacity certificates (the pages are mostly marketing or help text), so I only write down what the sources actually say. The visual design below is therefore my own, built from the common patterns.

**What the sources say**
- **Verification is what makes a certificate feel real.** Coursera: the verification code goes on `coursera.org/verify/<code>` and that address is printed in the lower right-hand corner of the certificate, so anyone can validate it ([Coursera blog, anatomy of a verified certificate](https://blog.coursera.org/the-anatomy-of-a-verified-certificate-shareable)). edX: each verified certificate has a unique, authenticating URL and ID ([edX verified certificate](https://www.edx.org/verified-certificate)). Google Cloud and IBM use Credly badges: the badge is linked to data hosted by the issuer, which is more reliable than paper ([Google Cloud Skills Boost, Credly badges](https://support.google.com/qwiklabs/answer/14779166)). Typical verification pages show the holder's name, the course, the issue date and a status ([a university example](https://help.edgh.washington.edu/portal/en/kb/articles/how-can-my-digital-certificate-be-verified-by-third-parties)). Nothing else about the person.
- **Security printing is layered**: guilloche (fine interlocking wave lines that are hard to copy), a central rosette, microtext that is personalised per document, a unique serial number (sometimes with a check digit), a seal or hologram, and an online or QR check ([Joh. Enschede diploma whitepaper](https://www.joh-enschede.nl/wp-content/uploads/2024/11/Whitepaper-Diploma-Support_EN_v4.pdf), [UK regulation, annex on fine guilloche patterns](https://legislation.gov.uk/eur/2009/1071/annex/II/data.xht), [Johns Hopkins added a QR watermark to diplomas in 2024](https://registrar.jhu.edu/?p=2591), [Certifier on QR + unique ID](https://certifier.io/blog/verifiable-degrees)). A QR code is only as strong as the page behind it.
- **LinkedIn "Add to profile"** is a plain link: `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=...&organizationName=...&issueYear=...&issueMonth=...&certUrl=...` ([LinkedIn help](https://www.linkedin.com/help/linkedin/answer/53128), [addtoprofile.linkedin.com](https://addtoprofile.linkedin.com)). A `certId` field is used by many builders but I found no official page naming it, so I add it and say so.

**What I take from it (my own design)**
- Layout: landscape A4, centred and symmetrical, one clear title, the learner's name as the biggest thing, a short sentence, then a quiet footer row: QR, seal, signature.
- Typography: a classic engraved-style serif for the title and the sentence (Cormorant Garamond), a formal script for the name (Pinyon Script), small sans capitals (Inter) for labels and the ID. Both new fonts are free (SIL Open Font Licence).
- Paper feel: warm cream, a very faint fibre texture, thin gold rules. Colour: deep Skillstair blue for the guilloche and text; muted gold only for the seal, rules and corner ornaments (gold is allowed on the certificate only).
- Security patterns we can really do in code: a guilloche border of interlocking waves, a faint rosette watermark, microtext on the border that repeats the certificate's own ID, a random hard-to-guess ID, and a QR to the public verify page.
- Verification page: shows only name, track and date plus "Verified by Skillstair"; an unknown ID gets a plain "We couldn't find this certificate".
- Honest limit: a screen or a PDF can never be as tamper-proof as printed security paper. The strength here is the online check, so the verify page is the part that must stay trustworthy.

**Mobile research (Part 6), what I take from it**
- iOS Safari zooms into inputs under 16px; the fix is 16px inputs, never `user-scalable=no` ([Mozilla bug thread](https://bugzilla.mozilla.org/show_bug.cgi?id=1467525), [OpenReplay mobile papercuts](https://blog.openreplay.com/5-mobile-web-papercuts-fixes/)).
- Touch targets 44px or more (Apple 44pt, Android 48dp), made bigger with padding, not margin ([Chrome form-factor guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/user-experience/form-factor-adaptation), [WCAG target size](https://w3c.github.io/wcag21/understanding/target-size.html)).
- Safe areas: `viewport-fit=cover` (already in `index.html`) plus `env(safe-area-inset-bottom)` on anything fixed to the bottom ([guide](https://dev.to/ohugonnot/mobile-css-consistency-all-best-practices-in-2026-4l5l)).
- Navigation: a bottom tab bar suits 3 to 5 top-level places, and the same bar becomes a sidebar on wide screens, as in Linear's mobile redesign ([Linear](https://linear.app/blog/linear-liquid-glass), [Duolingo core tabs](https://blog.duolingo.com/core-tabs-redesign), [UXPin patterns](https://www.uxpin.com/studio/blog/mobile-navigation-patterns-pros-and-cons/)). We already do that. I found no usable write-up for Notion's mobile web, and no source on bottom sheets, so those parts come from general practice, not from a source.

## Part 3: Verification
- New IDs look like `SKL-7K3M-9QXD-4T2P`: 12 symbols from a 32-symbol alphabet without look-alikes (no 0, 1, I, O), taken from Python's secure random generator (`secrets.choice`) = 60 bits, checked for duplicates. Old 8-symbol IDs still verify. (Before: 32 bits.)
- `/api/verify/<id>` (public, no login) returns only `valid`, `name`, `track` and `date`. It accepts any letter case and spaces around the ID; an unknown, odd or very long ID gives 404 "We couldn't find this certificate. Check the ID and try again."
- A certificate is not issued while the learner's profile name is empty (a friendly message asks for it), so a nameless certificate can never exist.
- The page `/verify/<id>` (no login, no app bars): a "Verified by Skillstair, This certificate is real" card with name, track, date and ID, then the certificate itself and "Save as PDF"; for an unknown ID, "We couldn't find this certificate" with a button home. It says plainly that only name, track and date are shown.
- Tests added: valid ID in any case and with spaces (exact keys, no leak of the learner's goal, hours, id or email), 5 kinds of bad ID (typo, well-formed but unknown, 300 characters, odd characters, SQL-looking text), ID format, 200 IDs all different, "name needed". Backend: 97 passed.
- I did NOT add a rate limit on the verify route: behind Render's proxy every visitor shares one address, so a per-address limit would block real people; 60 random bits already make counting through IDs pointless.

## Part 2 and 4: the certificate and what a learner can do with it
- **Design** (all in `Certificate.tsx`, drawn by code): A4 landscape (1123 x 794 units), cream paper with faint fibres, a guilloche border of 5 interlocking waves on each side, corner rosettes, a faint rosette watermark (spirograph curves), microtext on the border that repeats the certificate's own ID, gold fan ornaments in the corners, a gold-and-navy seal with the stair logo, the title in Cormorant Garamond, the name and the signature in Pinyon Script, a QR code, the ID and the verify address. Gold only appears on the certificate. The paper stays cream in dark mode.
- **No signature.svg exists**, so the signature "Faridat Akindele" is drawn in the script font (if you add `frontend/public/signature.svg` later, tell me and I will use it).
- **Fonts:** 3 files for Cormorant Garamond/Pinyon Script (about 120 KB in total, only fetched when a certificate is drawn), plus the Latin-extended piece of Pinyon Script. Limit: Pinyon Script has no glyphs for letters like "ọ" and "ẹ" (Yoruba dot-below letters); the browser draws just those letters in the next font. "ṣ" is covered.
- **QR code:** no QR library is allowed, so I wrote a small encoder (byte mode, error correction M, versions 1 to 6, up to 106 characters). I tested it by decoding its output with OpenCV for 9 texts across all 6 versions (1, 22, 41, 48, 61, 84, 100, 106 bytes and an accented text): all read back exactly. The real certificate on screen also decodes to its verify link.
- **Download PDF:** no PDF library is allowed, so the button uses the browser's print window ("Save as PDF"). That makes a real vector PDF, one A4 landscape page, with the fonts embedded, exactly like the screen. I pressed the real button in a test (with the print call stubbed) and made the PDF from the phone size in dark mode: 1 page, A4 landscape, the file is named after the certificate (title "Skillstair certificate <ID> <name>"). The page size is added only while printing, so the portfolio CV keeps its own page. Honest limit: on iPhones "Save as PDF" is under Share in the print preview; I could not test real iOS Safari here.
- **Copy verify link** (with a fallback for browsers without clipboard access) and **Add to LinkedIn** (LinkedIn's own add-certification link with name = "<track>: Certificate of Completion", organisation Skillstair, month and year, certificate address and ID). I tested the copied text and the link text. LinkedIn's official page lists `name`, `organizationName`, `issueYear`, `issueMonth`, `certUrl`; the `certId` field is used by many tools but not named on LinkedIn's page, so if LinkedIn ignores it, the ID is still inside the certificate address.

## Part 5: Landing page certificate preview + scroll reveal
- Step 5 "Earn your certificate" now shows the SAME certificate drawing as the real page (`CertificateSheet`), with a "Type your name" box. Empty = "Your Name"; at most 40 characters; plain text only (control characters and `<` `>` are removed, spaces are squeezed). The name shows live in the script font and shrinks to fit when it is long (tested with 40 characters). A "Sample" chip sits on the card, the picture carries a faint SAMPLE mark, the ID says SAMPLE and its QR code leads to `skillstair.app` (not to a certificate). Nothing is saved or sent: it is all React state. The line "Yours comes with a link anyone can check." sits under the box.
- Steppy cheers (celebrates, and the line says "Nice, <first name>!") about a second after the visitor stops typing, for about two seconds.
- The certificate drawing is loaded only when the visitor is within 500 px of it (lazy chunk about 7.5 KB gzip, plus its fonts), so the first-visit JavaScript only grew from 146.9 to 147.4 KB (budget 170).
- The old animated certificate demo was removed.
- Scroll reveal (`ScrollWords`) on exactly two headlines: "Earn your certificate" and the final "Ready for your first step? It's free to start." Words go from light (22% opacity) to full colour one after another as the headline climbs the screen. Only opacity changes, the scroll listener is on only while the headline is on screen and runs once per frame. With "reduce motion" on, the words are in full colour at once. I measured the opacity of the three words at 3 scroll positions: 0.22 then 1.00 as it climbs. A note: while a word is still faded its contrast is lower than 4.5:1; it ends in full colour, and the text is real text for screen readers.

### Part 6 and 7: phones and laptops, then the self-review

**How I tested.** A Playwright script (kept OUTSIDE the project, in `skillstair-certificate-mobile-screenshots/e2e/audit.mjs`, because Playwright is not an approved library) opens 21 screens at 320, 360, 375, 390, 414, 768, 1024, 1280 and 1440 px, light (all widths) and dark (320, 390, 768, 1024, 1280, 1440). It FAILS if: the page scrolls sideways, anything is cut off at the right edge, a tap target on a phone is under 44 px, two tap targets overlap, text is under 16 px or an input under 16 px on a phone, the tab bar or floating button covers content, or the console shows an error. `land.mjs` checks phones held sideways (844x390, 667x375, 740x360, 915x412) on the lesson, Home, Learn and certificate screens. It ran on the real backend code with a throwaway database; no real data and no `.env` was touched.

**Result.** First run found 4 kinds of problems; all fixed; final runs: 189 page-by-width jobs (light) and 126 (dark) = 0 issues; sideways phones = no page wider than the screen.

**Fixes, per screen**
- Every screen on phones: small body text (`text-sm`, 13/14/15 px paragraphs, list items) is now 16 px under 768 px (one CSS rule in `index.css`; labels, eyebrows and uppercase tags keep their small size).
- Every screen: logo links are 44 px tall (`min-h-11`).
- Landing: the header no longer overflows at 320 px ("Sign in" hides below 360 px; "Start free" stays).
- Home: the Data saver and Sounds switches have a 44 px tap area (the drawn switch is unchanged).
- Laptop (App): the "Ask Steppy" floating button no longer covers the last content (more bottom padding); the profile name and the dark-mode button no longer overlap in the sidebar.
- Lesson: each practice step is one big tap target (the whole row is the label, at least 44 px). In landscape on a phone the video is sized to fit between the top bar and the Previous/Continue bar and is centred. The "Parts" menu is capped to 55% of the screen height.
- Sign up, Profile: name fields capitalise words; the email field does not auto-capitalise or spell-check. The keyboard types were already right (email, url, number, date, search).
- Keyboard: viewport meta `interactive-widget=resizes-content` (Android Chrome shrinks the page above the keyboard, so inputs and the main button stay visible) and `scroll-padding-bottom: 7rem` so a focused field is never left under the tab bar.
- Certificate (private and public pages): on phones a line says "Pinch the certificate to zoom in, or turn your phone sideways." Pinch-zoom is allowed (no `user-scalable=no`).

**Self-review scores (1 to 10), two rounds** (screenshots in `skillstair-certificate-mobile-screenshots/pairs`, before on the left, after on the right)
- Certificate authenticity: 9 (guilloche, rosette, seal, QR, microtext, real script name; honest limit: no hand signature image, Pinyon Script has no dot-below "ọ/ẹ").
- Mobile usability / layout / polish at 390 px: landing 9/9/9, sign in and sign up 9/9/9, choose track 9/9/9, Home 9/9/9, Learn 9/9/9, lesson 9/9/8 (tool labels are small), Ask Steppy 9/9/9, Build 9/9/9, project 9/9/9, Opportunities 9/9/9, opportunity detail 9/9/9, certificate 9/9/9, verify 9/9/9, portfolio 9/9/9, profile 9/9/9, downloads 9/9/9, admin 8/8/8.
- Laptop at 1280 and 1440: 9 on all screens. Nothing under 8, so round 2 only re-checked the certificate page and the audit (0 issues).

**Limits (said honestly).** The test lessons have no real video, so I could not open the video "Quality" menu or play a real file; I checked its CSS (full width on phones) and the layout in landscape. The keyboard behaviour was not tested on a real phone (a desktop browser cannot show a keyboard). "Save as PDF" on iPhone was not tested. Tests: backend 97 passed, lint and tsc clean, build passes the speed budget (first-visit JS about 147 KB gzip of 170).

### Certificate signature
- The signature "Faridat Akindele" is now written in Herr Von Muellerhoff (SIL Open Font Licence, one file: `frontend/public/fonts/herr-von-muellerhoff-latin.woff2`, 17 KB, Latin only), dark blue pen ink `#14307A`, tilted 4 degrees, on the signature line above "FARIDAT AKINDELE / Founder, Skillstair". `AGENTS.md` font line updated. `signature.svg` is still ignored.
- Checked: on screen at 1280, and the PDF (1 page A4 landscape, the font is embedded). The font loads only when a certificate is on screen.

## Sign in with a code, new track picker, coming-soon tracks (three jobs)

### Job 3 and Job 2 (done first, because job 1 needs Supabase settings): the track picker and "Notify me"

**What changed**
- `backend/database.py`: new table `TrackInterest` (`track_interest`): user id, track id, time. One row for each learner and track (a UNIQUE rule in the database, plus a check in the code, so two quick taps never save twice).
- `backend/main.py`:
  - `GET /api/tracks` now also gives, for every track: `lessons` (how many lessons), `minutes` (total lesson time) and `projects` (the project titles). `minutes` is 0 (left out on the card) unless EVERY lesson of the track has a length: today only 8 of the 41 Machine Learning lessons have `duration_min` in `content.json`, so a total would be untrue ("51 min" for 41 lessons).
  - `POST /api/tracks/{id}/notify` (signed-in learners): 404 for an unknown track, 400 for a track that is already open, saves once (the second tap answers `already: true`).
  - `GET /api/me` now includes `notify_tracks` (the tracks I asked about).
  - `GET /api/admin/interest` (admins only): the count for each coming-soon track, biggest first.
- `backend/migrations/003_track_interest.sql`: the same table as SQL. You do NOT have to run it (the backend makes the table itself at start); it is there if you want the table before restarting.
- `frontend/src/screens/ChooseTrack.tsx`: left-aligned heading "What do you want to learn first?"; the open track is one rich card (picture tile, "Recommended for beginners" tag, one-line description, lessons, time when known, level, the three projects you will build, the device line), blue border and a tick when chosen, lift on hover, small press effect; coming-soon tracks are calmer cards with a "Coming soon" tag that stay tappable and open a sheet (bottom sheet on phones, card in the middle on laptops). The Continue button is stuck to the bottom on phones and sits under the cards on laptops. "Recommended for beginners" goes to the first open track whose `level` starts with "Beginner" (from our data, not invented).
- The sheet only says what we know: the track's `summary` if it has one, else a plain line that we have not shared what it covers yet. No dates. Button "Notify me when it's ready" saves, then shows "We'll let you know!"; the card then says "You asked us to tell you." and it stays after a reload.
- `frontend/src/screens/Admin.tsx`: new "Track interest" tab with the count for each coming-soon track.
- Tests (`backend/test_main.py`): the track list's real details; the total time only when every lesson has a length; notify saves once, is shown in `/api/me`, refuses open and unknown tracks, needs a login; admin counts (learners counted once, only admins). Backend: 101 passed.

**Checked in a real browser** (throwaway database, not your data): the sheet opens, saves, shows the thank-you, closes with Escape, and the "You asked us to tell you" line is still there after a reload; phone and laptop, light and dark; 0 console errors. Phone/laptop audit (8 widths, light and dark, picker + Admin + Home + Profile): 0 issues.

**Self-review (1 to 10)**: picker at 390 px: layout 9, mobile usability 9, polish 9; at 1280: 9, 9, 9; the sheet: 9; Admin "Track interest": 8.

**Things you can fill in** (in `content.json`, never invented by me): for each coming-soon track add `summary` (this is what "What you will learn" shows), and `level` and `device` if you want them shown; for Machine Learning add `duration_min` to every lesson to show the total time on the card.

### Job 1: sign up and sign in with a 6-digit email code

**Research (inspiration only; nothing copied).** I searched the web and read the result summaries; I did not open the product screens themselves, and several pages I wanted (Duolingo, Brilliant, Coursera course pickers) did not come up, so those two lines are what I know generally and are marked as such.
- Supabase's own docs ([Passwordless email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless), [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates)): the SAME call (`signInWithOtp`) sends a link or a code; the email template decides. `{{ .Token }}` in the template = a code, `{{ .ConfirmationURL }}` = a link. A new user gets the "Confirm sign up" template, a returning one the "Magic Link" template, so both need `{{ .Token }}`. Codes last 1 hour by default and a new one can be asked for once every 60 seconds. One third-party tutorial says new projects may default to 8 digits, so the length must be checked in the dashboard (6 is what the app needs).
- Code boxes ([web.dev SMS OTP form](https://web.dev/articles/sms-otp-form), [Twilio's OTP input guide](https://www.twilio.com/en-us/blog/developers/best-practices/otp-input-forms-html), [UX4G OTP input](https://ux4g.gov.in/components/otp-input)): the browser's guide prefers ONE input and warns that six boxes can break autofill and pasting; the government design system prefers separate boxes for a fixed length. The agreed middle: if you use boxes, put `autocomplete="one-time-code"` on the FIRST box, use a text input with a numeric keyboard (`inputmode="numeric"`), make paste spread the digits over all boxes, auto-advance, and check the code by itself when the last digit arrives. I did all of these (you asked for six boxes).
- Slack and Notion ([Slack: sign in](https://slack.com/help/articles/212681477), [Notion: log in](https://notion.com/help/log-in-and-out)): both offer "email me a code" as a normal way in, next to other ways, and neither forces a password. That is why password sign-in stays as a second choice here.
- Course pickers ([Codecademy Go flow](https://www.lazyweb.com/canvas/flows/codeacademy-go/get-course-recommendations), [Skilljar layouts](https://support.skilljar.com/hc/en-us/articles/18668674554643)): big selectable cards with a clear chosen state, one step at a time. In general (from what I know, not from the pages I read) Duolingo and Brilliant show a picture for each course and a plain chosen state, and Coursera shows the facts that help to decide (level, length). I could not find how any of them handle "coming soon", so that part is my own design: keep the card visible, tag it, and let the learner say "tell me".

**What I chose, and why**
- **Sign up** = name + email, then the code. There is no password to make. Why: no password to forget, and the code proves the email is real.
- **Sign in** = email, then the code. **Password sign-in is kept** as "Made your account with a password? Use it", because accounts made before this change have passwords and they still work. The reset-password email is unchanged. The old password sign-up is gone (nothing uses it).
- A returning learner who taps "Sign up" with an email that already exists is simply signed in by the code (Supabase does that itself; no second account is made).
- Sign-in for an email with no account says "We couldn't find an account with that email." and offers "Create an account with this email". (This tells a stranger that an email has an account; the old sign-up message already did, and Supabase does too.)
- After the code: a learner with no track goes to Choose a track; everyone else goes to Home (or the page they came for).

**Files**
- `frontend/src/api.ts`: `sendCode`, `checkCode`, the settings (`CODE_LENGTH` 6, `CODE_MINUTES` 10, `RESEND_SECONDS` 60, `MAX_CODES` 5) and `CodeProblem` (wrong, expired, wait, noaccount, offline). It calls Supabase's `/otp` and `/verify` with `fetch`, like the rest of the login code (no new library). `signUp` (password) was removed.
- `frontend/src/screens/SignUp.tsx`: the six boxes (`CodeBoxes`), the code step, the countdown and the two forms.
- `docs/email-templates/` (`README.md`, `confirm-signup.html`, `magic-link.html`): what to paste in Supabase, with subjects.
- `README.md`, `DEPLOY.md`, `AGENTS.md` updated.

**Honest limits**
- Supabase answers "wrong code" and "expired code" with the SAME words. The app says "expired" only when more than 10 minutes have passed since it sent the code (so Supabase's "Email OTP Expiration" must be 600 seconds). A wrong code typed after 10 minutes is also called "expired" and a new code is sent; that is harmless.
- "Resend limit": the app allows 5 codes in one visit and the 60-second wait; Supabase has its own limits too (an answer 429 is shown as "Please wait N seconds before asking for another code.").
- Supabase's built-in email sender only sends a few emails an hour. You MUST set up SMTP before real learners sign in (steps in `docs/email-templates/README.md`).

**Tests.** The project has no browser-test library (and I may not add one without asking), and the code check talks straight from the browser to Supabase, not through our backend, so these are not pytest tests. I wrote them as a Playwright script outside the project (`skillstair-certificate-mobile-screenshots/e2e/otp.mjs`) that fakes Supabase inside the browser (nothing is sent, nothing real is touched) and runs on the real built app: 27 checks, all pass: code accepted (signed in, new learner goes to Choose a track), wrong code (message, boxes cleared, cursor back, no new code sent, right code then works), expired code (11 minutes later: the message and a new code sent by itself), resend (disabled and counting down from 60, enabled after 60 s, stops after 5 codes with a friendly note, Supabase's 429 explained), paste into any box, letters ignored, Backspace, autocomplete and numeric keyboard on the first box, no account, sign-in does not create an account, returning learner goes Home, and password sign-in (wrong and right password) still works. Backend: 101 pytest tests pass (the Notify tests are from jobs 2 and 3).

**Self-review (1 to 10)**: sign up / sign in / code screen at 390 px: layout 9, mobile usability 9, polish 9; at 1280 px: 9, 9, 9. The six boxes are 44 px wide at 320 px and 56 px from 360 px up. Audit (9 widths, light and dark, sign up, sign in, choose track): 0 issues.


### Job: designed thumbnails for every lesson video

**Research (inspiration only; nothing copied).** I searched the web and read result summaries. I could NOT find usable pages for Mercor Academy or for MasterClass's and Coursera's own lecture-thumbnail rules (their lesson pages sit behind sign-in, and what search returned was marketing text), so I do not claim to know how those two draw theirs. What the sources I could read agree on:
- **Size and shape:** 16:9, 1280 x 720 (YouTube's own help; Udemy's course image is also 16:9, 750 x 422 at least, from its instructor help centre and community posts). We draw 1280 x 720.
- **Test it small:** check a thumbnail at the size of a list row (about 120 x 68 px). Text that cannot be read there should not be on the small version (so our small version has no words, only the picture and the play disc).
- **One template for a whole course:** courses that look the same lesson after lesson feel professional and are easy to scan (Udemy and Coursera instructors' advice; MasterClass is known for one calm, consistent look per class, from brand notes I could only read second-hand).
- **Contrast and calm:** big, plain, high-contrast text; few elements; one accent colour (we use orange for one ribbon tip only).
- **One thing I did differently from the advice:** some guides say the thumbnail words should add to the title, not repeat it. The lesson page already has the title in text above the video, but the landing page, Home and shared links do not, so the thumbnail shows the title (you asked for it).
- Sources: techsmith.com/blog/youtube-thumbnail-sizes, vidiq.com/blog/post/youtube-thumbnail-tips, support.udemy.com/hc/articles/229232347, capcut's tutorial-thumbnail guide, coursera.org's "why YouTube graphics matter" lecture, madegooddesigns.com (an unofficial MasterClass brand homage).

**What I built**
- `LessonThumb` (in `frontend/src/screens/Welcome.tsx`, exported like Logo and Fluid): white card with a soft blue glow, our own ribbons, "Module 2 · Lesson 3" on top, the title (balanced, `glue()` stops lonely last words; the size steps down for long titles so they always fit), the length and the Skillstair logo at the bottom, and a round navy play button (64 px or more on a phone, grows on hover and focus). `size="small"` has no words (for lesson-list rows). `soon` shows a "Video coming soon" pill instead of the play button. All words come from the lesson data (content.json -> database/course.json): nothing is typed per lesson.
- **The ribbons are drawn in code.** Each ribbon is a curve cut into many thin slices (80 on the big thumbnail, 14 on the small one). A slice gets lighter when the ribbon faces us and darker blue when it shows its back, which gives the 3D twist. The curve points are nudged by a seeded random number made from the MODULE number, so every lesson of a module has the same ribbons and each module's ribbons are a little different. Only the very last part of one ribbon is orange (the tip). The thumbnail is always white (also in dark mode, like the certificate), with fixed colours so the words never turn pale in dark mode.
- **Lesson page** (`Lesson.tsx`): the `<video>` has `preload="none"` and NO address until the thumbnail is pressed. After the press the thumbnail shows a spinner, the video gets its address and plays, and the thumbnail fades out when the first picture plays. If the browser refuses to play by itself, the thumbnail stays and a second press plays. Back 10 s, Forward 10 s, chapters and Steppy's "Jump to 3:20" also start the video from the right second. The CC button and the caption file appear once the video plays. For a stream (HLS) nothing, not even the playlist, is fetched before the press.
- **Landing "Watch Lesson 1"** (`Welcome.tsx` `TryLesson`) uses the same thumbnail. The old silent 6-second preview loop was REMOVED: it downloaded video before any press, which you asked me to stop.
- **Home "Continue" card** (`Home.tsx`) uses the same thumbnail; pressing it opens the lesson and starts the video (`Link state={{ play: true }}`; the flag is cleared straight away so a reload does not try to autoplay).
- **Lesson list** (`Lesson.tsx` `LessonRow`): the small thumbnail replaces the little play square. Locked lessons are greyed; the current one has a blue ring.
- **I also removed** the old "start loading the next lesson's video" trick (speed job), because it fetched video bytes before a press. The next lesson's WORDS are still prefetched, so switching lessons is still instant. The cost: the next video now starts after the press (the thumbnail's spinner covers the wait).
- **Backend** (`main.py`): lessons now carry `module_number` and `lesson_number` (modules counted in order, lessons inside the module) and `code`, in `/api/learn`, `/api/chapters/{id}` and `/api/public/first-lesson`. `learn.next` also has `duration_min`. `api.ts` `placeholderFor` fills the same fields so an early placeholder page has them.
- **Posters** (`tools/make_posters.py`, new, laptop-only, listed in AGENTS.md): serves `frontend/dist`, opens the hidden page `/poster/<lesson code>` (`PosterPage` in `Welcome.tsx`, same drawing as the thumbnail) in headless Chrome, and turns the picture into a WebP under 40 KB with ffmpeg (about 24 to 27 KB each, 41 files, 1.1 MB). It skips posters that did not change (fingerprint of title, numbers, length AND the design file), explains what is missing (Chrome, ffmpeg, a built website) and never deletes anything. `seed.py` runs it after writing course.json, and never stops because of it. The posters are used in the video's `poster` attribute (the browser's own first picture) and in the link preview tags of `index.html`.
- **Why WebP only (not AVIF):** the `poster` attribute and the robots that make link previews (WhatsApp, LinkedIn, X) do not all read AVIF. WebP is read by all of them and is already under 40 KB.
- `_headers`: `/posters/*` is cached for a day (+ a week while refreshing).

**Honest limits**
- **Link previews are the same for every page.** WhatsApp, LinkedIn and X read the page's HTML without running JavaScript, and a lesson page is a private screen of a one-page app, so the preview of ANY Skillstair link shows the default title and the poster of Lesson 1 (`og:` tags in `index.html`). A different preview for every lesson needs a small Cloudflare Worker that adds the tags per address. That is a new file and a new piece of setup, so I did NOT add it without your OK. The posters are ready for it (`https://skillstair.app/posters/<code>.webp`).
- I could not run seed.py (it writes to your database), so its poster step was tested by calling the function directly (`test_seed_poster_step_never_stops_the_seed`) and by running `tools/make_posters.py` itself.
- The download-size label still sends a tiny HEAD request for the video address (no video bytes) when a lesson page opens.

**Checks.** Backend 106 tests pass (4 new: numbering, skip-unchanged, missing tools, the seed step; the first-lesson test was updated). `npx tsc -b`, `npm run lint` clean. Build passes the speed budget: first-visit JS 149.5 KB of 170 KB, CSS 15.7 KB of 20 KB (gzip). A Playwright script (kept outside the project) made 60 checks at 390 and 1280, light and dark, with videos.skillstair.app blocked: no GET to the video host before the press (lessons 1 and 5), the press gives the video its address (lesson page and landing), a Home link with "play" starts it, the flag is cleared, the poster attribute is set, the play button is 64 px or more, no sideways scroll, no page errors, and a coming-soon lesson (lessons 3 and 23) shows the pill and no video address. The phone/laptop audit of landing, Home and two lesson pages (320, 390, 768, 1280, light and dark) found nothing new (one console line, a CORS message for the HEAD size request from localhost).

**Self-review (1 to 10)**, lessons 1 (short title), 5 (49 letters), 3 and 23 (50 letters, the longest):
- Ribbons and overall look: 8. Smooth, twisted and on-brand; at 390 px the ribbons are a bit big for the card, but they never touch the words.
- Title fit: 9. Balanced on 2 lines (3 for the longest), never cut off, never a lonely word.
- Play button: 9. 64 px or more at 390 px, 90 px at 1280 px, clear spinner while loading.
- Dark mode: 9 (it is the same white card; after a first round where the words went pale in dark mode, the colours are now fixed).
- Small thumbnails in the lesson list: 8. Recognisable as the same family; no words by design.
- Landing, Home and lesson page: 9, 9, 9.
Round one found: faceted ribbons, the duration label sitting on a dark ribbon, a pale peach tip, pale words in dark mode, and the CC button sitting on the thumbnail while loading. All fixed, then re-checked.


### Job: clear "Sign up" and "Sign in" with an email check on our backend

**What the learner sees (email + 6-digit code, both tabs kept)**
- **Sign up with an email that already has a confirmed account:** a friendly card, "You already have a Skillstair account. This email is already signed up. Want to sign in instead?", with **[Sign in]** (same email, sends a sign-in code at once, `create_user: false`) and **Use a different email** (back to the form, email cleared, cursor in it).
- **Sign in with an email that has no account:** "We couldn't find an account with this email. Check for typos, or create a new account." with **[Create account]** (Sign up tab, email kept, cursor in Full name) and **Try another email** (email kept so a typo can be fixed, cursor in it). No code is sent.
- **Account made but never confirmed** (on either tab): a new code is sent at once with the note "Looks like you started signing up before. We've sent you a new code so you can pick up where you left off." (On the Sign in tab this is sent as a sign-up code without a name; Supabase keeps the name from the first try.)
- **After the code:** a NEW account goes to onboarding (Choose a track, as before). An EXISTING account goes to Home with a small message "Welcome back, Amina!" (shown once; the flag in the link is cleaned straight away, so a reload does not repeat it). A returning learner who still has no track goes to Choose a track, not Home. Password sign-in also says "Welcome back" (an existing account by definition).
- **Too many tries:** "Too many tries. Wait a minute, then try again." (over the hour limit: "...try again in about N minutes").

**How the check works (backend, `main.py`)**
- New route `POST /api/auth/email-status` with `{ "email": ... }`. It answers ONE thing about ONE email: `{"status": "confirmed" | "unconfirmed" | "none" | "unknown"}`. Nothing else about the account (no name, no id) is returned, and there is no route that lists users.
- `account_status()` reads Supabase's own `auth.users` table (`email_confirmed_at is not null`, email compared in lower case) through our existing database login. It needs no new key and no new library. If that lookup cannot be made (for example SQLite in tests, or a database user without access to the `auth` schema), the answer is `unknown`, and the screens then simply send the code, like before ("fail open": the check is a help for the learner, not a lock, so a broken check never stops anyone signing in).
- **Rate limit:** `seconds_to_wait()`: 5 asks a minute and 30 an hour, for each IP address AND for each email (`EMAIL_ASK_LIMITS`). The 6th ask gets HTTP 429 with `Retry-After`. A refused ask is not written down, so waiting always works. It is kept in the server's memory: a restart forgets it, and with more than one server each has its own count (Render's free plan runs one).
- **IP address:** `client_ip()` uses the END of `X-Forwarded-For` (the address Render itself saw); the first part is written by the caller and can be faked. If a proxy such as Cloudflare is ever put in front of the API (today `api.skillstair.app` is "DNS only"), that line must be changed, or everybody would share one address.
- The website (`api.ts` `emailStatus`) calls it with a plain `fetch` (no login yet). No network answer or any error = `unknown`.

**Files:** `backend/main.py` (route, limiter, lookup), `backend/test_main.py` (9 new tests), `frontend/src/api.ts` (`emailStatus`), `frontend/src/screens/SignUp.tsx` (`startWithCode`, the two cards, `signInInstead`, `createInstead`, `tryAnotherEmail`, `asSignup` / `hadAccount`), `frontend/src/screens/Home.tsx` (the "Welcome back" message), `CODE_GUIDE.md`, `DEPLOY.md`.

**Honest limits**
- **This check tells a stranger whether an email has an account** (that is what you asked for, and Supabase's "Sign up" reveals the same in other ways). The rate limit (5 a minute, 30 an hour per IP and per email) is what stops someone walking down a list of emails; it does not make it impossible.
- I cannot see your Supabase project, so I could not test the `auth.users` query against the real database. It is tested on SQLite with a small copy of the table (same column names). If your database user cannot read `auth.users`, every answer is `unknown` and the app behaves like before (no cards). To check, run in the Supabase SQL editor: `select email_confirmed_at is not null from auth.users limit 1;`. The backend runs as the same database user as `DATABASE_URL`.
- The "unconfirmed" case only exists while Supabase's **Confirm email** is ON (it is, for the 6-digit code flow).

**Tests.** Backend: 115 tests pass (9 new: the three answers, the SQL itself on a SQLite copy of `auth.users`, the fall-back to `unknown`, bad emails refused, 5-a-minute limit per email, per IP, the minute and hour windows, refused asks not extending the wait, X-Forwarded-For cannot be faked, nothing else is leaked). Browser: a 32-check Playwright script (kept outside the project, Supabase and the email-status answer faked in the browser, the rest the real app and real backend) covers every card and button above, the code that is sent each time (`create_user` true or false, with or without a name), onboarding vs Home with "Welcome back, Amina!", the rate-limit message, the failing check (code still sent), and the "no account" answer from Supabase when the check failed (same card). It also checks no sideways scroll and 44 px buttons at 320, 390 and 1280, light and dark. `tsc`, lint and the build (speed budget 149.6 of 170 KB) pass.

**Self-review (1 to 10)**: cards at 390 px: clarity 9, tap targets 9, polish 9; at 1280 px: 9, 9, 9; dark mode 9; rate-limit message 8 (it does not show a countdown, only the words).


### Job A: professional sign up and sign in (email + password, a 6-digit sign-up code, Continue with Google)

**A0. Research (inspiration only; nothing copied).** I searched the web and read the result summaries. **I could not open the sign-up pages of Duolingo, edX, Khan Academy or Notion themselves** (they sit behind scripts and the search tool only returned summaries), so I do not claim to know their exact layout. What I could learn:
- **Udemy** ([help article](https://support.udemy.com/hc/articles/229231087)): sign-up offers Google, Facebook and Apple as buttons next to the email form, and a 6-digit emailed code is one of its ways in. It asks for only a few details. Its help page says Google sign-up can fail when third-party cookies are blocked (a reason for our clear "Google sign-in was cancelled / failed" card with a way back).
- **Coursera** ([design critique](https://ixd.prattsi.org/2021/09/design-critique-coursera-web-version/)): two ways in on one page, typing an email and password or linking Google, Facebook or Apple. A [registration analysis](https://blog.poool.fr/4-e-learning-registration-and-subscription-journeys-analyzed) calls Coursera's page less focused than Udemy's.
- **Khan Academy** (a [guide](https://www.itechguides.com/?p=333909) summary): a name and an email, then a six-digit code.
- **General guidance** ([web.dev: sign-up form best practices](https://web.dev/sign-up-form-best-practices/)): use `autocomplete="new-password"` on sign-up, link a Google sign-in and an email sign-up of the same person so there are no duplicate accounts, keep the form short.
- **Google's rules for the button** ([Sign in with Google branding guidelines](https://developers.google.com/identity/branding-guidelines)): white fill, a 1 px grey line (#747775), text #1F1F1F, the four-colour "G" unchanged on white, the words "Sign in with Google", "Sign up with Google" or "Continue with Google", and the button at least as prominent as other options. Google's font is Google Sans Medium; Skillstair only ships Inter and Plus Jakarta Sans (an approved-fonts rule), so the button uses Inter semibold. That is the one deviation.
- **Supabase** ([Identity Linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [sign-up with an existing email](https://supabase.com/docs/reference/swift/v3/auth-signup)): a Google sign-in is linked to an existing user with the same email; unconfirmed identities of that user are removed when linking; signing up with an email that is already registered returns a pretend user with an EMPTY `identities` list and sends no email (so nobody can find out which emails exist).

**What I chose (order, wording and design)**: one screen with two tabs, Google first (it is the quickest way and Google asks it to be at least as visible as other options), an "or" line, then the form. Sign up asks name, email and password with a live strength bar and words (not colour alone). Sign in shows email and password at once, with "Forgot your password?" right under the password. One sentence for a wrong email OR password, never saying which. Typo hint ("Did you mean ada@gmail.com?") with a one-tap fix. The layout is unchanged: gradient panel on a laptop, short gradient header on a phone.

**What the learner sees**
- **Sign up:** name, email, password (8+ characters) -> `POST /auth/v1/signup` with `data.full_name` -> Supabase emails the code -> six boxes -> `POST /verify` with `type: "signup"` -> signed in -> **Choose a track** (onboarding). **Resend code** = `POST /resend` with `type: "signup"` after a 60 second countdown (at most 5 per visit). A wrong code says so; a code older than 1 hour is "expired" and a new one is sent at once.
- **Fake user** (`identities` is empty): no waiting for a code. A card says "You may already have an account. Try signing in or resetting your password." with **[Sign in]** (email kept, cursor in Password) and **[Reset password]** (email kept).
- **Sign in:** `POST /token?grant_type=password`. A code is never sent to a confirmed account. Wrong email or password: "That email and password don't match. Try again or reset your password." with a Reset button. If Supabase says "Email not confirmed" (right password, sign-up never finished), the app sends a new sign-up code and opens the six boxes with "Looks like you didn't finish signing up. We've sent you a new code."
- **Forgot password:** sends the reset email (`/recover`, link back to `/signup`). The link opens a clean "Choose a new password" page (no tabs, no Google). A reset link that is old shows the reset form with "That link is old or was already used...".
- **Continue with Google:** the page goes to Supabase `/authorize?provider=google` and comes back to `/signup` with the login in the address. While it finishes the screen says "Signing you in...". A NEW account goes to Choose a track; an existing account goes to Home with "Welcome back, [first name]!". If the person says no at Google: "Google sign-in was cancelled" (card with the Google button again and "Use my email instead"); any other problem: "We couldn't sign you in with Google". The address is cleaned afterwards.
- **Their Google name and photo:** a new profile takes `full_name`/`name` and `avatar_url`/`picture` from the login (the photo only if it is an https address). An existing profile only fills an EMPTY name, and an empty photo only in the 5 minutes after a Google sign-in, so a photo the learner removed does not come back.
- **Same email used with a password AND Google:** see "Honest limits".
- **Already signed in** and opening /signup -> Home (or the page they wanted). **Session over**: a refused renewal or a 401 from our backend signs out and sends the learner to Sign in with "You've been signed out for safety. Sign in again.", and after signing in they are back on the same page.
- **Every button** ignores a second tap while its request is running. **Network problem**: "Hmm, your internet dropped. Check your connection and try again." **Supabase rate limit** (429): "Too many tries. Please wait a minute, then try again."
- **Emails** are trimmed and lower-cased before they are sent. **Terms and Privacy Policy**: the line "By signing up, you agree to our Terms and Privacy Policy." is there, but **Skillstair has no Terms or Privacy pages**, and I will not make up legal text. `LEGAL_LINKS` in `api.ts` is empty, so the two words are bold but not links. When you have the pages, write their addresses there.
- **Passwords** are typed into the form and sent only to Supabase over HTTPS. They are never sent to our backend, never written to a log, a database column or localStorage by our code (only Supabase's login tokens are kept, as before).

**Removed:** the old "email me a code" sign-in, the "Use it" password switch, and (from the previous job) `POST /api/auth/email-status` with its rate limiter and tests: with a password, Supabase itself tells us everything we need, so that route would only have been a way to look up whether an email exists. `friendly()` and `sendCode()` are gone from `api.ts`. As you asked, there is no handling for old code-only accounts or old magic links.

**Files:** `frontend/src/api.ts` (`signUp`, `resendCode`, `checkCode`, `signIn`, `googleSignIn`, `googleReturn`, `returnProblem`, `finishReturn`, `suggestEmail`, `signedOutForSafety`, `hasLogin`, `LEGAL_LINKS`, `AuthProblem`), `frontend/src/screens/SignUp.tsx` (rewritten around `GoogleButton`, `strengthOf`, `once`, `doSignUp`, `doSignIn`, `arrive`), `frontend/src/screens/Home.tsx` (the Welcome back message, from the earlier job), `backend/main.py` (`identity_of`, `just_signed_in_with_google`, `current_user`), `backend/test_main.py`, `backend/migrations/004_fresh_start.sql` (new, listed in AGENTS.md), `docs/email-templates/README.md`, `confirm-signup.html` (1 hour), `DEPLOY.md` (Step 5, Step 5b Google, "Start fresh"), `README.md`.

**Tests.** Backend: 108 pass (2 new for the Google name and photo; the email-status tests were removed with the route). Browser: a 64-check Playwright script kept OUTSIDE the project (the project has no browser-test library and I may not add one without asking). Supabase is faked in the browser, including a pretend Google round trip (a 302 back to /signup with the login in the address, and the "cancelled" and "failed" answers); the app and the backend code are real. It checks: sign up (field order, autocomplete, 16 px inputs, strength words, a short password refused, a double tap sends ONE request, the exact request body, six boxes, wrong code, 60 second resend countdown, `/resend` with type signup, right code -> Choose a track), the fake user card and both its buttons, the typo hint, Supabase rate limit and offline on both forms, sign in (no code, wrong password message, right password -> Home with "Welcome back"), the unconfirmed account, forgot password and `/recover`, the reset link page and saving the new password, an old reset link, Google (new, existing, cancelled, failed), already signed in -> Home, expired session -> note -> back on the same page, and no sideways scroll and 44 px controls at 320, 390 and 1280 px, light and dark. All pass. Lint, tsc and the build pass (speed budget 150.0 of 170 KB).

**Honest limits**
- **I cannot test Google, the emails or Supabase's linking against your real project.** Google needs your Google Cloud client and Supabase settings (DEPLOY.md Step 5b). What I know about linking comes from Supabase's documentation; please test it once: sign up with email + password and the code, sign out, press Continue with Google with the same email, and check the same progress shows.
- If the reset-password link or sign-up email never arrives, it is almost always SMTP (README of the email templates).
- The email check from the last job is gone, so **an attacker can no longer ask our backend whether an email exists**; Supabase's sign-up and sign-in answers are the only place left, and they are built not to say.

**A6. Fresh start.** Our tables have **no link to `auth.users`** (every `user_id` points at `profiles`, which is only filled by the app). So deleting users in Supabase does NOT clean `profiles`, progress, quiz attempts, XP, goals, notify-me requests, certificates, saved opportunities or chat history, and the photos in the `avatars` bucket stay too. I wrote `backend/migrations/004_fresh_start.sql` (explained line by line inside; it runs in one step, deletes only learner tables, and never touches lessons, quizzes, projects, tracks or opportunities) and the steps in `DEPLOY.md` ("Start fresh"). I did NOT run it.

**Self-review (1 to 10)**: sign up and sign in at 390 px: layout 9, tap targets 9, clarity of messages 9, polish 9; at 1280 px: 9, 9, 9, 9; dark mode 9; the Google button keeps Google's fixed white style in dark mode (as their rules ask) so it stands out: 8.


### Job B: the complete admin area (/admin)

**B0. What the old admin already had** (built on, nothing thrown away): Opportunities (list, add and edit form with preview, publish/unpublish, flyer upload with a 5 MB limit), Project reviews (read the work, score 0 to 100) and Track interest (counts per coming-soon track), a sidebar on a laptop and a row of buttons at the top of a phone, and a redirect to Home for non-admins. The backend already had `admin_user` (is_admin checked on the server; "View as learner" turns it off).

**B0. Research (inspiration only; nothing copied).** I searched the web; I could NOT open the logged-in admin screens of Teachable, Thinkific, Stripe, Linear or Coursera for Partners (they need an account), so I only know what their help pages and design write-ups say:
- **Teachable and Thinkific** ([Teachable users help](https://support.teachable.com/en/articles/11682398-users), [Thinkific user table](https://support.thinkific.com/hc/articles/360030370254)): a left sidebar of areas, and the people list is a filterable table you open into one person. The sources disagree on Teachable's exact menu path, so I copied only the idea: one "Learners" area, a searchable table, open a learner for details. Teachable's "Preview as Student" matches our existing "View as learner".
- **Linear** ([Linear design refresh](https://linear.app/now/behind-the-latest-design-refresh)): navigation should recede so the work stays in focus, with less visual noise and more hierarchy. I kept the sidebar quiet (one soft highlight for the current page, no decoration).
- **Stripe** (only third-party write-ups, not Stripe's own docs): tables as the main interface, drill-down that does not lose your place, brand colour only for the main action and the current page, colour only when it means something. I used this for the Learners and Content tables, the single blue main button per page, and red only for problems.
- **Coursera for Partners** ([administrator guide, Massachusetts copy](https://www.mass.gov/doc/dcs-info-14-569a-coursera-administrator-guide/download)): a learner list that can be filtered and sorted, with enrollments and completions per person, and summary numbers on top. I used the same shape: numbers first (Dashboard), then the person list with progress.

**What I built** (all in `frontend/src/screens/Admin.tsx`, no new files; `backend/main.py`, `backend/database.py`)
- **B1 security.** Every `/api/admin/*` route and `/api/health/speed` uses `Depends(admin_user)`, so the SERVER checks `is_admin` on every request: a learner gets 403, a signed-out visitor 401, even if they type the address or call the API by hand. The page also sends non-admins to Home, but that is only for looks. **Test:** `test_every_admin_route_is_blocked_for_learners_and_visitors` builds the list of routes from the app itself (a new admin route that forgets its check fails the test) and tries every one as a learner and as a visitor. Every admin change (add, edit, publish, delete an opportunity, flyer, project score, announcements, pause/allow, make/remove admin) writes a row in `admin_activity` (who, what, about what, when) in the SAME database step as the change, shown on the Activity page. The log never holds learner messages or passwords.
- **Pages:** Dashboard (learners, new today and in 7 days, active today, lessons completed, certificates, quick-check pass rate, 14-day charts of sign-ups and lessons, "where learners stop"); Opportunities (search, status and type filters, tags, Scholarship type, Expired badge, delete with a confirm box, flyer limit shown and checked before sending); Learners (search by name or email, progress, XP, streak, certificate, pause/allow, make/remove admin); Content status (every lesson: ready or coming soon, video, captions, HLS, thumbnail, quick check); Notify me (counts and the list of learners per track); Announcements (text up to 300 letters, optional https link, start and end date; learners see it on Home and can dismiss it for good); Certificates (look up an ID); Ask Steppy (questions a day, how often the hourly limit was hit, never the questions); Activity; and the old Project reviews.
- **Rules:** you cannot pause yourself; the last working admin cannot be paused or demoted; a paused account cannot be made admin. A paused learner gets 403 "This account has been paused" from every private route immediately (`current_user`), and the server also asks Supabase to block the login (`PUT /auth/v1/admin/users/{id}` with `ban_duration`, using the service-role key already used for flyers; if that call fails the app still blocks them and the screen says so).
- **Opportunities that expired** are hidden from learners (that already worked in `visible_opportunities`) and show "Expired" in admin. Nothing was invented: no opportunity, deadline or link was added by me.
- **Emails.** Our tables do not hold emails (only Supabase's `auth.users` does). `emails_of()` reads them with a plain SQL query on our database login; if that is not allowed, the Learners page still works with names and says "search works on names only". I could not test this against your real Supabase.
- **Design.** Sidebar on a laptop; on a phone a top bar, a bottom bar (Dashboard, Opportunities, Learners, All pages) and an "All pages" sheet that slides up. Tables become one card per row on a phone (each value has its own label). Steppy empty states, confirm dialogs (focus on Cancel, Escape cancels, Tab stays inside). Charts are plain boxes with the numbers also read to screen readers.
- **Home banner:** the `Announcements` function in `Home.tsx`; it never delays Home and shows nothing if it fails.
- **New tables and columns** (the backend adds them by itself at start-up; `backend/migrations/005_admin.sql` shows the same by hand): `profiles.disabled`, `opportunities.tags`, `admin_activity`, `announcements`, `announcement_dismissals`, `ai_limit_hits`. `004_fresh_start.sql` now also clears `ai_limit_hits`.

**Tests.** Backend 122 pass (14 new: the every-route test, logging, tags/expired/delete, paused account, pause and admin rules, learner search and detail, no-email fallback, dashboard numbers, content status, announcements dates and dismissals, certificate lookup, Ask Steppy numbers without messages, limit-hit logging, Notify me list). Browser (kept outside the project): `adminflow.mjs` 32 checks (learner sent home and 403 on 11 admin addresses, signed-out, search, pause with confirm, Escape, paused learner gets 403, no pause button on yourself, filters, delete, create with cleaned tags, announcement made, seen and dismissed for good, certificate lookup, activity, phone sheet) all pass; the width/size audit passes at 320, 390, 768 and 1280, light and dark (no sideways scroll, text 16 px on phones, controls 44 px). tsc, lint and the build pass (speed budget 150.3 of 170 KB; the admin page is its own lazy chunk, 13.5 KB gzip).

**Honest limits:** the pause call to Supabase, the `auth.users` email lookup and the service-role key could not be tested against your real project (the screen says plainly when Supabase could not be told). "Active today" counts people who finished a lesson, took a quick check or asked Steppy today (time zone: the server's). The `ai_limit_hits` table starts empty, so the limit chart is empty until the first limit is reached after this update. Quick-check pass rate is counted from attempts that have a lesson.

**Self-review (1 to 10):** security 9 (server checks, tested on every route; not tested against real Supabase), dashboard clarity 8, tables on phone 9, empty states 9, confirm boxes 9, laptop layout 9, dark mode 9.

## Navy & Sunset rebrand (second rebrand; replaces the blue #1570EF palette)

**Parts and commits:** Parts 1-2 (tokens, gradient pictures, thumbnail design) `b08639a`; Part 3 (sign up / sign in look) next commit; Part 4-5 (every other screen, emails, docs, check) the commit after it. Nothing was pushed or deployed.

**How it was done.** The old token NAMES were kept in `frontend/src/index.css` so no layout had to change; only their VALUES changed. `brand` = Burnt Orange (anything with white text), `accent` = Sunset Orange (progress bars, rings, dots; never behind white text), `link` = Burnt Orange text, `night` = Deep Navy, `midnight` = Midnight Blue, `page` = Cream, `wash`/`pale` = Mist, `sky` = Peach, `accent-text` = Rust, new `hint` (#64748B), `focus` (#EA580C), `gold` (#C9973C). Class `btn-blue` became `btn-main`; token `onblue` became `onnavy`.

**Final tokens.** Light: ink #0B1533, muted #475467, hint #64748B (cream/white only), page #FAFAF8, card #FFFFFF, wash/pale #F1F3F8, soft #E9EDF5, line #E2E6EF, line-dark #CBD2E0, brand #C2410C (hover #9A3412), accent #F97316, accent-tint #FFEDD5, accent-text #9A3412, focus #EA580C, gold #C9973C, danger #B42318 on #FEF3F2, midnight #1B2B5C. Dark: page #0B1220, card #131C33, ink #E7ECF7, muted and hint #A3AEC6, line #26314F, line-dark #3A4870, brand #C2410C, link #FB923C, focus #FB923C, accent-tint #3A2414, accent-text #FDBA74, danger text #FDA29B on #3A1717.

**Blue replaced:** every token value; hard-coded colours in Welcome.tsx (thumbnail ribbons, poster page, landing demo), Lesson.tsx (module badge, confetti, level-up overlay), Home.tsx (theme preview), Certificate.tsx (navy and gold), Steppy.tsx (blocks now navy), `api.ts` and `index.html` (theme-color, background), the CSS stair patterns, `favicon.svg`, two illustrations, the two email templates, the fluid pictures and all 41 lesson posters. A scan of source, public files and docs for the old blue family finds none. What is left on purpose: navy/mist colours (#1B2B5C, #2A3B7A, #24397A and similar), the faint blue glow in the fluid pictures (asked for), and Google's official "G" colours in SignUp.tsx (Google's branding rules require them).

**Contrast.** `contrast_audit.mjs` read the real computed colours of 29 screens x 4 variants (116 loads): 9 failing pairs, none real (landing demo text on a gradient the script cannot read; "Back 10s", "Previous", "about this moment" are disabled controls and exempt). Key pairs: white on #C2410C 5.18; burnt link on cream 4.96; rust on peach 6.38; #64748B on white 4.76 and cream 4.55; #FB923C on #0B1220 8.27; #EA580C focus ring on cream 3.41. Adjusted from your brief: #64748B is NOT used on Mist (4.29 fails); the focus ring is #EA580C because #F97316 is only 2.68 on cream; the level-up overlay is navy, not burnt orange (#E7ECF7 on #C2410C is 4.37); text on Peach uses Rust, not Burnt Orange (4.52); dark `line-dark` #3A4870 and light `soft` #E9EDF5 are my additions.

**Checks.** Backend 122 passed; tsc, oxlint and build clean; speed budget 150.0 of 170 KB JS, 16.7 of 20 KB CSS; `auth.mjs` 64/64; `adminflow.mjs` 32/32. Screenshots of 19 screens x 390/1280 x light/dark, before and after, are in `/home/abeki/Documents/skillstair-rebrand-screenshots/` (with the test scripts and `paint_fluid.py`).

**Self-scores (warmth / contrast / consistency / polish):** landing 9/9/9/9, sign up 9/9/9/9, Home 9/9/9/9, Learn 9/9/9/8, lesson and quiz 9/8/9/8, Ask Steppy 9/9/9/9, Build and Project 9/9/9/9, profile 9/9/9/9, opportunities 9/9/9/9, downloads 9/9/9/9, certificate 9/9/9/9, portfolio 9/9/9/9, admin 8/9/9/9. Nothing below 8. One bug found and fixed on the way: on the public portfolio card the avatar was hidden behind the banner (it was already like that before the rebrand); `Portfolio.tsx` now gives it `relative`.

**Honest limits.** The fluid pictures are painted by a laptop-only script (`paint_fluid.py`, kept outside the project) and the screenshots come from a throwaway test server, not your Supabase. The posters are redrawn but NOT committed (you asked to commit them yourself). Leftovers that need your OK to delete: `illustrations/fluid-dark.*` and `fluid-light.*` (unused), `docs/email-templates/magic-link.html` (unused), and `ProgressMock` in Welcome.tsx (now unused).

**Cleanup (Faridat said yes):** deleted `frontend/public/illustrations/fluid-dark.*` and `fluid-light.*` (nothing used them), `docs/email-templates/magic-link.html` (unused), and the unused `ProgressMock` function in `Welcome.tsx`. AGENTS.md, CODE_GUIDE.md and the email README were updated to match. Tests, lint and build re-run.

## Bug: unstyled (black and white) page for returning visitors after a deploy

**Cause.** An old service worker could serve a kept old `index.html` whose hashed CSS/JS names no longer exist. Our website answers a missing file with `index.html` and status 200, the old worker accepted any status-200 answer as "the file" (and kept it), so the page got HTML instead of CSS. The release before this one also waited for a tap on "Refresh" before replacing the old worker and its boxes, and the shared box name `skillstair-shell-v1` of the first worker was never renewed.

**Changes.** `frontend/public/sw.js`: network-first pages with `cache: 'no-cache'` and the kept page only when the request fails; `isRealFile` (not OK or HTML = never kept); `skipWaiting` right after install; activate deletes all older `skillstair-shell-*` boxes and never `skillstair-downloads-v1`. `frontend/index.html`: a small script that, when a file under `/assets/` fails to load or a lazy screen fails (`vite:preloadError`), clears the kept app files and reloads once (never twice in a minute). `frontend/src/api.ts`: `registerOffline` with `updateViaCache: 'none'`; the "waiting worker" code is replaced by `checkRelease`; `applyUpdate` just reloads. `frontend/src/App.tsx`: the bar says "New version ready. Refresh". `DEPLOY.md` checklist and `CODE_GUIDE.md` updated.

**Tests** (outside the project, `scratchpad/sw/swtest.mjs`, real Chromium with a server that behaves like Cloudflare): 15/15 passed with the new code: A then B with different file names (styled, no clearing, old box deleted, downloads box kept, banner only in the old tab), stale page with missing files (one reload, no loop, with and without a worker), offline before and after an upgrade. Honest limit: with the previous code the plain A-to-B visit also worked in my test, so I could not reproduce your exact black-and-white page; the holes above (a wrong HTML answer kept as a file, old boxes kept until a tap, the old page used as the fallback when the network flickers) are the ways it can happen, and all are closed and tested. Visitors already stuck are fixed when their browser fetches the new `sw.js` (it checks on every visit); if one is still stuck, a reload does it.

## Job: certificate, verification, landing and phone polish (branch: dev)

Branch check: `git branch --show-current` printed `dev` before starting.

### Checklist made BEFORE building (what already exists)

| Part | Item | State | Where |
|---|---|---|---|
| 1 | Research: certificates, mobile web, hero entrances | missing, now done | notes below |
| 2 | Landscape A4 certificate drawn by code (SVG) | already done | `Certificate.tsx` `CertificateSheet` (1123x794) |
| 2 | Cream paper #FBF8F1 with a subtle texture | partly done | paper is a #FFFDF6 to #F5EDD8 gradient with fibres; the exact #FBF8F1 is missing |
| 2 | Guilloche border, rosette watermark, corner ornaments, microtext | already done | `makePatterns()` in `Certificate.tsx` |
| 2 | Seal with stair logo, navy + gold #C9973C, small orange touch | partly done | seal is navy + gold with a white logo; the orange touch is missing |
| 2 | Serif title, script name, calm sans; self-hosted fonts only | already done | Cormorant Garamond, Pinyon Script, Herr Von Muellerhoff in `public/fonts` |
| 2 | Text, issue date, unique ID, QR to the verify page | already done | `CertificateSheet`, own QR maker |
| 2 | Handwritten signature, tilted, navy ink, printed name and title | already done | Herr Von Muellerhoff, `rotate(-4)` |
| 2 | Cream in dark mode, premium at every size | already done | SVG paint is fixed, scales with the width (checked again below) |
| 3 | Public `/verify/<id>` page, valid and invalid, no personal data | already done | `Certificate.tsx` (public branch), `GET /api/verify/{id}` |
| 3 | Random hard-to-guess IDs | already done | `new_certificate_id` (test: 200 different) |
| 3 | Admin Certificates page links to the public page | already done | `Admin.tsx` "Open the public page" |
| 3 | Tests: valid ID, invalid ID, no leak | already done | `test_verify_page_data_and_no_leak`, `test_certificate_rules_and_verify` |
| 4 | Download PDF (vector, same as screen) | already done | `printCertificate` (A4 landscape print sheet, Save as PDF) |
| 4 | Copy verify link | already done | `CertificateActions` |
| 4 | Add to LinkedIn (prefilled link) | already done | `linkedinAddress`; research below says LinkedIn may ignore the prefill |
| 5 | Hero entrance: words one by one, then subheading, buttons, mockup, under 1.2 s | partly done | `Welcome.tsx` fades each block (no word-by-word) |
| 5 | Certificate preview with "Type your name", live script name, Sample label, ID SAMPLE, Steppy cheer, 40 chars, line under it | already done | `CertificatePlayground` in `Welcome.tsx` |
| 5 | Scroll text reveal on at most two headlines | partly done | `ScrollWords` (2 headlines) uses a scroll listener; will use the CSS scroll timeline where the browser has it |
| 6 | Test every screen at 9 widths, light and dark | already done | outside-project `audit.mjs` (558 runs: clean except a sandbox-only video error) |
| 6 | E2E check that fails if a page is wider than the screen | partly done | inside `audit.mjs` (`page-wider`); a small stand-alone script is added |
| 6 | Tap targets, 16px text and inputs, no hover-only, tables, pinch-zoom certificate | already done | earlier phone-polish job, re-verified by the audit |
| 6 | Safe areas | partly done | tab bar and landing header have them; check the rest |
| 6 | Menus and modals as bottom sheets on phones | partly done | leave dialog is a sheet; profile menu and others are pop-overs |
| 6 | Player settings menu fits the screen; landscape lesson | partly done | to check |
| 6 | Landing: hamburger menu under 768px with a right slide-in panel | missing | links are hidden under 1024px with no menu |
| 6 | App: bottom tab bar, orange active tab, safe-area padding, no hamburger | already done | `Layout` in `App.tsx` |
| 6 | No sideways swipe rows (chips wrap) | partly done | Opportunities filters and Ask Steppy starter questions still scroll sideways |
| 6 | Remove the light/dark toggle from landing and app header | missing | `ThemeToggle` is in 7 places |
| 6 | Appearance setting in Profile with System / Light / Dark, no flash | partly done | exists in the profile menu and in Home's "Settings" (named "Phone setting"); not in Profile; no-flash script is in `index.html` |
| 6 | Big screens: max width | already done | `max-w-270` app, `wrap` on landing |
| 7 | Screenshots, scoring, two rounds | missing | below |

### Part 1: research notes (read on 2026-12-29; "not verified" = I could not open the page; principles only, no design was copied)

**Certificates** (what makes them feel genuine)
- edX's public certificate page shows a "Verified Certificate" label, the learner and course sentence, two named signatories with titles, an issue date, the status word "Valid" and a long random ID that is also the web address. https://courses.edx.org/certificates/16dd4c253a33426089c90a396a26e3de
- Udacity's page is plain: "Awarded to", a date, a verification line, and a random UUID in the address. https://www.udacity.com/certificate/e/164aeb0e-e854-11ee-b565-4b866292bf9c
- Coursera prints its verify address in the lower right corner of the certificate. https://blog.coursera.org/the-anatomy-of-a-verified-certificate-shareable
- Microsoft Learn shares a link from the learner's profile with an "Online Verifiable" tag. https://learn.microsoft.com/en-us/credentials/certifications/cred-share-validate
- Google, IBM, PMI and AWS badges sit on Credly; I could not verify the layout of their verify pages (AWS's page returned 404), so I make no claim about them. Professional bodies (CFA, PMI) use a public member or registry search (search results only, not verified).
- Guilloche (interlaced spirograph lines), microprinting and watermarks are the classic look of banknotes and diplomas. https://en.wikipedia.org/wiki/Guilloch%C3%A9 , https://en.wikipedia.org/wiki/Microprinting , https://en.wikipedia.org/wiki/Security_printing
- **Honest limit:** a drawn pattern gives the FEEL of security, not security. edX, Udacity and Coursera all rely on a public page with an unguessable ID. So the verify page is our trust anchor, and we never call the artwork "secure printing".
- Design rules we follow: serif title, script only for the name, sans for small print, signer's printed name and title under the signature line, seal bottom centre, ID and short verify address printed small, a QR to the verify page, cream paper with a very faint texture.
- **LinkedIn:** the old link `linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name&organizationName&issueYear&issueMonth&certUrl&certId` (parameter list from a third-party builder, https://certfusion.com/linkedin-add-to-profile-url-builder). LinkedIn's own help says prefill no longer works for customised links (https://www.linkedin.com/help/linkedin/answer/a523318, https://www.linkedin.com/help/linkedin/answer/a528030). So our button may open an empty form; Faridat should know this. The certificate page shows the ID and the verify link so they can be pasted.

**Mobile web**
- Marketing sites use a menu button with a panel (Coursera "Open Navigation Menu", Stripe, Apple, Notion); apps use a bottom bar (Duolingo keeps its bottom icons fixed, https://blog.duolingo.com/core-tabs-redesign ; Linear's phone app uses a bottom toolbar, https://linear.app/changelog/2025-10-16-mobile-app-redesign). We do the same: menu on the landing page, bottom tabs in the app, no hamburger inside the app.
- Tap targets: WCAG 2.2 minimum 24px, enhanced 44px (https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). We use 44px.
- Inputs under 16px make iOS Safari zoom in (only search summaries; not read in full), so every input is 16px or more. `env(safe-area-inset-*)` needs `viewport-fit=cover` (https://developer.mozilla.org/en-US/docs/Web/CSS/env). `interactive-widget` controls how the keyboard resizes the page (https://developer.mozilla.org/en-US/docs/Web/API/VirtualKeyboard_API). `inputmode` is a hint, so `type="email"` stays (https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode).
- A modal should make the page behind it inert, close with Esc, and have a visible close button (https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog). Apple HIG and Material 3 pages only gave short outlines (not verified in detail).

**Hero entrances**
- Linear's headline is one `<span>` per word with `--delay` from 0.2s in 0.03s steps; `animation: enter 1s cubic-bezier(.25,.1,.25,1) backwards` from `opacity:0; translateY(20%)`. I found no reduced-motion rule for it (https://linear.app). Stripe's most used easing is `cubic-bezier(.25,1,.5,1)`; it uses `animation-timeline: view()` on a decorative gradient (https://stripe.com). I could not verify how Apple or Stripe animate their headlines.
- Scroll-linked word reveal: CSS `animation-timeline: view()` with a per-word `animation-range` can run off the main thread (Chrome and Edge 115, Firefox 159, Safari 26; https://developer.chrome.com/docs/css-ui/scroll-driven-animations , https://developer.mozilla.org/en-US/docs/Web/CSS/animation-timeline). IntersectionObserver is fine for one-shot reveals; scroll listeners should be avoided.
- **What we did with it:** the headline is one span per word, 60ms apart, each rising 12px with `cubic-bezier(.25,1,.5,1)`, only when the device allows motion; the scroll reveal now uses the CSS timeline (the old scroll listener is gone) and shows full colour where it is not supported.

### What was built or changed in this job (after the checklist above)

| Part | Change | Where |
|---|---|---|
| 2 | Paper is #FBF8F1 with a light vignette; the top step of the logo in the seal is Sunset Orange | `Certificate.tsx` |
| 5 | Hero entrance: words one by one (60 ms apart, 12 px rise), then sentence, buttons, picture; all done in 1.17 s; pure CSS, text in the page from the start; nothing moves with reduce motion | `Welcome.tsx` `HeroWords`, `index.css` |
| 5 | Scroll text reveal now uses the CSS scroll timeline (the JavaScript scroll listener is gone); full colour where unsupported or with reduce motion | `ScrollWords`, `index.css` |
| 6 | Landing phone menu under 768 px (button "Open menu", right slide-in panel, X, tap outside, Esc, focus handling) | `Welcome.tsx` `PhoneMenu` |
| 6 | Light/dark button removed everywhere (landing, app header, lesson, sign up, track picker, admin) and from the demo pictures | many screens |
| 6 | Appearance (System / Light / Dark) in Profile > Settings; "Phone setting" renamed "System"; the old "Look" block left Home | `Profile.tsx`, `Home.tsx`, `App.tsx` |
| 6 | Filter chips and starter questions wrap (no swipe rows) | `Opportunities.tsx`, `Guide.tsx` |
| 6 | Profile menu and the player's Quality and Parts menus are bottom sheets on phones | `App.tsx`, `Lesson.tsx` |
| 6 | Keyboard helper scrolls a tapped field above the keyboard; starter chips hide while typing on phones; score field gets a number keypad | `api.ts`, `main.tsx`, `Guide.tsx`, `Admin.tsx` |
| 6 | Phone landscape lesson: the whole video and the Continue bar fit | `index.css`, `Lesson.tsx` |
| 6 | Three leftover blue glows (`rgb(21 112 239 ...)`) from the old palette changed to burnt and sunset orange (the rebrand scan had only looked for hex colours) | `index.css` |
| 6 | Track picker header uses the real logo | `ChooseTrack.tsx` |

### Checks run (all outside the project except tests, lint and build)

- Backend 122 passed; `tsc` and oxlint clean; speed budget 150.4 of 170 KB JS, 17.1 of 20 KB CSS.
- `audit.mjs` (taps 44px, text and inputs 16px, cut-off, hidden-under-bars, errors): 558 runs (every screen incl. 10 admin pages x 9 widths x light and dark) clean, twice (round 1 and round 2); the only message is a CORS error for the real video address, which the sandbox cannot reach.
- `overflow_check.mjs` (the new "wider than the screen" check): 578 page loads (adds phone landscape 568x320, 667x375, 740x360, 844x390, 896x414 on the lesson pages) passed twice; `SELFTEST=1` proves it fails when a page is too wide.
- `hero2.mjs`: 28 checks (hero timing, only opacity and transform, 60 ms steps, text present, reduce motion, menu: 44px, Esc, X, outside tap, Tab trap, focus return, page scroll back, 768 px shows the links, no theme button).
- `contrast_audit.mjs`: 116 loads, the same 9 false positives as before (disabled buttons and a gradient the script cannot read); no real failure.
- `auth.mjs` 64/64 and `adminflow.mjs` 32/32. (One test, "expired session", had stopped passing only because the test froze the page clock at 10:00 UTC and the real time had moved past it; the test now builds its times from its own clock. The app was fine.)
- Certificate PDF: 1 page, 0 pictures, 23 font entries: vector, same as the screen.

### Self-review, scores 1-10 (round 1 = first screenshots, round 2 = after fixes and all checks again)

Certificate authenticity: 9 (cream paper, guilloche border, watermark, microtext, seal with orange step, QR, ID, signature, vector PDF). I would not give 10: a drawn pattern is a look, not security; the real trust is the verify page.

| Screen | Mobile usability | Layout | Polish | Round-1 fix |
|---|---|---|---|---|
| Landing (phone menu, hero) | 9 | 9 | 9 | the first hero frames lost the spaces between words; fixed (space outside the moving span) |
| Sign in / up | 9 | 9 | 9 | |
| Choose a track | 9 | 9 | 9 | header was plain text "skillstair" (8): now the logo |
| Home | 9 | 9 | 9 | |
| Learn | 9 | 9 | 9 | |
| Lesson + player (portrait) | 9 | 9 | 9 | |
| Lesson (phone landscape) | 9 | 9 | 8 | video was cut by the bar (7): now fits |
| Quiz and practice | 9 | 9 | 9 | |
| Ask Steppy | 9 | 9 | 9 | wrapped chips took 4 lines (8): they hide while typing on phones |
| Build / Project | 9 | 9 | 9 | |
| Opportunities and detail | 9 | 9 | 9 | chips wrap |
| Profile (Settings > Appearance) | 9 | 9 | 9 | |
| Downloads | 9 | 9 | 9 | |
| Certificate | 9 | 9 | 9 | |
| Verify (valid and not found) | 9 | 9 | 9 | |
| Portfolio | 9 | 9 | 9 | |
| Admin (all pages) | 8 | 9 | 9 | tables scroll in their own box on a phone; kept |

Nothing is below 8 after round 2. Honest limits: no real phone was used (Chromium with touch and mobile settings only); the lesson player was checked without a real video (the sandbox cannot reach the video host), so the Quality and Parts sheets and the real full-screen button were not exercised; the scroll text reveal needs a browser with CSS scroll timelines (current Chrome, Edge, Firefox and Safari 26); LinkedIn may ignore the prefilled link (see the research notes).

## Sign-up page: warm panel and Steppy hopping the stairs
- SignUp.tsx: the navy panel (laptop) and header (phone) are now a warm cream-to-peach panel with a soft orange glow (the `.warm` class in index.css; dark mode: deep navy card to a brown-orange glow). Text is navy/Slate, cards are white, the stairs are navy-tint with an orange top step. The form is untouched; everything stays inside the panel (overflow hidden).
- New `HopStairs` function in SignUp.tsx: Steppy hops up 5 steps, cheers (steppy-celebrate) at the top, hops back down; 7-second loop, transform and opacity only (keyframes `hop-path` in index.css). Reduce motion: he stands still on step 3. Paused while the tab is hidden. Checks: tsc, oxlint and vite build pass; no screenshots taken (as asked).

## Urgent fix: lesson video only spins on the live site
- Cause: since the thumbnails job (ec12aa1, 28 Dec) the lesson `<video>` had `preload="none"` and got its `src` only after the thumbnail was pressed. With `preload="none"` a browser does NOT load anything when `src` is set, so `loadedmetadata` never fires, and `restorePlace()` (the only thing that called `play()` after the first tap) never ran. The spinner (`loading`) is cleared only by `onPlaying`, so it spun for ever. A second tap worked because `playNow()` calls `play()` directly. Quality changes had the same problem.
- Not the cause (checked): CORS on videos.skillstair.app (it answers `access-control-allow-origin` for the exact origin, and lesson ml-m1-l1 has no captions so the video has no `crossorigin` anyway), Content-Security-Policy (there is none in `_headers`, `index.html` or the live response headers), the service worker (it ignores other websites and Range requests), the video address (the live course.json has the right `https://videos.skillstair.app/ml-m1-l1.mp4`), and today's commits (none touched the player's loading).
- Proven in headless Chrome against the real video: `preload="none"` + `src` set = only `loadstart`, `suspend`, never `loadedmetadata`; `preload="metadata"` + `src` set = `loadedmetadata` and `canplay` in both attribute orders.
- Fix (Lesson.tsx, one attribute): `preload={started ? 'metadata' : 'none'}`. Before the tap nothing is downloaded (thumbnail promise kept); after the tap the file loads and `restorePlace()` plays it. Welcome.tsx needs no change (its own effect calls `play()` after `started`).
- Checks: oxlint and tsc + vite build pass. This is why the earlier check missed it: the sandbox could not reach the video host.

## Captions (CC) on the lesson player
- Player: captions are one short line (make_captions.py now writes 1 row of at most 36 characters), white on a dark see-through box, at the bottom and centred; the browser itself lifts the line above the control bar (also full screen and phone). The CC button sits at the TOP of the video, so nothing overlaps. index.css: phone font 16px, full screen 30px. CC on/off was already remembered in localStorage ("captions"); unchanged.
- ml-m1-l1: made hls-output/ml-m1-l1/ml-m1-l1.vtt with `prepare_video.py --captions-only --no-upload` (new option; CAPTIONS_MODEL=base.en used because the "small" model file was only half downloaded). Not uploaded; content.json NOT changed yet (needs upload first). Fixed on the way: the tool's download got 403 (Cloudflare blocks Python's default user agent) and faster-whisper broke with PyAV 19, so make_captions.py now reads the sound with ffmpeg.
- CORS on videos.skillstair.app checked with curl: allows skillstair.app, www and localhost:5173 (not other sites), GET/HEAD; the bucket policy covers captions/ too. Tests (122), tsc, oxlint, build pass.

## Review: learner journey, sign-up to certificate (31 Dec 2026, no code changed)
Read the code and ran the backend tests (114 pass, 8 fail). Not run in a browser; real sign-up emails not tested.
Most important first:
1. A capstone scored under 70 cannot be resubmitted (main.py save_milestone): no certificate ever, unless an admin re-scores the same work.
2. Final quiz has no lock, and submitting it (even empty) returns every right answer; unlimited retakes, so it can be passed by copying.
3. Certificate and verify page show the CURRENT profile name, so a learner can rename it after issue.
4. Marking is one number: no per-part scores, no feedback, no notice to the learner.
5. Projects 1 and 2 are not needed for the certificate.
6. Submitted work and earlier milestones cannot be edited on the Project screen.
7. A reviewed capstone with a failing score still shows in the public portfolio.
8. 8 tests fail (projects, coach, final quiz, certificate), apparently written for the old empty ML track.
9. "Watch to the end" is checked only in the browser, and skipping to the end counts.
10. "Watched" is forgotten on reload before the quick check is passed.
11. When a second track opens: progress is counted across tracks and an old certificate takes the new track's name.
Lesson unlocking: the server enforces the order correctly.

## Admin "Test mode" (31 Dec 2026)
- Committed the redrawn lesson posters on dev first.
- Profile menu (admins only) > Test mode. A banner offers "Complete everything", "Reset my test progress" and "Turn off".
- The website sends `X-Test-Mode: on|complete`; the server listens only when the signed-in profile has is_admin (never in "View as learner").
- Writes NOTHING about progress: quizzes, lessons and the final quiz are marked but not saved, project submissions are refused, no certificate row is ever made. "Complete" only shows rows built in memory, so Reset leaves real progress untouched. Kept per browser.
- The sample certificate uses the landing page's SAMPLE drawing (ID "SAMPLE", QR to skillstair.app); no verification code exists.
- No database changes. Steppy and Project Coach chats are still saved as normal.
- Per DEPLOY.md the local app uses the same Supabase project as the live site (.env not read).
- Checks: new test passes (115 pass; the same 8 older tests still fail), oxlint and build pass (existing warning: one chunk just over 500 kB). Not tried in a browser.

## Three fixes from the journey review (31 Dec 2026)
- A capstone reviewed below its pass mark can be improved and sent again (score cleared, back to "Waiting for review").
- Final quiz: opens only after the share of lessons the certificate needs (80%; admins never locked); every question must be answered; a failed try shows only the score, no answers.
- Full name cannot be changed once a certificate is issued (no database change). A wrong name must be fixed by hand in Supabase.
- Checks: new test passes (116 pass; the same 8 older tests still fail: they expect the old empty ML track), oxlint and build pass.
- Pushed `dev` at Faridat's request. Nothing merged or deployed by me.

## Test mode certificate without the SAMPLE stamp (31 Dec 2026, asked for by Faridat)
- The admin "Complete everything" certificate now looks exactly like a learner's, with no SAMPLE stamp. Its ID reads PREVIEW. Still nothing is saved, so the check page does not confirm it. The landing page demo keeps its SAMPLE mark.

## Design rules added and design review of every page (31 Dec 2026, asked for by Faridat)
- AGENTS.md: added the design rules (they win over older design lines).
- Read the code of every screen against them. No screenshots, no screen changed. Suggested order: shared styles, landing, sign up, choose track, home, lesson, learn, build + project, opportunities, guide, portfolio + certificate, profile + downloads, admin.
- No code changed, so tests were not run. Not committed.

## Redesign, step 1: shared styles and app frame (31 Dec 2026)
- index.css: flat buttons (no 3D edge, glow or lift), smaller corners, one quiet shadow, no gradient pictures, patterns or drifting; the small label above titles is now plain grey text.
- Every screen that fails to load now has a "Try again" button. Text symbols used as icons removed. Laptop sidebar has one "Sign out". index.html no longer preloads the gradient pictures.
- Files public/illustrations/fluid-* are no longer used; not deleted.
- Lint and build pass.

## Redesign, step 2: landing page (31 Dec 2026)
- Removed the six animated demos, the mock Home screen (made-up streak, XP, progress), example opportunities, scroll effects and slogans. Removed "CV coming soon" (the app already has it).
- Now: headline with the real Lesson 1 video, four steps, a real question, the certificate sample, real listings only, questions.
- Page title no longer says "get hired". Lint and build pass.

## Redesign, steps 3 and 4: sign up, choose track, Home (31 Dec 2026)
- Sign up: removed the made-up "3 of 7 lessons" cards, the slogan and the looping animation. The Terms/Privacy line shows only once LEGAL_LINKS in api.ts has both links.
- Choose track: flat icons, no tilt, simpler track cards.
- Home: one next-lesson card, one staircase card, one list of next steps. "Finish in about N weeks" (a guess of 30 minutes a lesson) replaced by the real video time left. Data saver and Sounds moved to Profile; the phone's Admin link moved to the profile menu.
- Lint and build pass.

## Redesign, step 5: lesson and learn (31 Dec 2026)
- Lesson: smaller row of video tools, removed the "How this lesson works" block, one plain line under the title, outline shows progress once, flat level-up screen.
- Learn: progress shown once (no ring), the path is one list instead of many cards, the final quiz scrolls to your score.
- Lint and build pass.

## Redesign, step 6: build and project (31 Dec 2026)
- Build: one main button (the project you are on); the two cards that opened the same page are now one "Portfolio and CV" link.
- Project: one main button, "Saving..." state (no double taps), the coach chat scrolls to the newest reply.
- Lint and build pass.

## Redesign, step 7: opportunities and detail (31 Dec 2026)
- List: a Type menu and two switches instead of nine pills; "nothing matches" now says so and offers "Clear filters".
- Detail: facts in one list, Share says "Link copied", the Save button has words. Lint and build pass.

## Redesign, step 8: Guide (31 Dec 2026)
- Smaller header, starter questions in one scrolling row on phones, flat chat panel. Lint and build pass.

## Redesign, step 9: portfolio, CV and certificate page (31 Dec 2026)
- Portfolio is laid out as a one-column CV that also prints cleanly (also from dark mode), with "Copy link", a header on the public page and a link from the certificate ID to its check page.
- Certificate page: a clear next step before it is earned. The certificate drawing is unchanged. Lint and build pass.

## Redesign, step 10: profile and downloads (31 Dec 2026)
- Profile: three cards (you, account, settings) instead of seven; progress is one line.
- Downloads: storage is one short line. Lint and build pass.

## Redesign, step 11: admin (31 Dec 2026)
- Publish, save draft, announcement save and project score now show "Saving..." and cannot be sent twice; a saved score says "Saved". Lint and build pass.

## Redesign, final polish and checks (31 Dec 2026)
- Sentence-case small labels (menu, admin previews, Guide, level-up) and a clearer line on the level-up screen.
- Changed one test: the gradient picture test now checks the gradients are gone and that all animations move only transform and opacity.
- Lint and build pass. Tests: 116 pass, 8 older ones fail (they expect the old empty ML track). Pushing dev once, with permission.

## Landing page back to its original style (31 Dec 2026, asked for by Faridat)
- Restored the pre-redesign landing page (sections, demos, gradient pictures, animations). Shared pieces other pages use are unchanged; old styles are scoped under ".landing".
- Smaller headings and text, laptop previews at 75% on wide screens, "Example" labels on demo previews, CV no longer "coming soon".
- AGENTS.md: noted the exception. Updated the gradient picture test.
- Lint, build and tests run; not tried in a browser (no screenshots).

## Projects flow (31 Dec 2026, asked for by Faridat)
- A project lesson (ml-m3-l6, ml-m4-l7, ml-m6-l6) now leads to "Start your project". For Projects 1 and 2 the next lesson opens when the project is sent; approval is not needed. The capstone never holds lessons back. Finished lessons never lock again.
- Statuses: Pending, Completed (approved), Changes needed (rejected, with a reason, can be sent again). The capstone can be sent 3 times (this limit did not exist before).
- Only approved projects show on the portfolio and CV. The certificate needs all 3 approved (capstone 70% or more).
- Admin Project reviews: Approve or Reject instead of only a score.
- Database: project_progress gets two columns, attempts and feedback (added by create_tables when the backend starts; nothing is deleted).
- Brought the older project, coach, final quiz and certificate tests up to date and added tests for the new flow.
- 130 tests pass, lint and build pass. Not tried in a browser (no screenshots).

## Project unlocks, checked (31 Dec 2026, asked for by Faridat)
- Asked: Project 1 after ml-m3-l6, Project 2 after ml-m4-l7, capstone after ml-m6-l6, "Start your project" after that quiz. Already built in commit 8e4ba94, so no code changed.
- 130 tests pass, lint and build pass. Not tried in a browser.

## Approval flow, checked again (31 Dec 2026, asked for by Faridat)
- Asked: Pending and continue, approve or reject with a reason, capstone 3 tries, only approved projects on CV and portfolio, certificate needs all 3 (capstone 70%+). Already built in commit 8e4ba94, so no code or database change.
- 130 tests pass, lint and build pass (build warns that the main file is over 500 kB). Not tried in a browser.

## Certificate redesign (31 Dec 2026, asked for by Faridat)
- New certificate: navy side panel with logo and QR code, faint repeating "skillstair" on the page, bold name, skills (finished modules), approved project titles, signature, date and check address. Seal, ornate border and script name removed.
- The certificate and public verify answers now include skills and project titles (not the learner's work or scores).
- Verify link, QR code and PDF download work as before. No database change.
- 130 tests pass, lint and build pass. Drawing checked with a headless Chrome screenshot (sample name); the print window and a phone were not tried.

## CV builder (31 Dec 2026, asked for by Faridat)
- Database plan shown first; Faridat approved the `cvs` table, `006_cv.sql` and `CV.tsx`, with fixed section order.
- New private CV builder at /cv: contact, summary, education, experience, projects, skills, languages, links. Add, edit, delete, move up and down, preview, save as PDF. Links from Build and Portfolio. The portfolio button is now "Save portfolio as PDF".
- Backend: GET and PUT /api/cv, own CV only (id from the login), https links only, length limits.
- Database: new table `cvs`, row level security on, no policy. NOT run on Supabase: Faridat runs `006_cv.sql` by hand; create_tables skips this table on Postgres.
- Row level security checked on a throwaway Postgres 17 in Docker: the anon and authenticated roles saw 0 rows and could not write.
- 136 tests pass, lint and build pass (same 500 kB warning as before). Tried in headless Chrome at 375px and 1280px with a throwaway SQLite backend and a fake sign-in. Not tried with a real Supabase login or on a real phone.

## CV templates and PDF download (31 Dec 2026, asked for by Faridat)
- Live preview (beside the boxes from 1280px, a tab below that), 3 one-column templates (Classic, Modern, Compact) and "Download PDF": A4 with selectable text.
- New libraries: jspdf (MIT) and @expo-google-fonts/noto-sans (SIL OFL font). They load only on Download; the two font files are about 1.26 MB before compression.
- Only CV.tsx, package.json, package-lock.json and docs changed. No database or backend change.
- Tried in headless Chrome (375px and 1280px) with a fake backend and fake sign-in: all 3 PDFs are A4, fonts embedded, text reads back with Yoruba letters and the naira sign. Not tried on a real phone or with real hiring software.
- Known limit: on a capital with marks both above and below (for example the O with a dot and a grave), the top mark sits close into the letter in the PDF.
- 136 tests pass, lint and build pass.

## Project lessons link to their project (31 Dec 2026, asked for by Faridat)
- The lesson page replaces "Now build your own version with real data in the Build tab." with a "Now build your own version" section under the practice steps, with a button to that lesson's project.
- Project not open yet: it says what to do first, with no button. Already sent: "View your project". The button is an outline one, so the bottom bar keeps the only main button.
- Only Lesson.tsx and this log changed. The Downloads page still shows the plain sentence (a saved lesson does not know its project id).
- Lint and build pass (same 500 kB warning as before). Not tried in a browser.

## Project Coach streams its replies (31 Dec 2026, asked for by Faridat)
- New route /api/projects/{id}/coach/stream; api.ts shares one stream reader between Ask Steppy and the Coach (askCoach).
- The chat is saved only when the whole answer arrived. A cut-off or dropped answer shows an error and keeps the typed message.
- Same permissions, hourly limit and saved history. The old /coach route stays. No database or library change.
- Not tried with the real Groq or in a browser.

## Voice notes in Ask Steppy (31 Dec 2026, asked for by Faridat)
- Mic button on the Guide screen and the floating panel: timer, Cancel or Send, stops at 60 seconds. The chat shows a play button with the words under it.
- New route POST /api/guide/transcribe (signed in only; webm, mp4 or ogg; 3 MB; 20 an hour, counted in memory). The words then go to Steppy like a typed question.
- Audio is never saved or logged; it can be replayed only until the page is refreshed. No database or library change.
- New settings: GROQ_WHISPER_MODEL (empty = voice notes off) and VOICE_LIMIT_PER_HOUR (default 20).
- Speech is read as English.
- 138 tests pass, lint and build pass (same 500 kB warning as before). Not tried with the real Groq, a microphone or a phone.

## CV builder checklist (31 Dec 2026, asked for by Faridat)
- Added: city label, LinkedIn, GitHub and portfolio link; course; project tools and result; certificates, awards, leadership, NYSC status; an example in every box.
- Name, Skillstair certificate and approved projects are now filled in automatically (replaces the "Add my Skillstair projects" button). The learner still saves.
- CV.tsx, main.py, tests, docs and a comment in 006_cv.sql. No database change (the CV is one JSON value); no SQL run.
- 139 tests pass, lint and build pass (same 500 kB warning as before). Not tried in a browser; the preview's line and page breaks can still differ from the PDF.

## CV links and "Check my CV" (31 Dec 2026, asked for by Faridat)
- A link typed without https:// (or with http://) now gets https:// added, on the screen and in the backend. Other things are still refused.
- "Check my CV" on /cv: basic checks by code, wording ideas and missing advert keywords by AI, each with Use, Ignore and Undo. The learner still saves.
- New route POST /api/cv/review (signed in only; AI part 10 an hour, counted in memory). Name, email, phone and links are removed before the AI sees the text. The advert is not saved or logged.
- AI ideas that add a number, a new name or a missing keyword are dropped. This cannot catch every invented claim, so the screen asks the learner to check each one.
- No database, library or setting change.
- 142 tests pass, lint and build pass (same 500 kB warning as before). Not tried with the real Groq or in a browser.

## Portfolio details form: plan (31 Dec 2026, asked for by Faridat)
- Showed the database and storage plan. Waiting for approval. No code, database or SQL change.

## Portfolio details form: built (31 Dec 2026, approved by Faridat)
- New screen /portfolio/edit: all fields, CV reuse (never phone, email or WhatsApp), add/edit/remove, progress bar, draft kept on the device, Publish and Make it private.
- New: /p/name links (old names keep working), admin take down and put back, private "portfolio" bucket, Pillow 13.0.0.
- The public page design is unchanged; the new details are saved and published but not shown yet.
- Database: 007_portfolio.sql (two tables, row level security, no policies, private bucket). NOT run: Faridat runs it by hand.
- 147 tests pass, lint and build pass (same 500 kB warning as before). Not tried in a browser or with real Supabase Storage.

## Certificate redesign (31 Dec 2026, asked for by Faridat)
- New layout: navy panel (logo, QR, ID), name on top in Cormorant Garamond, track, skills, approved projects, typed signature, completion date. Long names and titles wrap or shrink; empty parts are left out.
- Real certificates carry no mark. Test mode shows the ID as SKL-XXXX-XXXX-XXXX with its note outside. The landing example is labelled EXAMPLE, and its QR now opens this site.
- Certificate.tsx, Welcome.tsx, CODE_GUIDE.md. No backend, database or library change; IDs and /verify work as before.
- 147 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with very long text: nothing off the page, PDF is one A4 landscape page. Not looked at by eye, and not tried on a phone.

## Terms and Privacy pages (31 Dec 2026, asked for by Faridat)
- New public pages /terms and /privacy (LegalPage in Welcome.tsx, no new file). Linked from the sign-up and sign-in screen and the landing footer. One line about age (13+, under 18 with permission) on that screen.
- Written from the code. Faridat must confirm the facts listed in the reply, and a lawyer should check the wording.
- Welcome.tsx, App.tsx, api.ts, SignUp.tsx. No backend, database or library change.

## Landing page polish (31 Dec 2026, asked for by Faridat)
- Previews redrawn to match today's screens: new-learner Home, lesson page, project button, voice note in Ask Steppy, Build, portfolio, CV builder, Opportunities. Certificate keeps its EXAMPLE mark; the "Example" chips and made-up listings are gone. With no real opportunities there is no preview.
- Smaller headings, text and buttons; narrower previews on laptop. Removed the captions claim (no lesson in course.json has captions yet).
- Welcome.tsx and index.css only. No new library, database or backend change.
- Lint and build pass (same 500 kB warning). Headless Chrome with fake public answers (360, 375, 1280px): no page errors or sideways scroll. No screenshots; not looked at by eye or on a real phone.

## AGENTS.md landing rule (31 Dec 2026, asked for by Faridat)
- Replaced the "labelled Example" rule: landing previews show no "Example" labels and no invented learners, numbers or listings; the certificate keeps its "EXAMPLE" mark. Words only, so tests, lint and build were not rerun.

## Talk to a mentor (31 Dec 2026, asked for by Faridat)
- A quiet WhatsApp link on the lesson page and in Ask Steppy, with reply hours and the under-18 line. The message names the lesson only (the open one, or the learner's next one).
- New signed-in route GET /api/mentor; settings MENTOR_WHATSAPP_NUMBER and MENTOR_HOURS. No number = hidden. One line added to the Privacy page.
- No new library or database change. 148 tests pass, lint and build pass (chunk over 500 kB warning). Not tried in a browser or on a phone.

## AGENTS.md scope: Talk to a mentor (31 Dec 2026, asked for by Faridat)
- The WhatsApp button is now in scope; other WhatsApp features stay out. Words only, so tests, lint and build were not rerun.

## AI limits and doubled Coach messages (31 Dec 2026, review findings)
- A question is now counted when it starts (the learner's message is saved first; a lock stops simultaneous requests). Steppy, Coach, voice and CV review. If our AI fails before replying, it is not counted. An abandoned or half-answered question stays counted and shows in the chat without an answer.
- Project.tsx no longer shows Coach messages twice; Guide.tsx guards the same case.
- ai.py, main.py, Project.tsx, Guide.tsx, test_main.py. No library or database change.
- 152 tests pass, lint and build pass (same 500 kB warning). Not tried in a browser or with real Groq.

## "I merged but don't see changes" check (31 Dec 2026, asked for by Faridat)
- dev, main and GitHub were all on 76c82cb; nothing uncommitted or stashed (skillstair-brand.zip left out).
- Website (Cloudflare): built from 76c82cb, up to date. Backend (Render): old, missing the routes added from 31 Dec 15:34 (CV, portfolio form, voice notes, coach streaming, mentor). To check in the Render dashboard. Report only, no code changed.

## Portfolio builder and public website (31 Dec 2026, asked for by Faridat)
- /portfolio/edit is now a 7-step builder (Back, Next, progress bar, saved draft, preview, Publish, then Copy/Share/View). /p/name is a website with a sticky section menu, project details and Download CV.
- The backend sends only what the public page shows (no ids or file names). New GET /api/my-portfolio/preview. Removed a second /api/portfolio route that hid the newer one. Pictures are now shrunk to about 300 KB; visitors to a public portfolio no longer preload every screen.
- No database change, no new library.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with a temporary database (360 and 1280px): no errors, no sideways scroll, CV downloads. No screenshots; not looked at by eye, not tried with real Supabase pictures or on a real phone.

## Portfolio as a multi-page personal website (31 Dec 2026, asked for by Faridat)
- /p/name is now Home, Projects, one page per project, About and Contact (old /portfolio/ID links too), with the same header (menu button on phones) and footer. The builder preview has the same pages.
- No Skillstair logo, links, "Reviewed by Skillstair" or favicon on it; the tab shows the learner's name. Kept: the Skillstair certificate, because it is the learner's own.
- The backend is asked again on every page, so a private portfolio closes at once. Only backend change: a "key" for each project's address.
- Not done: the link preview in WhatsApp or LinkedIn still shows Skillstair (needs a Cloudflare Worker file; waiting for Faridat).
- No database or library change. No screenshots.

## Portfolio website design polish (31 Dec 2026, asked for by Faridat)
- /p/name, all pages: one font (Plus Jakarta Sans), larger headings, more space, no cards or icons. Projects are large rows with picture, title, result and tools; without a picture, a text layout.
- "Page not found" for a wrong page or a private or unknown portfolio (before: silent redirect, or an error box). New loading shape, hover and keyboard focus on rows and links.
- Portfolio.tsx, index.css, CODE_GUIDE.md. No backend, database or library change. /portfolio (the learner's own app page) and the builder steps are unchanged.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with fake TEST data (360, 375, 1280px): no page errors or sideways scroll, menu and Tab work. No screenshots (as asked); not looked at by eye, not tried on a real phone.

## Portfolio builder preview and publish reminder (31 Dec 2026, asked for by Faridat)
- Step 7 preview already used the website's `Site`. Now, like the real site: the header stays in view, a new page starts at the top, and the loading shape is the website's.
- Above Publish: a short reminder when there are no projects or no story, with a button to that step. Publishing is still allowed.
- Portfolio.tsx, PortfolioForm.tsx, CODE_GUIDE.md. No backend, database or library change.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with a temporary database (375 and 1280px): menu and project rows work, reminder shows, publish works, no page errors or sideways scroll. No screenshots (as asked).

## Public portfolio redesigned as one website (31 Dec 2026, asked for by Faridat)
- /p/name, all pages: Home (name, headline, short intro, photo, 3 projects, About me strip), Projects, project pages, About, Contact. One shared contact band closes Home, Projects and About; a project page ends with the next project. Routes and content are the same; Download CV moved from the top of Home to the contact band and the Contact page.
- One font (now Inter: our Plus Jakarta Sans is only set up for bold weights), four text sizes, spacing 8/16/24/40/64/96, rows with thin lines, square pictures, header line only after scrolling.
- Fixed: story cut mid-word on Home, "Other links" title for LinkedIn and GitHub (now "Profiles"), orange outline around the page after loading, very long email running off a phone screen.
- Step 7 preview uses the same components, and its layout now follows its own width.
- Portfolio.tsx, index.css, CODE_GUIDE.md. No backend, database or library change.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with fake TEST data (360, 390, 768, 1440px): no page errors, nothing overflowing, at most 70 letters on a line. No screenshots (as asked); not looked at by eye, not tried on a real phone.
- Seen once with three test browsers at the same time: the temporary test database ran out of connections. No route keeps a connection when called alone. Cause not found.

## Public portfolio: more visual character (31 Dec 2026, asked for by Faridat)
- Bands take turns white and #FAF9F7 on every page (pure white was asked for here, unlike the rest of the app). Contact band and footer are deep navy. Dark mode has its own two shades.
- Project numbers 01, 02, 03 in monospace, small capital labels (tools, dates, counts, "Based in"), a short accent line under headings.
- Project pages: picture above the title, full column width, 16:10, cut at the bottom if taller; a click opens the whole picture.
- Contact band shows email and phone (mailto:, tel:), LinkedIn, GitHub and Download CV. WhatsApp and other links stay on the Contact page. The city moved from its own row to the label above "About me".
- Portfolio.tsx, PortfolioForm.tsx (rounded preview corners), index.css, CODE_GUIDE.md. No backend, database or library change.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with fake TEST data (390 and 1440px light, 768px dark), website and step 7 preview: no page errors, nothing overflowing, all text at least 4.5:1. No screenshots (as asked); not looked at by eye, not tried on a real phone.

## Public portfolio: clickable things look clickable (31 Dec 2026, asked for by Faridat)
- Links are always underlined, the menu and the name in the header too (the open page has a thick orange line). Hover makes it darker or thicker.
- Project rows: the whole row is one link, an arrow after the title, a chevron at the end on wide screens. "Next project" and "All projects" have an arrow (it points left on a project page, because it goes back). The project picture says "Open the whole picture".
- Second buttons have a clear 1px edge, also "Menu" on phones. Download CV has a download arrow. Icons come from lucide-react (already approved).
- Portfolio.tsx, index.css, CODE_GUIDE.md. No backend, database or library change.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with fake TEST data (390 and 1440px light, 768px dark), all pages and the step 7 preview: every link and button is at least 44x44px and has a focus ring; at least 8px between them, except project rows, which touch at their thin line (their words are 80px apart). No screenshots (as asked); not tried on a real phone.

## CV: links are blue and tappable (31 Dec 2026, asked for by Faridat)
- Web addresses, email and phone on the CV are links, blue (#1D4ED8) and underlined, in the preview and the PDF, in all three templates and in "Download CV" on the public portfolio. Blue is used on the CV only.
- A WhatsApp number in the portfolio's CV starts a call, not a WhatsApp chat. Addresses starting with http:// stay plain text, as before.
- CV.tsx, CODE_GUIDE.md. No backend, database or library change. The words and layout are the same.
- 153 tests pass, lint and build pass (same 500 kB warning). Headless Chrome with fake TEST data: the links and colours were read from inside four PDFs. Not opened on a real phone. No screenshots.

## One type scale, and everything fits (1 Jan 2027, asked for by Faridat)
- Sizes, phone / laptop: display 28/36 (main heading of the landing page and a portfolio website), page title 22/26, section title 18/20, body 16/15, small 14 (notes are 16 on phones), labels 13. Inputs 16. Outside the scale: logo word, thumbnails, certificate, CV sheet, video captions.
- Fixed: long words ran out of the chat bubbles (Ask Steppy, Project Coach) and the practice preview; long names were cut in the sidebar and profile menu; a video part's title was cut; "hyperparameters" was split in the lesson outline; the profile menu was 5px too wide; tab bar words were 11px. Landing previews: "Start lesson 1" on two lines, cut example questions, the lesson preview's buttons and the pointer's "You" tag.
- Portfolio website: the learner's name is 28/36 instead of 48/72, with less space between sections, to match the scale.
- 17 frontend files and CODE_GUIDE.md. No backend, database, library, wording or colour change.
- Measured in headless Chrome with fake TEST data, long names and the real course: every page, all 7 portfolio steps, 10 admin pages and the menus, at 360, 390, 768, 1280 and 1440px. Nothing cut or overflowing. Still scroll sideways on purpose: code blocks, and the example questions in Ask Steppy on phones. Not measured: pop-ups such as level-up, and quiz results. No screenshots.
- Lint and build pass (same 500 kB warning). 153 tests pass on UTC time. Between midnight and 1 am in Nigeria 3 tests fail, because they compare the Nigerian date with the UTC date (not caused by this job, not changed).

## Every screen reviewed by eye (1 Jan 2027, asked for by Faridat)
- Looked at 49 pages at 390 and 1280px (light), 10 of them in dark mode, and the quick check and final quiz results, using temporary pictures of a test copy with fake TEST data. The pictures were not kept in the project.
- Text: more room between the words of headings; links inside a sentence no longer push the lines apart; web addresses break at sensible places; code like df["size_sqm"].std() is styled as one piece; the CV preview's name has the same space under it as the PDF.
- Wording: a retry with a low score on a passed quick check said "You got 1 of 3. You passed!" (with confetti), now "You passed this quick check before, so it still counts."; an announcement said "to until deleted"; shorter hints in the Ask Steppy and Project Coach boxes (they were cut on phones); no "Step 1 of 1" when picking a track.
- Layout: Google button has the same corners as the others (Google's colours kept); less empty space above the stairs and in the landing lesson preview on phones; even gaps in the portfolio website's contact list; Remove sits beside a skill; Copy link, Share, View and Make it private are two by two on phones; quiz questions have more room, and a final quiz question sits inside its card; back links have an arrow.
- Admin: buttons of an opportunity stay on one line on a laptop, filters side by side and labels beside their values on phones, "Not added" stays on one line.
- 14 screens and index.css, CODE_GUIDE.md. No backend, database, library or colour change.
- 153 tests pass (UTC time), lint and build pass (same 500 kB warning). Measured again at 360, 390, 768, 1280 and 1440px: nothing visible is cut or overflowing. Not looked at: the level-up pop-up. Not tried on a real phone.

## Twelve fixes (1 Jan 2027, asked for by Faridat)
- Unknown addresses: there was no route for them. Now "Page not found" with a button to Home, signed in or not.
- "Track finished" at 1 of 41: Steppy was given the right count, but also a quick-check result for Lesson 41 and nothing that said the track was not finished. Now the facts say it, and the rules say to use only them. The admin box "Where learners stop" did treat the last lesson as the whole track: fixed. `/api/learn` and the certificate also counted lessons of other tracks: fixed.
- Steppy's rules: never suggest a "coming soon" track; "this lesson" is the learner's current lesson.
- Slow /p and /cv: each request waited for the one before it (login renewal, then code, then data; on /cv also /api/me first, and the portfolio was asked for twice), and every public portfolio opened a new connection to Supabase Storage for its picture links. Now they run at the same time, the connection is reused and links are kept for 9 minutes. The live speed was not measured, because this is not deployed. Render's free plan still sleeps after 15 minutes without visitors, and the first visit then waits for it to wake up.
- Locks: already right (Project 1 after Lesson 18, Project 2 after 25, capstone after 35). Added a test for a learner who is not an admin.
- Landing page: real certificate rules in the questions, "quick check" wording, "Go to my lessons" when signed in. "Chapters finished" is "Lessons finished" on the certificate page.
- Portfolio buttons stay on one line each; suggestions on the Ask Steppy page go away once a chat has started (they stay in the floating panel); every page has its own tab name.
- 155 tests pass (UTC time), lint and build pass (same 500 kB warning). Checked in headless Chrome with fake TEST data, signed in and out; buttons at 360, 640, 850, 1030 and 1280px. Steppy's real answers were not tried (that needs the live AI).

## Light animations: one stair per module (1 Jan 2027, asked for by Faridat)
- The staircase is the same on Home, Learn, the lesson page and the level-up screen: one stair per module, counted from the track's data. Passing a quick check for the first time fills the stair by 1 / (lessons in the module); a full stair makes Steppy hop (0.9 seconds with the fill). On the last module he stays on top and celebrates. The lesson page's old staircase (one step per lesson) is gone, and its outline has a progress bar.
- Confetti: one burst for a finished module and one when the certificate is claimed. The burst after every quick check, and the second one for the whole course, are gone.
- If the learner opens another lesson before the level-up screen shows, it no longer appears over that lesson.
- Buttons press down a little (not on the landing page, which has its own press). XP counts up on Profile too, as on Home. "Reduce motion" now also stops fades.
- Words: "steps" are modules only. The practice checklist says "2 of 9 done". Landing page: only the words about the staircase changed.
- No new library, no backend change. 155 tests pass (UTC time), lint and build pass (same 500 kB warning). Checked in headless Chrome with fake TEST data at 360, 390 and 1280px, with 4, 7 and 10 stairs. Not tried on a real phone.

## Quizzes in a new order every time (1 Jan 2027, asked for by Faridat)
- The questions and the options of every quick check and of the final quiz are mixed on the learner's own device each time the quiz opens, and again on every "Try again". The order stays still while answering and while reading the result.
- Marking did not change: the page still sends the option's original number. The lock (80% of the lessons first) and the hidden answers after a failed final quiz are as before. No change to content.json, the backend or the libraries.
- `shuffleQuiz` and `newSeed` in api.ts, used by Lesson.tsx and Learn.tsx. New test: shuffled right answers score full marks and wrong ones zero, for both quizzes.
- 156 tests pass (UTC time), lint and build pass (same 500 kB warning). Not clicked through in a browser.

## Randomly chosen quiz questions (1 Jan 2027, asked for by Faridat)
- A quick check shows 3 questions chosen at random from the lesson's list (all of them if it has 3 or fewer). The final quiz shows `final_quiz_spec.questions` (28) chosen at random from its 44. Every "Try again" chooses again, on the learner's own device. Questions and options are still mixed.
- Marking counts only the questions shown: 2 of 3 passes a quick check, 60% passes the final quiz, the best score counts, and a failed final quiz shows no answers. Too few or too many answers, or questions of another quiz, are refused.
- `seed.py` saves the number 28 in the track's rules, so the final quiz shows all 44 until seed.py is run again. No database change, no new library, content.json not changed by this job.
- The landing page's quick check demo shows the first 3 questions.
- New test: randomly chosen, shuffled quizzes are marked correctly (30 tries of each quiz). 156 tests pass (UTC time), lint and build pass. Not clicked through in a browser.

## Tracks page and "Releasing soon" lessons (2 Jan 2027, asked for by Faridat)
- Tracks page (`/track`): one card for each track with its level, title, one line about it and progress. The whole card is a link. The old icon tiles and the pop-up sheet are gone.
- `/track?open=<track id>` shows one track: the facts, one main button (Choose this track, Continue learning, or Notify me when it's ready) and every module and lesson from course.json. Loading, empty and "couldn't load" states included.
- A lesson with no video says "Releasing soon" on the track page, on the path and in the lesson outline, and it is not a link there. Its own page explains it, hides the video buttons that could do nothing, and the main button goes back to the path. Home and Learn say "You're up to date" when the next lesson has no video yet.
- Backend answers (no table changes): `/api/learn` and the lesson outline say `ready` for each lesson, and `/api/learn` gives `done_by_track`. content.json not changed.
- 157 tests pass (UTC time), lint and build pass (same 500 kB warning). Measured in headless Chrome with fake TEST data at 360 and 1280px: nothing wider than the screen, buttons at least 43px. No screenshots, so the look was not checked by eye.

## No track changing, no "free" or price words (2 Jan 2027, asked for by Faridat)
- A learner stays in the track they chose. "Change track" is gone from Profile ("Choose a track" still shows when there is none). Learn's "All tracks" link stays, only for looking: another open track shows "Go to your path" instead of "Choose this track". After choosing at sign-up there is no Back to the track list. This is in the website only; the backend did not change.
- Every "free" / "free to start" is gone: landing page (button, hero, demo, sign-in box, last banner, question "Is it really free?"), Terms, sign-up, the certificate check page and the link preview in index.html. The warnings "Never pay to apply" stay (they protect learners from scams).
- Lint and build pass. Checked in headless Chrome with fake TEST data at 360, 800 and 1280px. Tests: 149 of 157 pass with the content.json that is being edited (all tracks "active", not committed). The 8 that fail expect coming-soon tracks or Machine Learning as the first public lesson; they pass with the committed content.json.

## Course catalogue and complete-looking lessons (2 Jan 2027, asked for by Faridat, for a full preview)
- Tracks page: a catalogue, one full-width card for each track, its parts in columns on a laptop. Title, first sentence of the summary, modules and lessons, level, and a small staircase (one step for each module) that fills with progress. The tracks with the most videos come first.
- Lessons with no video look like every other lesson in all lists, and open. Their page shows the lesson picture with no play button, Share, and the quick check and practice when they exist. The "Releasing soon" words from the last job are gone. Adding a video_url and running seed.py puts the player there.
- Lock rule: a lesson with no video AND no quick check has nothing to finish, so the next one opens too. It is never counted as done. Nothing changed for other lessons.
- The first page always uses Machine Learning (`LANDING_TRACK`), so opening other tracks does not change its Lesson 1, demos or sample question. The poster page counts modules inside the lesson's own track.
- Backend answers: `/api/tracks` also gives `modules` and `videos`. No table changes. Tests use made-up closed tracks, so they no longer depend on which real tracks are open.
- 158 tests pass (UTC time) with the content.json being edited (not committed), lint and build pass. Measured in headless Chrome with fake TEST data at 360 and 1280px. No screenshots, so the look was not checked by eye.

## Polish of the whole platform (2 Jan 2027, asked for by Faridat)
What looked generic, uneven or unfinished, and what was done. Look and words only: no feature, data, backend, library or database change.
- **Everywhere:** two fonts, five kinds of back link, and error messages, progress bars, filters and icon buttons drawn differently on each page. Now one font (Inter; Plus Jakarta Sans only in the logo and thumbnails), one type scale (`.h1`, `.h2`, `.h3`) and shared classes in index.css (see CODE_GUIDE.md).
- **Frame:** the orange bar beside the open page is gone, and the floating Ask Steppy button is outlined so it does not compete with the page's main button.
- **Landing:** small capital labels over every section and orange number tiles removed, filler lines rewritten, wrong answers marked, demos match the new screens. KEPT because of the exception in AGENTS.md: navy gradient pictures, button glow, demos and animations.
- **Sign-up, tracks:** shared switch and buttons, clearer words, the back button always says where it goes.
- **Home:** progress box renamed "Your path" with the module's name; "Next project" and "Opportunities for you" are separate cards with an empty message.
- **Learn, final quiz:** page title on top, projects numbered, answers marked right or wrong, a count of answers given. The final quiz line said "every lesson", but the rule is 80%, so it now says "near the end of the track".
- **Lesson:** quiet tool buttons under the video, icon tiles removed from Quick check and Practice, simpler outline and level-up screen.
- **Build, Project:** locked projects are plain pale cards, "Show your work" title, section titles, better loading and empty states.
- **Certificate:** pages without icon circles, real page titles.
- **CV, portfolio:** section titles, "Check my CV" moved below the boxes it checks, My portfolio has a page title and one main button, skills are a plain list.
- **Profile:** two cards, "Learning" and "App settings". **Downloads:** the empty message named a button that does not exist ("Download for offline"); fixed.
- **Opportunities:** same-looking icon tiles removed (a picture shows only when there is a flyer); a listing with no flyer no longer has a big empty picture. A page that cannot open has a title and a back link.
- **Admin:** numbers in one panel, plain table heads, red only for things that cannot be undone, the opportunity preview matches the real card.
- 158 tests pass (UTC time), lint and build pass (same 500 kB warning). Measured in headless Chrome with fake TEST data on a throwaway database: 43 pages at 360, 768 and 1280px in light and 360 and 1280px in dark, plus 13 states behind a click (quiz results, forms, dialogs). Nothing wider than the screen, no button under 44px, no page errors. Text contrast passes 4.5:1 where the background is a plain colour; text over pictures was not measured. Not measured: the level-up screen, video playback, real AI answers, a real phone. No screenshots, so the look was not checked by eye.

## Get started / Log in, and gentle motion (2 Jan 2027, asked for by Faridat)
- Landing: every main button says "Get started" (to sign-up); "Log in" is a quiet link at the top right, under the hero button, in the phone menu and in the footer. The outlined "I have an account" button is gone. Under 440px the top bar has no room for both, so it shows "Log in" and the menu, with the big "Get started" right below in the hero.
- Motion, CSS only: cards fade in while scrolling, cards lift 2px and links change colour softly on hover, menus and boxes now also close smoothly, questions and lesson lists fade open and closed, arrows turn. Small hook `useLinger` in api.ts. No library, database or colour change. Browsers without CSS scroll timelines show the cards at once.
- Lint and build pass. First-visit JavaScript 155.8 KB (was 155.7), CSS 17.2 KB (was 16.8). Checked in headless Chrome with fake TEST data: landing at 360, 390, 440, 768 and 1280px, 21 pages at 360 and 1280px. No layout shift, no card left half-faded at the end of a page, nothing wider than the screen; with "reduce motion" on, no animation ran on the landing page. No screenshots, so the look was not checked by eye. Not tried in Safari, Firefox or on a real phone.
