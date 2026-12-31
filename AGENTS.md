Skillstair: rules for the agent

Skillstair helps young people in Nigeria learn one digital skill, build 3 real portfolio projects with an AI coach, and find real, checked opportunities. I (Faridat) am building it to learn: I must understand my own code.

Tech stack
Frontend: React + TypeScript + Vite + Tailwind CSS
Backend: Python + FastAPI
Database + login + image storage: Supabase (Postgres, Auth, Storage)
Lesson videos: Cloudflare R2 (MP4 files, played with our own HTML5 <video> player inside Skillstair; no YouTube)
AI: Groq (model names and keys go in backend/.env, never in code)

Approved libraries ONLY:

Frontend: react-router-dom, tailwindcss, @tailwindcss/vite, motion (Framer Motion, MIT licence; for animations only, everything else uses CSS/Tailwind), hls.js (Apache-2.0 licence; plays adaptive HLS video on browsers that cannot do it themselves; loaded ONLY when a lesson has an hls_url; asked for in the speed job), lucide-react (icons, ISC licence; added at Faridat's request in the "catchy and memorable" job), jspdf (MIT; makes the CV's PDF) and @expo-google-fonts/noto-sans (the Noto Sans font files inside that PDF, SIL OFL; both allowed by Faridat in the "CV templates" job and loaded ONLY when a learner taps Download PDF)
(@supabase/supabase-js was REMOVED in the speed job: it was a third of our JavaScript. api.ts now calls Supabase login and Storage directly with fetch.)
Backend: fastapi, uvicorn, sqlalchemy, psycopg, pydantic-settings, pyjwt[crypto], httpx, pytest, pillow (checks portfolio pictures and removes their location data; allowed by Faridat in the "portfolio form" job) Ask me before adding any other library.
Files (keep it small)

Only these files may exist, plus the setup files Vite creates (package.json, vite.config.ts, tsconfig files, index.html, public/):

frontend/public/sw.js   the service worker: keeps the app's own files so the app opens with no internet (added in the "offline downloads" job; it never keeps videos or backend answers)
frontend/public/fonts/   our own font files (.woff2, Latin letters only): Inter and Plus Jakarta Sans, both free under the SIL Open Font Licence (added in the speed job; no Google Fonts links); the certificate's own fonts Cormorant Garamond (600, italic 500) and Pinyon Script (Latin and Latin-extended) and Herr Von Muellerhoff (Latin; the handwritten signature), also SIL Open Font Licence (added in the certificate job; they only load when a certificate is on the screen)
frontend/public/course.json   the PUBLIC course content (lessons, video links, quiz questions without answers), written by backend/seed.py (added in the speed job)
frontend/public/posters/   one small WebP picture (1280x720, under 40 KB) per lesson video plus manifest.json, drawn by tools/make_posters.py from the lesson thumbnail (added in the "lesson thumbnails" job; used as the video's poster and in link previews)
frontend/public/illustrations/   our SVG pictures for the landing page, empty states and the level-up screen (added in the "catchy and memorable" job), and the navy "liquid light" gradient pictures with a soft orange glow, fluid-wide, fluid-tall and fluid-card, as .avif and .webp (under 80 KB each; painted by a laptop-only script; added in the "rebrand" job and repainted in the "Navy & Sunset" job)
frontend/src/
  main.tsx          app starts here (Vite creates it)
  App.tsx           routes + layout (bottom tab bar on phone,
                    sidebar on laptop)
  index.css         colours and fonts
  components/Steppy.tsx  the ONE component that draws Steppy, the mascot (and his speech bubble), made from the SVGs in design/steppy/ (added in the "Steppy" job)
  api.ts            all calls to the backend + Supabase login
  screens/  Welcome.tsx, SignUp.tsx, ChooseTrack.tsx, Home.tsx,
            Learn.tsx, Lesson.tsx, Build.tsx, Project.tsx,
            Opportunities.tsx, OpportunityDetail.tsx, Guide.tsx,
            Certificate.tsx, Portfolio.tsx, PortfolioForm.tsx (the portfolio details form; added in the "portfolio form" job), CV.tsx (the CV builder; added in the CV builder job), Profile.tsx, Downloads.tsx, Admin.tsx
backend/
  main.py           all API routes
  database.py       database connection + tables
  ai.py             AI Guide + Project Coach
  content.json      ALL lesson content: tracks, modules, chapters, video
                    links, practice tasks, quizzes (Faridat updates it)
  seed.py           loads content.json into the database, then writes frontend/public/course.json
  migrations/       plain SQL files to run in Supabase by hand (001_speed_indexes.sql; added in the speed job; 002_video_streaming.sql; 003_track_interest.sql, the "Notify me" table, added in the track picker job; 004_fresh_start.sql, a one-time cleanup of the learner tables, added in the sign-up job; 005_admin.sql, the admin-area tables, added in the admin job; 006_cv.sql, the private CV table with row level security, which MUST be run by hand, added in the CV builder job; 007_portfolio.sql, the portfolio tables with row level security and the private "portfolio" bucket, which MUST be run by hand, added in the portfolio form job)
  test_main.py      tests
  requirements.txt
  .env.example      names of the settings needed (no real values)
BUILD_PROMPTS.md (the build plan: read it, never edit it),
AGENTS.md, AGENT_LOG.md, README.md, CODE_GUIDE.md,
render.yaml, DEPLOY.md, frontend/wrangler.jsonc and frontend/public/_headers (Stage 9 / first deployment; the website is a Cloudflare Worker with static assets, and frontend/vercel.json is gone),
design/ (reference only, never edit),
docs/design-research.md (design research notes),
docs/email-templates/ (README.md, confirm-signup.html: the Supabase email for the 6-digit sign-up code, pasted into Supabase by hand; added in the "sign in with a code" job)
tools/make_posters.py (helper script for Faridat's laptop only, NOT part of the app: draws the poster WebP of every lesson with headless Chrome + ffmpeg; seed.py runs it for you when it can; added in the "lesson thumbnails" job)
tools/make_captions.py (helper script for Faridat's laptop only, NOT part of the app: makes .vtt captions with faster-whisper)
tools/prepare_video.py (helper script for Faridat's laptop only, NOT part of the app: makes the HLS stream of a lesson video, uploads it to R2, finds slide changes and makes captions; added in the speed job)
hls-output/ and videos/ (her laptop's working folders for prepare_video.py; both are in .gitignore and never committed)

Never create any other file or folder without asking me first. No extra component, helper or utils files: if a piece repeats, make a small function inside the same file.

Code style
Simple, beginner-readable code. No clever tricks.
A short comment above every function saying what it does.
Clean and safe: handle errors, show friendly error messages, never put secrets in code, check who is logged in on every private route.
Real <button>, <a>, <label> elements. Text contrast at least 4.5:1. Buttons at least 44px tall.
Branch rule (added in the "certificate, landing and phone polish" job)
Work only on the "dev" branch. Before starting any job, run: git branch --show-current. If it is not "dev", stop and tell Faridat. Never work on main, never push, never merge.
Working style
Build in the order of the stages in BUILD_PROMPTS.md.
After EACH stage: run the tests, lint and build, fix all errors, then commit locally with a message like "Stage 3: login".
Stop and wait for me only when the start prompt says so, or when you need something only I can do (accounts, keys, content).
When you stop, tell me in simple words: which files changed, what each does, how data flows between them, how I can test it (exact commands and which folder), and anything I must do by hand.
Never delete files without asking me first.
Never read, print or change backend/.env or frontend/.env.local.
Never run git push or deploy anything.
Log every step in AGENT_LOG.md.
Design
Match the layout of the screens in design/ (PNG pictures + HTML code). The colours changed in the rebrand job (below); the sizes and spacing still follow the HTML.
Colours ("Navy & Sunset", the second rebrand job; it replaces the Health ID blue #1570EF): Deep Navy #0B1533 (main text, dark panels, the logo steps), Midnight Blue #1B2B5C (the second colour of navy gradients), Sunset Orange #F97316 (progress bars, highlights, Steppy, the logo's top step; NEVER behind white text, 2.8:1), Burnt Orange #C2410C (ALL main buttons with white text, links; hover #9A3412), Cream #FAFAF8 (page background, no pure white pages), White #FFFFFF (cards and inputs), Mist #F1F3F8 (soft sections, secondary cards), Peach #FFEDD5 with Rust #9A3412 text (streak/XP badges, success), Slate #475467 (body text), Soft grey #64748B (labels and hints, ONLY on cream or white), borders #E2E6EF / #CBD2E0, Seal gold #C9973C (the certificate seal only). Focus ring #EA580C (3.4:1 on cream). Dark mode: background #0B1220, cards #131C33, text #E7ECF7, muted #A3AEC6, borders #26314F, main buttons #C2410C, highlights and links #FB923C. Navy = calm and trust, orange = action and celebration, cream = space. Mistakes and warnings are red (#B42318 on #FEF3F2), never orange. All text pairs pass WCAG AA (checked by a script that reads the real colours of every screen, see AGENT_LOG.md).
Fonts: Plus Jakarta Sans (headings + logo), Inter (text). Both are free (Google Fonts, open licence).
Name: Skillstair. Logo: the building blocks in design/.
Mobile-first (375px) and must also look good on a laptop (1280px).
Motion: animate only transform and opacity, keep most animations under 0.6 seconds, never block reading or clicking, no video backgrounds or big animation files, and show everything with no movement when the device has "reduce motion" on.
Names, numbers and [placeholders] in the design are examples only.
Design rules (added 31 Dec 2026; follow them in every later task)
"Design the UI like a senior product designer at a top company would. It must look modern, clean and professional, and never AI-generated or like a template.
Use one accent color with neutral tones, one good font, consistent spacing, and perfect alignment. Keep every screen simple, with one clear main action.
Do not use purple or blue gradients, glowing effects, emojis as icons, too many rounded cards, or generic marketing text.
Use realistic content, make it work well on mobile and desktop, and include hover, loading, empty and error states.
Before showing me, review your design critically and fix anything that looks generic, unbalanced or unfinished."
Our identity stays: orange is the accent, navy and cream are the neutrals. Keep the logo and Steppy. Never invent learners, reviews or numbers.
Where these rules and older lines above disagree (for example the navy gradient pictures, the button glow or matching design/), these rules win.
Exception: the landing page (the first page in Welcome.tsx) keeps its original style from before the redesign (navy gradient pictures, button glow, demos and animations). Those styles sit under ".landing" in index.css; keep them there. Its text stays small (main heading 40px laptop / 30px phone, section headings 28px / 22px, body 16px, nothing under 12px). Landing previews show no "Example" labels and no invented learners, numbers or listings. The certificate keeps its "EXAMPLE" mark.
Version 1 scope

IN: welcome, sign up/in, choose one track, learning path, lessons (the video must be watched to the end before "Mark chapter done"), 3 projects with an AI Project Coach, opportunities (added by admin only, with a required "How you checked it" note), AI Guide that answers ONLY from our database, certificate, public portfolio + CV.

IN (added in the "Talk to a mentor" job): a "Talk to a mentor" button that opens WhatsApp, for signed-in learners only, with the number kept in backend settings (never in code, frontend files or logs).

OUT (do not build): any other WhatsApp feature, mentor chat inside Skillstair, an agent that searches the internet.

Never invent opportunities, deadlines, links, video links or lesson content. Leave them empty and tell me what to fill in.