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
