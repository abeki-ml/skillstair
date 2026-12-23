import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { changeAll, isDemo, send, useGet } from '../api'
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

// The goals a learner can tap (anything else can be typed under "Something else")
const goalChoices = ['Get my first tech job', 'Earn money freelancing', 'Build my own projects', 'Learn a new skill']
// The study hours a learner can tap
const hourChoices = [2, 4, 6, 8, 10, 15, 20]

// The look of one tap-to-choose button (used for goals and hours, here and in Settings)
const chipClass = (on: boolean) => `min-h-11 rounded-xl border-2 px-4 text-[15px] font-semibold ${on ? 'border-brand bg-pale text-link' : 'border-line bg-card text-ink hover:border-line-dark'}`

// "What do you want to reach?" as buttons plus "Something else" (a box to type in).
// onChange(goal, final): final is true when the choice is done (a button was tapped, or the typing box was left), false while typing.
export function GoalChoices({ value, onChange }: { value: string; onChange: (goal: string, final: boolean) => void }) {
  const [typing, setTyping] = useState(false)
  const custom = typing || (value !== '' && !goalChoices.includes(value))
  return (
    <div role="group" aria-label="Your goal" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-2">
        {goalChoices.map((goal) => {
          const on = !custom && value === goal
          return <button key={goal} type="button" aria-pressed={on} onClick={() => { setTyping(false); onChange(on ? '' : goal, true) }} className={chipClass(on)}>{goal}</button>
        })}
        <button type="button" aria-pressed={custom} onClick={() => setTyping(true)} className={chipClass(custom)}>Something else</button>
      </div>
      {custom && (
        <div>
          <label htmlFor="goal-text" className="text-sm font-semibold">Your goal, in your own words</label>
          <input id="goal-text" autoFocus={typing} value={goalChoices.includes(value) ? '' : value} maxLength={300} onChange={(e) => onChange(e.target.value, false)} onBlur={(e) => onChange(e.target.value, true)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} placeholder="For example: get my first data job" className="input mt-1" />
        </div>
      )}
    </div>
  )
}

// "How many hours a week can you study?" as buttons. Tapping the chosen one again clears it.
export function HoursChoices({ value, onChange }: { value: number | null; onChange: (hours: number) => void }) {
  return (
    <div role="group" aria-label="Hours per week" className="flex flex-wrap gap-2">
      {hourChoices.map((hours) => {
        const on = value === hours
        return <button key={hours} type="button" aria-pressed={on} onClick={() => onChange(on ? 0 : hours)} className={`${chipClass(on)} min-w-20`}>{hours} hours</button>
      })}
    </div>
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

  if (loadError) return <p role="alert" className="m-5 rounded-xl bg-accent-tint p-4 text-accent-text">{loadError}</p>
  if (!tracks || !me) return <div className="m-5"><div className="flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div></div>
  const open = tracks.filter((t: { status: string }) => t.status === 'active')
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
      if (!isDemo()) await send('PUT', '/api/me/track', { track_id: chosen.id })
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
      if (!isDemo()) await send('PUT', '/api/me', change)
      changeAll('/api/me', (data) => ({ ...data, ...change }))
      setBusy(false)
      next(from)
    } catch {
      setError("Couldn't save, try again.")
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
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-3.5 px-5 pt-4 pb-44 lg:pt-8">
      <div className="flex items-center justify-between">
        <button type="button" onClick={back} aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <span className="flex items-center gap-1">
          <span className="font-heading text-xl font-extrabold tracking-tighter">skillstair</span>
          <ThemeToggle />
        </span>
      </div>

      <div>
        <p className="eyebrow">Step {number} of {total}</p>
        {step === 'track' && <><h1 className="heading">Choose your track</h1><p className="mt-1.5 text-[15px] leading-normal text-muted">You learn one track at a time. You can change it later.</p></>}
        {step === 'goal' && <><h1 className="heading">What do you want to reach?</h1><p className="mt-1.5 text-[15px] leading-normal text-muted">Steppy uses this to give you better advice. Tap one, or skip for now.</p></>}
        {step === 'hours' && <><h1 className="heading">How many hours a week can you study?</h1><p className="mt-1.5 text-[15px] leading-normal text-muted">We use it to tell you how long the course could take. Tap one, or skip for now.</p></>}
      </div>

      {step === 'goal' && <GoalChoices value={goal} onChange={(text) => setGoal(text)} />}
      {step === 'hours' && <HoursChoices value={hours} onChange={(h) => setHours(h || null)} />}

      {step === 'track' && <div role="group" aria-label="Tracks" className="flex flex-col gap-2.5">
        {tracks.map((t: Record<string, string>, n: number) => {
          const on = t.id === chosen?.id
          const soon = t.status !== 'active'
          return (
            <button key={t.id} type="button" disabled={soon} aria-pressed={on} onClick={() => setPicked(t.id)} {...(soon ? {} : lean())} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className={`tilt rise lift flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left ${on ? 'border-2 border-brand bg-pale' : 'border-2 border-line bg-card hover:border-line-dark'} ${soon ? 'opacity-70' : ''}`}>
              <span className={`flex size-5.5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-line-dark'}`}>
                {on && <span className="size-2.5 rounded-full bg-brand" />}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-semibold">{t.title}</span>
                {soon ? (
                  <span className="text-[13px] font-semibold text-accent-text">Coming soon</span>
                ) : (
                  <>
                    <span className="text-[13px] text-muted">{t.level} · {t.device}</span>
                    <span className="text-[13px] text-muted">{t.summary}</span>
                  </>
                )}
              </span>
            </button>
          )
        })}
      </div>}
      {error && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-card px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-1">
          {step === 'track' && <button type="button" onClick={saveTrack} disabled={busy || !chosen} className="btn-blue h-13">Continue with {chosen?.title}</button>}
          {step !== 'track' && (
            <>
              <button type="button" onClick={() => saveAnswer(step)} disabled={busy || (step === 'goal' ? !goal.trim() : !hours)} className="btn-blue h-13">Continue</button>
              <button type="button" onClick={() => next(step)} disabled={busy} className="link flex min-h-11 items-center">Skip for now</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
