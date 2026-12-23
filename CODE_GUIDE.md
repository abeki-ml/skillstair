# Skillstair code guide

A short map of the code, in simple words.

## Which file runs first?

- **Website (frontend):** `index.html` loads `src/main.tsx`, which starts `src/App.tsx`. `App.tsx` decides which screen to show.
- **Server (backend):** `uvicorn main:app` loads `backend/main.py`. When it starts, it creates the database tables.

## How data flows

Example: a learner opens the Learn tab.

1. `screens/Learn.tsx` calls `useGet('/api/learn')` from `api.ts`.
2. `api.ts` finds the login token (Supabase) and sends the request to the backend.
3. `main.py` receives it. It checks the token and finds the learner. It reads the lessons and progress from the database (tables in `database.py`) and sends back JSON.
4. `api.ts` hands the JSON to the screen, and the screen shows it.

Saving works the same way in the other direction. For example, "Check my answers" in a lesson goes screen, then `api.ts`, then `main.py`, then the database.

**Demo mode:** `api.ts` never calls the backend. It answers from `sampleData.ts`, and anything that would save data shows a friendly message instead.

**AI:** `main.py` calls `ai.py`, which asks Groq. The Guide can only use facts the backend looks up in our own database.

## Frontend: `frontend/src/`

| File | What it does |
|---|---|
| `main.tsx` | Starts React and turns on the router. |
| `App.tsx` | All the routes. Sends logged-out people to Welcome. Draws the laptop sidebar and the phone tab bar, and the demo banner. |
| `index.css` | Colours, fonts, and the shared look for cards, buttons and inputs. Also the small motion helpers: `.rise` (slide up), `.pop`, `.fill` (bar grows), `.shake`, `.wobble`, `.shine`, `.lift` (hover). They only move transform and opacity, and stop when the phone has "reduce motion" on. |
| `api.ts` | Every call to the backend, plus sign up / sign in / sign out with Supabase. Also the demo-mode switch. |
| `sampleData.ts` | Fake-but-realistic answers for demo mode. |

Screens (`screens/`):

| File | What it does |
|---|---|
| `Welcome.tsx` | The landing page: hero, how it works, tracks, projects, certificate, checked opportunities, FAQ and footer. |
| `SignUp.tsx` | Sign up, sign in and forgot password. |
| `ChooseTrack.tsx` | Pick your track. Only Machine Learning is open. The rest say "Coming soon". |
| `Home.tsx` | Your next step, streak, week, project progress and matched opportunities. |
| `Learn.tsx` | The learning path (modules and chapters). Also the final quiz at `/learn/quiz`. |
| `Lesson.tsx` | The lesson page. Laptop: the course outline on the left (own scroll), the lesson on the right, a fixed bottom bar with Previous and Continue. Phone: the outline is a bottom sheet opened by the progress button ("15%"). The lesson shows the title, "How this lesson works", the video (skip, download, share), a transcript, the knowledge check (2 of 3 to pass, unlimited retakes) and the practice task. Continue stays disabled until the lesson is done. Small functions inside: `Outline`, `LessonRow`, `Staircase` (the staircase picture and learner dot), `Tick`, `Padlock`, `Badge`, `Confetti`, `Celebration`. |
| `Build.tsx` | Your 3 projects and which are locked. |
| `Project.tsx` | One project: brief, milestones, and the AI Project Coach chat. |
| `Opportunities.tsx` | The list of checked opportunities, with search and filters. |
| `OpportunityDetail.tsx` | One opportunity, how we checked it, and save / apply. |
| `Guide.tsx` | The AI Guide chat. |
| `Certificate.tsx` | Your certificate. The same file also shows the public page `/verify/:id`. |
| `Portfolio.tsx` | Your public portfolio and CV (print to PDF). |
| `Admin.tsx` | Admin only: add and edit opportunities, upload flyers, score submitted projects. |

## Backend: `backend/`

| File | What it does |
|---|---|
| `main.py` | All API routes. Checks the login token on every private route. Applies the rules: chapters in order (admins can open any), the next lesson opens only after the quick check is passed (checked here, not just on screen), project unlocks, certificate marks. |
| `database.py` | Reads settings from `.env`, connects to the database, and defines the tables. |
| `ai.py` | Talks to Groq for the Project Coach and the Guide. Applies the hourly limit. The Guide only answers from our database. |
| `content.json` | All lesson content: tracks, modules, chapters, video links, practice tasks, quizzes, projects. **Faridat edits this file.** |
| `seed.py` | Copies `content.json` into the database. Safe to run again after you edit the file. |
| `test_main.py` | Automatic tests (they use a throwaway database and a fake AI). |
| `requirements.txt` | The Python libraries. |
| `.env.example` | The names of the settings you need, with no real values. |

## Other files

- `AGENT_LOG.md`: a log of every step.
- `README.md`: how to run and deploy.
- `render.yaml`: backend deploy settings (Render).
- `frontend/vercel.json`: frontend deploy settings (Vercel). It forwards `/api` to the backend.

## Motion
The app uses one animation library, `motion` (Framer Motion). `main.tsx` wraps the app in `LazyMotion` and `MotionConfig reducedMotion="user"`. Screens use `m.div`, `m.li` etc. (never `motion.div`) for things that need timing: the landing logo building itself and scroll reveals in `Welcome.tsx`, the page fade in `App.tsx`, the confetti and padlock in `Lesson.tsx`, and the progress ring in `Learn.tsx`. Simple effects use the CSS classes in `index.css` instead. The lesson page saves the finished lesson's id in `sessionStorage` (`justDone`) so the Learn page can pop its tick.

## The lesson page and its data
`GET /api/chapters/{id}` sends everything the page needs in one answer: the lesson, its `transcript`, the questions, `previous_id` / `next_id`, the course title and the whole `outline` (modules, each lesson's state `done` / `open` / `locked`, minutes, whether it has a quiz, and the progress percent). The backend decides the states (`outline_of` in `main.py`), and it also refuses to open a locked lesson, so the lock is not only on the screen. Passing a quiz (`POST /quiz`) or pressing Mark complete (`POST /done`) saves a `ChapterProgress` row for that learner in the database and answers with `first_pass`, `module_done` and `course_done`. The page uses these to play the tick, the padlock, the module badge with confetti, and the "you reached the top" moment. The percent is `done / total x 100`, rounded with .5 going up (`percent_of`).
