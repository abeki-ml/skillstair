import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellRing, BookOpen, BrainCircuit, Bot, ChartColumn, Check, ChevronLeft, ChevronRight, Clock, Cpu, Gauge, Hammer, Laptop, Layers, Megaphone, Workflow, X } from 'lucide-react'
import { changeAll, glue, goalChoices, hoursButton, hourChoices, send, useGet, type Row } from '../api'
import { ThemeToggle } from './Welcome'

// Makes a card lean a little toward the mouse. Only on a laptop with a mouse, and never with "reduce motion".
function lean() {
  const allowed = () => window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches
  return {
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'mouse' || !allowed()) return
      const box = e.currentTarget.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width - 0.5
      const y = (e.clientY - box.top) / box.height - 0.5
      e.currentTarget.style.transform = `perspective(800px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`
    },
    onPointerLeave(e: React.PointerEvent<HTMLElement>) {
      e.currentTarget.style.transform = ''
    },
  }
}

// The look of one tap-to-choose button (used for goals and hours, here and on the Profile page)
const chipClass = (on: boolean) => `min-h-11 rounded-xl border-2 px-4 text-[15px] font-semibold ${on ? 'border-brand bg-pale text-link' : 'border-line bg-card text-ink hover:border-line-dark'}`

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

// The short message from useToast ("Saved ✓" or a "Couldn't save" message), shown at the top of the screen
export function Toast({ toast }: { toast: { ok: boolean; text: string } | null }) {
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4 lg:top-6">
      <p role={toast.ok ? 'status' : 'alert'} className={`rise rounded-full border border-white/25 px-5 py-3 text-sm font-semibold shadow-lg ${toast.ok ? 'bg-night text-white' : 'bg-danger-tint text-danger-text'}`}>{toast.text}</p>
    </div>
  )
}

// One picture for each track (the track's own id picks it; a track we have no picture for gets the stack of layers)
const trackIcons: Record<string, typeof Layers> = { 'machine-learning': BrainCircuit, 'digital-marketing-ai': Megaphone, 'data-analysis': ChartColumn, 'ai-automation-agents': Workflow, 'ai-engineering': Cpu }
const fallbackIcon = Layers

// The orange square with the track's picture (grey when the track is not open yet)
function TrackIcon({ id, soon, size = 'lg' }: { id: string; soon?: boolean; size?: 'lg' | 'md' }) {
  const Icon = trackIcons[id] ?? (id.includes('bot') ? Bot : fallbackIcon)
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-2xl ${size === 'lg' ? 'size-14' : 'size-12'} ${soon ? 'bg-soft text-link' : 'bg-linear-to-br from-brand to-night text-white shadow-md shadow-brand/30'}`}>
      <Icon size={size === 'lg' ? 28 : 24} strokeWidth={1.9} />
    </span>
  )
}

// 390 minutes -> "6 h 30 min", 45 -> "45 min"
function hoursAndMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`
}

// One small fact with its picture ("41 lessons")
function Fact({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return <span className="flex items-center gap-2 text-[15px] font-semibold"><Icon size={18} aria-hidden="true" className="shrink-0 text-link" />{children}</span>
}

// The sheet that opens when someone taps a track that is "Coming soon". On a phone it slides up from the bottom, on a laptop it is a card in the middle.
// It only says what we really know about the track (from our data). The button saves the learner's interest, once.
function NotifySheet({ track, already, onClose, onSaved }: { track: Row; already: boolean; onClose: () => void; onSaved: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(already)

  // Focus goes into the sheet when it opens and back to the card when it closes. Escape closes it, and Tab stays inside it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.focus()
    document.body.style.overflow = 'hidden'
    // Escape closes the sheet wherever the focus is
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      document.body.style.overflow = ''
      opener?.focus()
    }
  }, [onClose])

  // When the button is replaced by "We'll let you know!", the focus comes back to the sheet (so Tab never wanders behind it)
  useEffect(() => {
    if (saved) box.current?.focus()
  }, [saved])

  // Tab and Shift+Tab loop through the buttons of the sheet
  function keys(e: React.KeyboardEvent) {
    if (e.key !== 'Tab' || !box.current) return
    const items = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  // Saves "tell me when it is ready" for this track
  async function notify() {
    setBusy(true)
    setError('')
    try {
      await send('POST', `/api/tracks/${track.id}/notify`)
      setSaved(true)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  const known = track.lessons > 0 || track.projects.length > 0
  return (
    <div onMouseDown={(e) => e.target === e.currentTarget && onClose()} className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 sm:items-center sm:p-6">
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="soon-title" tabIndex={-1} onKeyDown={keys} className="sheet-in flex max-h-[92dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl ring-1 ring-line outline-none sm:rounded-3xl sm:p-6">
        <div aria-hidden="true" className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-line-dark sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <TrackIcon id={track.id} soon />
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:bg-pale hover:text-link"><X size={22} aria-hidden="true" /></button>
        </div>
        <div>
          <span className="inline-flex rounded-full bg-sky px-3 py-1 text-[13px] font-semibold text-accent-text">Coming soon</span>
          <h2 id="soon-title" className="mt-2 h2">{track.title}</h2>
        </div>
        <div className="flex flex-col gap-2">
          <p className="eyebrow">What you will learn</p>
          <p className="text-base leading-normal">{track.summary || "We're still building this track, so we haven't shared what it covers yet. We don't want to guess. Tap the button and we'll tell you the moment it's ready."}</p>
          {track.level && <Fact icon={Gauge}>{track.level}</Fact>}
          {known && track.lessons > 0 && <Fact icon={BookOpen}>{track.lessons} {track.lessons === 1 ? 'lesson' : 'lessons'}</Fact>}
          {known && track.projects.length > 0 && <Fact icon={Hammer}>{track.projects.length} {track.projects.length === 1 ? 'project' : 'projects'} to build</Fact>}
        </div>
        {saved ? (
          <div role="status" className="flex flex-col gap-3">
            <p className="flex items-center gap-3 rounded-2xl bg-pale p-4 font-heading text-lg font-semibold text-link"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-white"><Check size={18} strokeWidth={3} aria-hidden="true" /></span>We'll let you know!</p>
            <button type="button" onClick={onClose} className="btn-outline">Back to the tracks</button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
            <button type="button" onClick={notify} disabled={busy} className="btn-main h-13"><BellRing size={20} aria-hidden="true" />{busy ? 'Saving...' : "Notify me when it's ready"}</button>
            <button type="button" onClick={onClose} className="link flex min-h-11 items-center justify-center text-sm">Maybe later</button>
          </div>
        )}
      </div>
    </div>
  )
}

// One track that is open: a rich card with real numbers. Tapping it chooses it (orange border and a tick).
function OpenTrackCard({ track, on, wide, recommended, onPick }: { track: Row; on: boolean; wide: boolean; recommended: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} {...lean()} className={`tilt rise lift relative flex w-full flex-col gap-4 rounded-3xl border-2 p-5 text-left shadow-card transition-colors active:scale-[0.99] sm:p-6 ${wide ? 'lg:col-span-2 lg:grid lg:grid-cols-[1.05fr_1fr] lg:gap-x-10' : ''} ${on ? 'border-brand bg-pale' : 'border-line bg-card hover:border-line-dark'}`}>
      <span className="flex flex-col gap-4">
        <span className="flex items-start justify-between gap-3">
          <TrackIcon id={track.id} />
          {/* The tick: empty ring when not chosen, an orange circle with a tick when chosen */}
          <span aria-hidden="true" className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? 'border-brand bg-brand text-white' : 'border-line-dark bg-card'}`}>{on && <Check size={16} strokeWidth={3.5} />}</span>
        </span>
        <span className="flex flex-col gap-2">
          {recommended && <span className="w-fit rounded-full bg-sky px-3 py-1 text-[13px] font-semibold text-accent-text">Recommended for beginners</span>}
          <span className="h2">{track.title}</span>
          <span className="text-base leading-normal text-muted">{track.summary}</span>
        </span>
      </span>
      <span className="flex flex-col gap-4">
        <span className="grid gap-2.5 rounded-2xl bg-wash p-4 sm:grid-cols-2">
          {track.lessons > 0 && <Fact icon={BookOpen}>{track.lessons} lessons</Fact>}
          {track.minutes > 0 && <Fact icon={Clock}>About {hoursAndMinutes(track.minutes)} of lessons</Fact>}
          {track.level && <span className="sm:col-span-2"><Fact icon={Gauge}>{track.level}</Fact></span>}
        </span>
        {track.projects.length > 0 && (
          <span className="flex flex-col gap-2">
            <span className="eyebrow">You will build {track.projects.length} {track.projects.length === 1 ? 'project' : 'projects'}</span>
            {track.projects.map((title: string, i: number) => (
              <span key={title} className="flex items-center gap-2.5 text-[15px] font-semibold"><span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sky text-xs text-accent-text">{i + 1}</span>{glue(title)}</span>
            ))}
          </span>
        )}
        {track.device && <Fact icon={Laptop}>{track.device}</Fact>}
      </span>
    </button>
  )
}

// One track that is not open yet: a calmer card with a "Coming soon" tag. Tapping it opens the sheet, so it still feels alive.
function SoonCard({ track, told, onOpen }: { track: Row; told: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" className="tilt rise lift flex w-full items-center gap-4 rounded-3xl border-2 border-line bg-card p-4 text-left shadow-card transition-colors active:scale-[0.99] hover:border-line-dark sm:p-5">
      <TrackIcon id={track.id} soon size="md" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="h3">{track.title}</span>
          <span className="rounded-full bg-soft px-2.5 py-0.5 text-[13px] font-semibold text-muted">Coming soon</span>
        </span>
        <span className="text-[15px] leading-snug text-muted">{told ? "You asked us to tell you. We'll let you know!" : track.summary || 'Tap to hear when it is ready.'}</span>
      </span>
      {told ? <Check size={22} aria-hidden="true" className="shrink-0 text-link" /> : <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-muted" />}
    </button>
  )
}

// Sign-up steps: 1 choose a track, 2 your goal, 3 your study hours (steps 2 and 3 are skipped when already answered, and can be skipped).
// Tracks that are not open yet say "Coming soon".
export default function ChooseTrack() {
  const navigate = useNavigate()
  const { data: tracks, error: loadError } = useGet('/api/tracks')
  const { data: me } = useGet('/api/me')
  const [picked, setPicked] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<'track' | 'goal' | 'hours'>('track')
  // Which questions to ask: decided when the track is saved, so the list does not change while answering
  const [ask, setAsk] = useState<{ goal: boolean; hours: boolean } | null>(null)
  const [goal, setGoal] = useState('')
  const [hours, setHours] = useState<number | null>(null)
  const [looking, setLooking] = useState<Row | null>(null) // the coming-soon track whose sheet is open
  const closeSheet = useCallback(() => setLooking(null), [])

  if (loadError) return <p role="alert" className="m-5 rounded-xl bg-danger-tint p-4 text-danger-text">{loadError}</p>
  if (!tracks || !me) return <div className="m-5"><div className="flex flex-col gap-4" role="status" aria-label="Getting things ready..."><div className="h-10 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-3xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div></div>
  const open = tracks.filter((t: { status: string }) => t.status === 'active')
  const soon = tracks.filter((t: { status: string }) => t.status !== 'active')
  const told: string[] = me.notify_tracks ?? []
  const recommendedId = open.find((t: Row) => String(t.level).toLowerCase().startsWith('beginner'))?.id // the first open track that says Beginner
  const chosen = tracks.find((t: { id: string }) => t.id === (picked || open[0]?.id))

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
    setBusy(true)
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

  // The Back button: one step back, or out of this screen from the first step
  function back() {
    setError('')
    if (step === 'hours' && questions.goal) setStep('goal')
    else if (step === 'track') navigate(-1)
    else setStep('track')
  }

  return (
    <div className={`mx-auto flex min-h-screen flex-col gap-3.5 px-5 pt-4 pb-44 lg:pt-8 lg:pb-16 ${step === 'track' ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={back} aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <span className="flex items-center gap-1">
          <span className="h2 tracking-tighter">skillstair</span>
          <ThemeToggle />
        </span>
      </div>

      <div>
        <p className="eyebrow">Step {number} of {total}</p>
        {step === 'track' && <><h1 className="h1">What do you want to learn first?</h1><p className="mt-1.5 max-w-xl text-base leading-normal text-muted">Pick one track to start with. You learn one at a time, and you can change it later.</p></>}
        {step === 'goal' && <><h1 className="h1">What do you want to reach?</h1><p className="mt-1.5 text-[15px] leading-normal text-muted">Steppy uses this to give you better advice. Tap one, or skip for now.</p></>}
        {step === 'hours' && <><h1 className="h1">How many hours a week can you study?</h1><p className="mt-1.5 text-[15px] leading-normal text-muted">We use it to tell you how long the course could take. Tap one, or skip for now.</p></>}
      </div>

      {step === 'goal' && <GoalChoices value={goal} onChange={setGoal} />}
      {step === 'hours' && <HoursChoices value={hours} onChange={(h) => setHours(h || null)} />}

      {step === 'track' && (
        <div className="mt-1.5 flex flex-col gap-8">
          <div role="group" aria-label="Open tracks" className="grid gap-4 lg:grid-cols-2">
            {open.map((t: Row) => <OpenTrackCard key={t.id} track={t} on={t.id === chosen?.id} wide={open.length === 1} recommended={t.id === recommendedId} onPick={() => setPicked(t.id)} />)}
          </div>
          {soon.length > 0 && (
            <section aria-labelledby="soon-heading" className="flex flex-col gap-3">
              <h2 id="soon-heading" className="eyebrow">Coming soon</h2>
              <div className="grid gap-3 lg:grid-cols-2">
                {soon.map((t: Row) => <SoonCard key={t.id} track={t} told={told.includes(t.id)} onOpen={() => setLooking(t)} />)}
              </div>
            </section>
          )}
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}

      {/* The Continue bar sticks to the bottom on a phone; on a laptop it sits under the cards */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-1 lg:max-w-none lg:flex-row lg:justify-end lg:gap-4">
          {step === 'track' && <button type="button" onClick={saveTrack} disabled={busy || !chosen} className="btn-main h-14 text-lg lg:w-auto lg:px-10">Continue with {chosen?.title}</button>}
          {step !== 'track' && (
            <>
              <button type="button" onClick={() => next(step)} disabled={busy} className="link order-2 flex min-h-11 items-center lg:order-1">Skip for now</button>
              <button type="button" onClick={() => saveAnswer(step)} disabled={busy || (step === 'goal' ? !goal.trim() : !hours)} className="btn-main order-1 h-14 text-lg lg:order-2 lg:w-auto lg:px-10">Continue</button>
            </>
          )}
        </div>
      </div>
      {looking && <NotifySheet track={looking} already={told.includes(looking.id)} onClose={closeSheet} onSaved={() => changeAll('/api/me', (data) => ({ ...data, notify_tracks: [...(data.notify_tracks ?? []), looking.id] }))} />}
    </div>
  )
}
