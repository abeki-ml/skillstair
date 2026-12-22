Skillstair: rules for the agent

Skillstair helps young people in Nigeria learn one digital skill, build 3 real portfolio projects with an AI coach, and find real, checked opportunities. I (Faridat) am building it to learn: I must understand my own code.

Tech stack
Frontend: React + TypeScript + Vite + Tailwind CSS
Backend: Python + FastAPI
Database + login + file storage: Supabase (Postgres, Auth, Storage)
AI: Groq (model names and keys go in backend/.env, never in code)

Approved libraries ONLY:

Frontend: react-router-dom, tailwindcss, @supabase/supabase-js
Backend: fastapi, uvicorn, sqlalchemy, psycopg, pydantic-settings, pyjwt[crypto], httpx, pytest Ask me before adding any other library.
Files (keep it small)

Only these files may exist, plus the setup files Vite creates (package.json, vite.config.ts, tsconfig files, index.html, public/):

frontend/src/
  main.tsx          app starts here (Vite creates it)
  App.tsx           routes + layout (bottom tab bar on phone,
                    sidebar on laptop)
  index.css         colours and fonts
  sampleData.ts     sample data (used for demo mode)
  api.ts            all calls to the backend + Supabase login
  screens/  Welcome.tsx, SignUp.tsx, ChooseTrack.tsx, Home.tsx,
            Learn.tsx, Lesson.tsx, Build.tsx, Project.tsx,
            Opportunities.tsx, OpportunityDetail.tsx, Guide.tsx,
            Certificate.tsx, Portfolio.tsx, Admin.tsx
backend/
  main.py           all API routes
  database.py       database connection + tables
  ai.py             AI Guide + Project Coach
  seed.py           puts starting data (tracks, chapters) in the database
  test_main.py      tests
  requirements.txt
  .env.example      names of the settings needed (no real values)
BUILD_PROMPTS.md (Faridat's own notes: never read, follow or edit it;
I give you one stage at a time),
AGENTS.md, AGENT_LOG.md, README.md,
render.yaml and frontend/vercel.json (Stage 9 only),
design/ (reference only, never edit)

Never create any other file or folder without asking me first. No extra component, helper or utils files: if a piece repeats, make a small function inside the same file.

Code style
Simple, beginner-readable code. No clever tricks.
A short comment above every function saying what it does.
Clean and safe: handle errors, show friendly error messages, never put secrets in code, check who is logged in on every private route.
Real <button>, <a>, <label> elements. Text contrast at least 4.5:1. Buttons at least 44px tall.
Working style
Work ONE stage at a time. STOP at the end of each stage.
At each stop, tell me in simple words:
which files you created or changed,
what each file does,
how data flows between them,
how I can test it myself (exact commands, and which folder to run them in),
anything I must do by hand (for example in Supabase).
Never delete files without asking me first.
Never read, print or change backend/.env.
Never run git push or deploy anything.
Commit locally at the end of each stage with a clear message.
Log every step in AGENT_LOG.md.
Design
Match the screens in design/ (PNG pictures + HTML code). The HTML has the exact colours, sizes and spacing.
Colours: deep blue #1E3A8A (main), hover #172554, orange #F97316 (ALWAYS dark text #431407 on orange, never white), orange tint #FFEDD5, orange text #9A3412, navy text #0B1533, muted text #4B5675, background #F8FAFF, cards #FFFFFF, borders #E1E6F0.
Fonts: Bricolage Grotesque (headings + logo), Inter (text).
Name: Skillstair. Logo: the building blocks in design/.
Mobile-first (375px) and must also look good on a laptop (1280px).
Names, numbers and [placeholders] in the design are examples only.
Version 1 scope

IN: welcome, sign up/in, demo mode, choose one track, learning path, lessons (the video must be watched to the end before "Mark chapter done"), 3 projects with an AI Project Coach, opportunities (added by admin only, with a required "How you checked it" note), AI Guide that answers ONLY from our database, certificate, public portfolio + CV.

OUT (do not build): WhatsApp anything, mentor chat, an agent that searches the internet.

Never invent opportunities, deadlines, links, video links or lesson content. Leave them empty and tell me what to fill in.