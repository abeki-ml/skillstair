Skillstair: build plan for the MVP

This file has two parts:

The START PROMPT: copy it into Claude Code to build the whole MVP.
The 9 stages: the detailed plan the agent follows.
Before you start

Your skillstair folder must look like this:

skillstair/
├── AGENTS.md          rules for the agent
├── BUILD_PROMPTS.md   this file
├── backend/
│   └── content.json   all lesson content (from Claude chat)
└── design/            exported screens + logo (PNG and HTML)
START PROMPT (copy everything in this box into Claude Code)
Read AGENTS.md and follow it for this whole project.
Then read BUILD_PROMPTS.md and look at every file in design/
(PNG + HTML) and match the design closely.

Build the whole MVP in one go: stages 1 to 9 in BUILD_PROMPTS.md.

Keep it SMALL and CONCISE (most important rule):
- Use ONLY the files listed in AGENTS.md. No new files, folders,
  components, helpers or utils. If you think you need one, ask me.
- Short, simple code a beginner can read. No unused code, no extra
  features, no long comments. One short comment above each function.

Content and videos:
- All lesson content is in backend/content.json (the Machine
  Learning track first; the other 4 tracks are "Coming soon").
  In content.json "lessons" are the chapters. seed.py loads it.
  Never invent lessons, quizzes, video links or opportunities.
- Videos are MP4 files on Cloudflare R2. Play them from video_url
  with an HTML5 <video> player in the Lesson screen. No YouTube.
  Lessons with an empty video_url show "Video coming soon".

Rules for this run:
1. First, show me your full plan as a short list and wait for my OK.
2. Work through the stages in order. After EACH stage: run the
   tests, lint and build, fix all errors, then commit locally.
3. Pause only ONCE: after you create backend/.env.example and the
   frontend settings example, tell me exactly which accounts to
   create and which values to fill in (Supabase, Groq), and wait
   until I say "keys done". Never read or print my .env files.
4. Anything only I can do (videos, real opportunities, deploying):
   leave it empty and add it to a "To do for Faridat" list.
5. Do not push or deploy.
6. At the end, write CODE_GUIDE.md: SHORT, one small section per
   file, in simple words: what it does, which file runs first, and
   how data flows from screen to backend to database and back.
7. Finish with: what was built, how to run it (exact commands and
   folders), test results, and the "To do for Faridat" list.
The 9 stages (the agent's detailed plan)

"Faridat does" = things only Faridat can do. The agent tells her when; it never does them itself.

Stage 1: The whole UI with sample data (no backend yet)
Read AGENTS.md and every file in design/.

Stage 1: build the whole frontend UI with sample data. No backend yet.
1. Set up Vite (React + TypeScript) with Tailwind inside frontend/.
2. Put the colours and fonts in index.css.
3. Put all sample data in sampleData.ts.
4. Build App.tsx: routes for every screen, the bottom tab bar on
   phone, and the sidebar on laptop (see the laptop Home design).
   Welcome, Sign up, Choose track and Lesson have no tab bar.
5. Build all 14 screens in screens/ to match design/.
6. Make the buttons go to the right screens, like the design.
7. Run lint and build, and fix all errors.
Commit.

Test: in frontend/, run npm run dev and open the link it prints. Click through every screen on your phone size and laptop size.

Stage 2: Backend and database

Faridat does:

Create a new Supabase project called "skillstair".
Create backend/.env yourself with your Supabase database connection string, Supabase URL and keys, and Groq key. (The agent will tell you the exact names in .env.example.)
Read AGENTS.md. Stage 2: the backend and database.
1. Create backend/ with a Python virtual environment, requirements.txt
   and .env.example (setting names only, no values).
2. main.py: a FastAPI app with GET /api/health that returns
   {"status": "ok"}, and CORS that allows only the frontend address
   from the settings.
3. database.py: connect to Postgres with SQLAlchemy and create these
   tables: profiles (user id, full name, track, is_admin, public
   portfolio on/off), tracks, chapters (track, module, order, title,
   video_url, practice task), quiz_questions (a chapter's quick check
   OR the track's final quiz; question, options, correct answer,
   short explanation), quiz_attempts, chapter_progress, projects (track, order, title, brief, milestones),
   project_progress (milestone, status, submission, score),
   opportunities (title, organisation, type, location, deadline,
   official link, track, description, flyer image, how_checked,
   status draft/published), saved_opportunities, certificates.
4. seed.py: load backend/content.json into the database. Start with
   the Machine Learning track (modules, chapters, 3 projects); show
   the other 4 tracks as "Coming soon". If content.json is missing,
   ask me for it. Never invent lesson content. Running seed.py again
   must update lessons without deleting anyone's progress.
5. test_main.py: tests for /api/health and that the tables are made.
Run the tests. Commit.

Test: in backend/, run the server (the agent gives the command), then open http://localhost:8000/api/health. You should see {"status":"ok"}.

Stage 3: Login, demo mode and choosing a track

Faridat does: in Supabase → Authentication, turn on Email sign-in and add http://localhost:5173/** to the Redirect URLs.

Read AGENTS.md. Stage 3: login, demo mode and choosing a track.
1. api.ts: sign up, sign in, sign out and reset password with
   @supabase/supabase-js. One function that calls our backend and
   sends the login token.
2. main.py: check the Supabase token on every private route
   (use the Supabase JWKS keys with pyjwt). Add GET and PUT /api/me
   for the profile, and PUT /api/me/track to choose the track.
3. Screens: SignUp (sign up and sign in tabs, friendly errors,
   "Reset it" link), ChooseTrack (saves the track, then goes Home).
   Logged-out users who open a private screen go to Welcome.
4. Demo mode: "Try the demo" shows the app with sampleData.ts,
   read-only, with a small "Demo" label and a "Create account"
   button. No login needed, nothing saved.
5. Tests for: no token = 401, bad token = 401, choosing a track.
Commit.

Test: sign up with your own email, choose a track, sign out, sign in again. Try the demo in a private browser window.

Stage 4: Learning (path, lessons, progress)

Faridat does: upload the lesson videos (MP4, 720p) to your Cloudflare R2 bucket, send the links to Claude (chat), and put the updated content.json it gives you into backend/.

Read AGENTS.md. Stage 4: learning.
1. API: the learner's track with modules and chapters, their
   progress, and "mark chapter done".
2. Learn screen: the path from real data, the current chapter,
   locked/unlocked steps, percent done.
3. Lesson screen: play the video from its Cloudflare R2 link with an
   HTML5 <video> player (no new library), preload="metadata", with
   captions if a captions file is given. Learners cannot skip ahead
   past the furthest point they have watched. "Mark chapter done"
   stays disabled until the video ends. If a chapter has no video
   link yet, show "Video coming soon". After the video, show the practice task
   and the quick check (1 to 3 questions). After each answer, show
   right or wrong and the short explanation. Save the answers.
4. Home: "Your next step" opens the next unfinished chapter, so the
   learner always continues where they stopped.
5. Tests: progress is saved per user, a user cannot mark chapters
   for someone else.
Commit.

Test: watch one short video to the end, mark it done, close the browser, come back: you should continue from the next chapter.

Stage 5: Projects and the AI Project Coach
Read AGENTS.md. Stage 5: projects and the Project Coach.
1. API: the 3 projects of the learner's track, milestones, saving a
   milestone submission (text or link).
2. Build screen and Project screen from real data, like design/.
   A project unlocks after the chapter set in the database.
3. ai.py: the Project Coach using Groq through httpx. It knows the
   project brief and the current milestone. It GUIDES with hints
   and questions and checks the learner's work. It never writes the
   whole solution. Keep the chat history per project.
4. Limit AI use per user per hour (setting in .env). Show a
   friendly message when the AI is busy. Retry once, then use the
   fallback model from the settings.
5. Tests for the routes (mock the AI call, no real Groq call in tests).
Commit.

Test: open Project 2, ask the coach for help, paste an answer and see if it checks it without giving away the full solution.

Stage 6: Opportunities and the Admin page

Faridat does: make your own account admin. The agent will give you the one SQL line to run in Supabase.

Read AGENTS.md. Stage 6: opportunities and admin.
1. API: list published opportunities with search and filters
   (type, remote, closing soon), one opportunity, save/unsave.
   Hide opportunities after their deadline.
2. Matching: show opportunities for the learner's track first,
   then the rest by closest deadline. Keep it simple and explain it.
3. Admin screen (admins only, checked on the backend too): add,
   edit, publish and unpublish opportunities. "How you checked it"
   is required. The official link must start with https://.
   Flyer upload goes to Supabase Storage.
4. Opportunities, Opportunity details and Home "Matched for you"
   use real data. "Apply on official page" opens the official link.
5. Tests: non-admins get 403 on admin routes; drafts are not shown
   to learners; expired ones are hidden.
Commit.

Test: add one real opportunity you checked yourself, with its flyer. Then look at it as a learner.

Stage 7: The AI Guide
Read AGENTS.md. Stage 7: the AI Guide.
1. ai.py: the Guide uses Groq tool calling with these tools, which
   read OUR database only: search_opportunities, get_my_progress,
   get_track_info, get_my_projects.
2. The Guide must only recommend opportunities and links that came
   from the tools. Remove any link from the answer that was not in
   the tool results. If nothing matches, it says so honestly.
3. Guide screen: chat, suggestion chips, keep the conversation.
4. Same AI limits and friendly errors as Stage 5.
5. Tests: the link filter removes invented links; the tools only
   return the logged-in user's own data.
Commit.

Test: ask "Which internships fit me?" and "What should I study next?". Check every link it gives is a real one from your list.

Stage 8: Certificate, portfolio and CV
Read AGENTS.md. Stage 8: proof of skills.
1. Final quiz: a screen inside Learn with the track's final quiz
   questions, a score at the end, and the option to try again.
   Certificate rules (settings in .env): at least 80% of chapters
   done, final quiz at least 60%, capstone project at least 70%.
   Project scores come from the admin's review (add a simple
   "Project reviews" list to the Admin screen).
2. Certificate screen: shows the rules and progress; when earned,
   shows the certificate with a unique ID and a "Download PDF"
   button (use the browser's print to PDF, no new library).
3. A public verify page: anyone can open /verify/<ID> and see if
   the certificate is real (name, track, date only).
4. Portfolio screen: the learner's finished projects, skills and a
   CV built from their work. Private by default; the learner can
   turn on a public link. CV downloads with print to PDF.
5. Tests: the certificate is refused when the rules are not met;
   private portfolios cannot be opened by others.
Commit.

Test: use your admin account to review a project, check the certificate rules, open your public portfolio in a private window.

Stage 9: Launch (deploy)

Faridat does: create the Render and Vercel projects from your GitHub repo, and add the secret settings in their dashboards. (The agent cannot do this, and must never see your secrets.)

Read AGENTS.md. Stage 9: get ready to deploy.
1. Write render.yaml for the backend (health check /api/health).
2. Frontend: production settings, and a vercel.json that sends
   /api/* to the Render backend and all other paths to index.html.
3. Write in README.md: how to run locally, every setting name and
   where to put it (Render, Vercel, Supabase Redirect URLs), and a
   checklist to test the live app on a phone.
4. Run every test, lint and build one last time and fix all errors.
Do NOT push or deploy. STOP and give me the exact steps to do myself.

Then Faridat does: git push, deploy on Render and Vercel, add the live address to Supabase Redirect URLs, and test on your phone.

When all 9 stages work, your MVP is done.