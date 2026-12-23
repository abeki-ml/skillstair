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
- Every screen: a 0.2s fade between pages (opacity only, so the fixed bottom bars keep working).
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
