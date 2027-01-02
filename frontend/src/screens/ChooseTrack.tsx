import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronLeft } from 'lucide-react'
import { changeAll, glue, goalChoices, hot, hoursButton, hourChoices, send, useCourse, useGet, type Row } from '../api'
import { LoadError, Logo } from './Welcome'

// The look of one tap-to-choose button (used for goals and hours, here and on the Profile page)
const chipClass = (on: boolean) => `min-h-11 rounded-xl border-2 px-4 text-base font-semibold ${on ? 'border-brand bg-pale text-link' : 'border-line bg-card text-ink hover:border-line-dark'}`

// "What do you want to reach?" as buttons. The chosen one shows as pressed; tapping it again clears it.
export function GoalChoices({ value, onChange }: { value: string; onChange: (goal: string) => void }) {
  return (
    <div role="group" aria-label="Your goal" className="flex flex-wrap gap-2">
      {goalChoices.map((goal) => {
        const on = value === goal
        return <button key={goal} type="button" aria-pressed={on} onClick={() => onChange(on ? '' : goal)} className={chipClass(on)}>{goal}</button>
      })}
    </div>
  )
}

// "How many hours a week can you study?" as buttons. Tapping the chosen one again clears it.
export function HoursChoices({ value, onChange }: { value: number | null; onChange: (hours: number) => void }) {
  const chosen = hoursButton(value)
  return (
    <div role="group" aria-label="Hours per week" className="flex flex-wrap gap-2">
      {hourChoices.map((hours) => {
        const on = chosen === hours
        return <button key={hours} type="button" aria-pressed={on} onClick={() => onChange(on ? 0 : hours)} className={`${chipClass(on)} min-w-24`}>{hours === 10 ? '10+ hours' : `${hours} hours`}</button>
      })}
    </div>
  )
}

// The short message from useToast ("Saved" or a "Couldn't save" message), shown at the top of the screen
export function Toast({ toast }: { toast: { ok: boolean; text: string } | null }) {
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4 lg:top-6">
      <p role={toast.ok ? 'status' : 'alert'} className={`rise rounded-full border border-white/25 px-5 py-3 text-sm font-semibold shadow-lg ${toast.ok ? 'bg-night text-white' : 'bg-danger-tint text-danger-text'}`}>{toast.ok && <Check size={16} aria-hidden="true" className="mr-1.5 inline" />}{toast.text}</p>
    </div>
  )
}

// 390 minutes -> "6 h 30 min", 45 -> "45 min"
function hoursAndMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`
}

// 1 -> "1 lesson", 41 -> "41 lessons"
const count = (number: number, word: string) => `${number} ${word}${number === 1 ? '' : 's'}`

// The thin progress bar with its words ("12 of 41 lessons")
function TrackProgress({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex flex-col gap-2">
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-soft"><span className="fill block h-full rounded-full bg-accent" style={{ width: `${(done / total) * 100}%` }} /></span>
      <span className="text-sm text-muted">{done === 0 ? `Not started · ${count(total, 'lesson')}` : done >= total ? `All ${count(total, 'lesson')} done` : `${done} of ${count(total, 'lesson')} done`}</span>
    </span>
  )
}

// The track drawn as a staircase, like the Skillstair logo: one step for each module, filled as far as the learner has climbed.
// full = how full each step is, from 0 to 1.
function TrackSteps({ full }: { full: number[] }) {
  return (
    <span aria-hidden="true" className="flex h-14 w-32 shrink-0 items-end gap-1 lg:h-16 lg:w-full">
      {full.map((part, i) => (
        <span key={i} className="relative min-w-0 flex-1 overflow-hidden rounded-sm bg-line" style={{ height: `${25 + (75 * i) / Math.max(full.length - 1, 1)}%` }}>
          <span className="absolute inset-0 origin-bottom bg-accent" style={{ transform: `scaleY(${part})` }} />
        </span>
      ))}
    </span>
  )
}

// The first sentence of a track's summary: one line for the list (the track's own page shows all of it)
const firstSentence = (text: string) => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text

// One track in the catalogue: title and one line, then level and size, then the staircase with the learner's progress.
// The whole card is a link. On a laptop the three parts stand in columns, so the tracks are easy to compare.
// path = the learner's own progress (only for the track they are studying).
function TrackCard({ track, done, path, mine, told }: { track: Row; done: number; path: Row | null; mine: boolean; told: boolean }) {
  const open = track.status === 'active'
  // Their own track: the real steps. Another track: its lessons are finished in order, so the steps fill from the left.
  const full: number[] = path
    ? path.steps.filter((step: Row) => step.kind === 'module').map((step: Row) => step.done / step.total)
    : Array.from({ length: track.modules ?? 0 }, (_, i) => Math.min(Math.max((done / track.lessons) * track.modules - i, 0), 1))
  const words = !open ? (told ? "We'll let you know" : 'Not open yet') : done === 0 ? 'Not started' : done >= track.lessons ? 'All lessons done' : `${done} of ${count(track.lessons, 'lesson')}`
  return (
    <Link to={`/track?open=${track.id}`} className="lift-card group grid gap-4 rounded-3xl border border-line bg-card p-5 lg:grid-cols-[minmax(0,1fr)_13rem_10rem] lg:items-center lg:gap-10 lg:px-7 lg:py-6">
      <span className="flex min-w-0 flex-col gap-1.5">
        {mine && <span className="text-sm font-semibold text-link">Your track</span>}
        <span className="h2 group-hover:text-link">{track.title}</span>
        {track.summary && <span className="lead">{firstSentence(track.summary)}</span>}
      </span>
      <span className="flex flex-col gap-0.5 text-sm text-muted">
        {track.lessons > 0 && <span className="font-semibold text-ink">{track.modules > 0 && `${count(track.modules, 'module')}, `}{count(track.lessons, 'lesson')}</span>}
        {track.level && <span>{track.level}</span>}
      </span>
      <span className="flex items-end justify-between gap-4 border-t border-line pt-4 lg:flex-col lg:items-stretch lg:gap-2 lg:border-0 lg:pt-0">
        <span className="text-sm text-muted lg:order-last">{words}</span>
        {full.length > 0 && <TrackSteps full={full} />}
      </span>
    </Link>
  )
}

// Grey boxes in the shape of the catalogue while it loads
function TracksSkeleton() {
  return (
    <div role="status" aria-label="Getting the tracks ready..." className="mx-auto flex max-w-5xl flex-col gap-4 px-5 pt-20 lg:pt-24">
      <div className="h-8 w-2/3 max-w-sm rounded-xl skeleton" />
      <div className="h-5 w-full max-w-md rounded-xl skeleton" />
      {[1, 2, 3, 4, 5].map((n) => <div key={n} className="h-64 rounded-3xl skeleton lg:h-34" />)}
    </div>
  )
}

// One lesson of the curriculum: number, title, and its length when it is known.
// It is a link only when the learner can really open it (`state` comes from their own path); every other lesson is a line to read.
function CurriculumRow({ lesson, state }: { lesson: Row; state?: Row }) {
  const body = (
    <>
      <span className="w-6 shrink-0 text-sm text-muted tabular-nums">{state?.done ? <Check size={18} role="img" aria-label="Done" className="text-link" /> : lesson.position}</span>
      <span className="min-w-0 flex-1 text-base group-hover:text-link">{lesson.title}</span>
      {lesson.duration_min > 0 && <span className="shrink-0 text-sm text-muted">{lesson.duration_min} min</span>}
    </>
  )
  const look = 'flex min-h-12 items-center gap-3 py-2.5'
  if (state?.open) return <Link to={`/lesson/${lesson.id}`} {...hot(`/lesson/${lesson.id}`)} className={`group ${look}`}>{body}</Link>
  return <div className={look}>{body}</div>
}

// The whole curriculum: every module with all its lessons
function Curriculum({ track, path, course }: { track: Row; path: Row | null; course: ReturnType<typeof useCourse> }) {
  const { file, failed, retry } = course
  if (track.lessons === 0) {
    return (
      <section aria-labelledby="empty-heading" className="border-t border-line pt-6">
        <h2 id="empty-heading" className="h2">The curriculum is on its way</h2>
        <p className="lead mt-1">We're still planning this track. Its modules and lessons will be listed here.</p>
      </section>
    )
  }
  const lessons: Row[] = file?.tracks.find((t: Row) => t.id === track.id)?.lessons ?? []
  if (failed || (file && lessons.length === 0)) return <LoadError text="We couldn't load the curriculum. Check your internet and try again." retry={retry} />
  if (!file) return <div role="status" aria-label="Getting the curriculum ready..." className="flex flex-col gap-3">{[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="h-11 rounded-xl skeleton" />)}</div>

  // The lessons grouped by module, in order
  const modules: { title: string; lessons: Row[] }[] = []
  for (const lesson of lessons) {
    if (modules[modules.length - 1]?.title !== lesson.module) modules.push({ title: lesson.module, lessons: [] })
    modules[modules.length - 1].lessons.push(lesson)
  }
  // What this learner may open (only known for the track they are studying)
  const states = new Map<number, Row>((path?.steps ?? []).filter((step: Row) => step.kind === 'module').flatMap((step: Row) => step.chapters).map((c: Row) => [c.id, c]))
  return (
    <section aria-labelledby="curriculum-heading" className="flex flex-col gap-8">
      <div>
        <h2 id="curriculum-heading" className="h2">Curriculum</h2>
        <p className="mt-1 text-base text-muted">{count(modules.length, 'module')}, {count(lessons.length, 'lesson')}</p>
      </div>
      {modules.map((module, i) => (
        <section key={module.title} aria-labelledby={`module-${i}`}>
          <div className="flex items-baseline justify-between gap-4 border-b border-line-dark pb-2.5">
            <h3 id={`module-${i}`} className="h3">Module {i + 1}: {module.title}</h3>
            <span className="shrink-0 text-sm text-muted">{count(module.lessons.length, 'lesson')}</span>
          </div>
          <ol className="divide-y divide-line">{module.lessons.map((lesson) => <li key={lesson.id}><CurriculumRow lesson={lesson} state={states.get(lesson.id)} /></li>)}</ol>
        </section>
      ))}
    </section>
  )
}

// "Tell me when it's ready" for a track that is not open yet. Saved once for each learner.
function NotifyButton({ track, told }: { track: Row; told: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Saves the learner's interest, and remembers it on every screen
  async function notify() {
    setBusy(true)
    setError('')
    try {
      await send('POST', `/api/tracks/${track.id}/notify`)
      changeAll('/api/me', (data) => ({ ...data, notify_tracks: [...(data.notify_tracks ?? []), track.id] }))
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  return (
    <div role="status" className="flex flex-col gap-2">
      {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
      {told ? <p className="flex min-h-12 items-center gap-2 font-semibold"><Check size={20} aria-hidden="true" className="shrink-0 text-link" />We'll let you know when it opens</p>
        : <button type="button" onClick={notify} disabled={busy} className="btn-main">{busy ? 'Saving...' : "Notify me when it's ready"}</button>}
    </div>
  )
}

// One track, opened: what it is, the facts, and its whole curriculum. The one main button starts it, goes back to the learner's path, or asks to be told.
// mine = the learner's own track. studying = they already have a track, so no other one can be chosen.
function TrackPage({ track, path, mine, studying, told, busy, error, onStart }: { track: Row; path: Row | null; mine: boolean; studying: boolean; told: boolean; busy: boolean; error: string; onStart: () => void }) {
  const open = track.status === 'active'
  const course = useCourse()
  const lessons: Row[] = course.file?.tracks.find((t: Row) => t.id === track.id)?.lessons ?? []
  // The total time is only shown when every lesson has a length (otherwise it would be too small)
  const minutes = lessons.every((l) => l.duration_min) ? lessons.reduce((sum, l) => sum + l.duration_min, 0) : 0
  const facts = [['Level', track.level], ['You need', track.device], ['Video', minutes > 0 ? hoursAndMinutes(minutes) : '']].filter(([, value]) => value)
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-14">
      <header className="lg:col-span-2">
        {(mine || !open) && <p className={`mb-1 text-sm font-semibold ${mine ? 'text-link' : 'text-muted'}`}>{mine ? 'Your track' : 'Not open yet'}</p>}
        <h1 className="h1">{track.title}</h1>
        {track.summary && <p className="lead mt-1.5">{track.summary}</p>}
      </header>

      <aside aria-label="About this track" className="flex flex-col gap-6 lg:sticky lg:top-8 lg:order-last">
        {path && path.total > 0 && <TrackProgress done={path.done} total={path.total} />}
        {facts.length > 0 && (
          <dl className="flex flex-col gap-3 text-base">
            {facts.map(([name, value]) => <div key={name}><dt className="text-sm text-muted">{name}</dt><dd>{value}</dd></div>)}
          </dl>
        )}
        {track.projects.length > 0 && (
          <div>
            <h2 className="text-sm text-muted">Projects you will build</h2>
            <ul className="mt-1 flex flex-col gap-1 text-base">{track.projects.map((title: string) => <li key={title}>{glue(title)}</li>)}</ul>
          </div>
        )}
        {/* The button sticks to the bottom on a phone; on a laptop it sits under the facts */}
        <div className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t border-line bg-card px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
          {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
          {mine || (open && studying) ? <Link to="/learn" {...hot('/learn')} className="btn-main">{mine && path && path.done > 0 ? 'Continue learning' : 'Go to your path'}</Link>
            : open ? <button type="button" onClick={onStart} disabled={busy} className="btn-main">{busy ? 'Saving...' : 'Choose this track'}</button>
            : <NotifyButton track={track} told={told} />}
        </div>
      </aside>

      <Curriculum track={track} path={path} course={course} />
    </div>
  )
}

// Sign-up steps: 1 choose a track, 2 your goal, 3 your study hours (steps 2 and 3 are skipped when already answered, and can be skipped).
// Step 1 is the Tracks page: a list of cards, and /track?open=<track id> shows one track with its whole curriculum (so the browser's Back button works).
export default function ChooseTrack() {
  const navigate = useNavigate()
  const { data: tracks, error: loadError, reload } = useGet('/api/tracks')
  const { data: me } = useGet('/api/me')
  // The learner's own progress. The page does not wait for it: without it the cards simply show no progress yet.
  const { data: learn, error: learnError } = useGet('/api/learn')
  const [address] = useSearchParams()
  const openId = address.get('open')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<'track' | 'goal' | 'hours'>('track')
  // Which questions to ask: decided when the track is saved, so the list does not change while answering
  const [ask, setAsk] = useState<{ goal: boolean; hours: boolean } | null>(null)
  const [goal, setGoal] = useState('')
  const [hours, setHours] = useState<number | null>(null)

  // Opening a track, going back to the list, or the next question starts at the top of the page
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [openId, step])

  if (loadError) return <div className="page-narrow p-5"><LoadError text={loadError} retry={reload} /></div>
  if (!tracks || !me || (!learn && !learnError)) return <TracksSkeleton />
  const told: string[] = me.notify_tracks ?? []
  const mine: string = me.track_id ?? learn?.track?.id ?? ''
  // The learner's own track first, then the open ones, then those with a curriculum, then the rest. In each group, the track with the most videos comes first.
  const rank = (t: Row) => (t.id === mine ? 0 : t.status === 'active' ? 1 : t.lessons > 0 ? 2 : 3)
  const list: Row[] = [...(tracks as Row[])].sort((a, b) => rank(a) - rank(b) || (b.videos ?? 0) - (a.videos ?? 0))
  const chosen: Row | undefined = list.find((t) => t.id === openId)

  const unanswered = { goal: !me.goal, hours: !me.hours_per_week }
  const questions = ask ?? unanswered
  const total = 1 + (questions.goal ? 1 : 0) + (questions.hours ? 1 : 0)
  const number = step === 'track' ? 1 : step === 'goal' ? 2 : questions.goal ? 3 : 2

  // Goes to the step after this one (Home when there are no more questions)
  function next(from: 'track' | 'goal' | 'hours', asked = questions) {
    setError('')
    if (from === 'track' && asked.goal) setStep('goal')
    else if (from !== 'hours' && asked.hours) setStep('hours')
    else navigate('/home')
  }

  // Saves the chosen track, then shows the next question (or goes Home)
  async function saveTrack() {
    if (!chosen || mine) return // a learner who has a track stays in it
    setBusy(true)
    setError('')
    try {
      await send('PUT', '/api/me/track', { track_id: chosen.id })
      setAsk(unanswered)
      setBusy(false)
      next('track', unanswered)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  // Saves the goal or the hours into the profile (when Continue is tapped), then goes on
  async function saveAnswer(from: 'goal' | 'hours') {
    const change = from === 'goal' ? { goal: goal.trim() } : { hours_per_week: hours ?? 0 }
    setBusy(true)
    try {
      await send('PUT', '/api/me', change)
      changeAll('/api/me', (data) => ({ ...data, ...change }))
      setBusy(false)
      next(from)
    } catch {
      setError("We couldn't save that. Try again?")
      setBusy(false)
    }
  }

  // The track is saved before the questions, so the first question has no way back to choosing a track
  const firstQuestion = step !== 'track' && !(step === 'hours' && questions.goal)

  // The Back button: one step back, or out of this screen from the first step
  function back() {
    setError('')
    if (step === 'hours') setStep('goal')
    else if (chosen) navigate('/track')
    else navigate(-1)
  }

  return (
    <div className={`mx-auto flex min-h-screen flex-col gap-3.5 px-5 pt-4 pb-44 lg:pt-8 lg:pb-16 ${step === 'track' ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <div className="flex items-center justify-between">
        {firstQuestion ? <span className="min-h-11" /> : <button type="button" onClick={back} aria-label={step === 'track' && chosen ? undefined : 'Back'} className="-ml-2 flex min-h-11 min-w-11 items-center gap-1 font-semibold text-muted hover:text-ink">
          <ChevronLeft size={22} aria-hidden="true" />{step === 'track' && chosen && 'All tracks'}
        </button>}
        <Logo />
      </div>

      <div>
        {total > 1 && !(step === 'track' && chosen) && <p className="eyebrow">Step {number} of {total}</p>}
        {step === 'track' && !chosen && <><h1 className="h1">{mine ? 'Tracks' : 'What do you want to learn first?'}</h1><p className="lead mt-1.5">{mine ? 'Open a track to see every lesson.' : 'Open a track to see every lesson, then choose the one you want to learn.'}</p></>}
        {step === 'goal' && <><h1 className="h1">What do you want to reach?</h1><p className="mt-1.5 text-base leading-normal text-muted">Steppy uses this to give you better advice. Tap one, or skip for now.</p></>}
        {step === 'hours' && <><h1 className="h1">How many hours a week can you study?</h1><p className="mt-1.5 text-base leading-normal text-muted">Steppy uses this to give you better advice. Tap one, or skip for now.</p></>}
      </div>

      {step === 'goal' && <GoalChoices value={goal} onChange={setGoal} />}
      {step === 'hours' && <HoursChoices value={hours} onChange={(h) => setHours(h || null)} />}

      {step === 'track' && !chosen && (
        list.length > 0 ? (
          <div className="mt-3 flex flex-col gap-3 lg:gap-4">
            {list.map((t) => <TrackCard key={t.id} track={t} mine={t.id === mine} done={t.id === mine ? learn?.done ?? 0 : learn?.done_by_track?.[t.id] ?? 0} path={t.id === mine && learn?.steps ? learn : null} told={told.includes(t.id)} />)}
          </div>
        ) : <p className="lead mt-3">There are no tracks to show right now. Please come back later.</p>
      )}
      {step === 'track' && chosen && <TrackPage key={chosen.id} track={chosen} path={chosen.id === mine ? learn ?? null : null} mine={chosen.id === mine} studying={Boolean(mine)} told={told.includes(chosen.id)} busy={busy} error={error} onStart={saveTrack} />}
      {step !== 'track' && error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}

      {/* The Continue bar of the two questions sticks to the bottom on a phone; on a laptop it sits under the choices */}
      {step !== 'track' && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-1 lg:max-w-none lg:flex-row lg:justify-end lg:gap-4">
            <button type="button" onClick={() => next(step)} disabled={busy} className="link order-2 flex min-h-11 items-center lg:order-1">Skip for now</button>
            <button type="button" onClick={() => saveAnswer(step)} disabled={busy || (step === 'goal' ? !goal.trim() : !hours)} className="btn-main order-1 h-14 text-base lg:order-2 lg:w-auto lg:px-10">Continue</button>
          </div>
        </div>
      )}
    </div>
  )
}
