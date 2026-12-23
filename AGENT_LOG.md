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
