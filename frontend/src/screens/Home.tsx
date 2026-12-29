import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Flame, Layers, Megaphone, Moon, Play, Smartphone, Sun, X, Zap } from 'lucide-react'
import { glue, hot, playChime, saveProfile, send, setTheme, signOut, soundIsOn, useToast, useGet, useTheme, warmUp, xpOf, type Row } from '../api'
import { CountUp, ModuleStairs } from './Learn'
import { LessonThumb } from './Welcome'
import { GoalChoices, HoursChoices, Toast } from './ChooseTrack'
import { Steppy, SteppySays } from '../components/Steppy'

const days = ['M', 'T', 'W', 'T', 'F']

// A number that counts up from the last value this device saw (kept on the device) to the real one
function Tally({ value, name }: { value: number; name: string }) {
  const [from] = useState(() => Number(localStorage.getItem(`seen:${name}`) ?? value))
  useEffect(() => {
    localStorage.setItem(`seen:${name}`, String(value))
  }, [value, name])
  return <CountUp value={value} start={from} />
}

// Says "Good morning", "Good afternoon" or "Good evening", by the hour in Lagos (Africa/Lagos), wherever the phone is
function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date()))
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

// A rough guess of the study time for one chapter (watch, quick check, practice), used for the "finish in about N weeks" line.
// Faridat: change this number when you know the real average.
const MINUTES_PER_CHAPTER = 30

// "At 4 hours a week you could finish in about 9 weeks" (nothing when the hours are not set or no chapters are left)
function finishEstimate(chaptersLeft: number, hoursPerWeek: number | null) {
  if (!hoursPerWeek || chaptersLeft <= 0) return ''
  const weeks = Math.max(1, Math.ceil((chaptersLeft * MINUTES_PER_CHAPTER) / 60 / hoursPerWeek))
  return `At ${hoursPerWeek} hours a week, you could finish in about ${weeks} ${weeks === 1 ? 'week' : 'weeks'}.`
}

// Settings: light or dark look, data saver switch, learning goal and study hours (the Guide uses the last two to give better advice)
function Settings({ me }: { me: Row }) {
  const [toast, show] = useToast()
  const { theme: look } = useTheme()
  const [sound, setSound] = useState(soundIsOn())

  // Saves one setting at once on screen, and in the profile (undone if it fails), then shows the message
  async function save(change: Row) {
    const dataSaverBefore = me.data_saver
    if ('data_saver' in change) localStorage.setItem('dataSaver', change.data_saver ? '1' : '0')
    try {
      await saveProfile(change)
      show({ ok: true, text: 'Saved ✓' })
    } catch {
      if ('data_saver' in change) localStorage.setItem('dataSaver', dataSaverBefore ? '1' : '0')
      show({ ok: false, text: "We couldn't save that. Try again?" })
    }
  }

  return (
    <section id="settings" className="card flex flex-col gap-4" aria-labelledby="settings-title">
      <h2 id="settings-title" className="h3">Settings</h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="saver-label" className="text-base font-semibold">Data saver</p>
          <p className="text-sm text-muted">Watch lessons in 360p to use less data (when a lesson has that video).</p>
        </div>
        <button type="button" role="switch" aria-checked={me.data_saver} aria-labelledby="saver-label" onClick={() => save({ data_saver: !me.data_saver })} className="flex h-11 w-14 shrink-0 items-center justify-center">
          <span className={`relative block h-8 w-14 rounded-full border-2 ${me.data_saver ? 'border-brand bg-brand' : 'border-line-dark bg-soft'}`}>
            <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-card shadow transition-transform ${me.data_saver ? 'translate-x-6' : ''}`} />
          </span>
          <span className="sr-only">{me.data_saver ? 'On' : 'Off'}</span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="sound-label" className="text-base font-semibold">Sounds</p>
          <p className="text-sm text-muted">A soft chime when you pass a quick check. Off until you turn it on.</p>
        </div>
        <button type="button" role="switch" aria-checked={sound} aria-labelledby="sound-label" onClick={() => { localStorage.setItem('sound', sound ? '0' : '1'); setSound(!sound); if (!sound) playChime() }} className="flex h-11 w-14 shrink-0 items-center justify-center">
          <span className={`relative block h-8 w-14 rounded-full border-2 ${sound ? 'border-brand bg-brand' : 'border-line-dark bg-soft'}`}>
            <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-card shadow transition-transform ${sound ? 'translate-x-6' : ''}`} />
          </span>
          <span className="sr-only">{sound ? 'On' : 'Off'}</span>
        </button>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base font-semibold">Look</legend>
        <p className="text-sm text-muted">Light, dark, or follow your phone (the default).</p>
        <div className="mt-1 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Light or dark">
          {([['system', 'Phone setting', Smartphone], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([value, name, Glyph]) => (
            <button key={value} type="button" role="radio" aria-checked={look === value} onClick={() => setTheme(value)} className={`flex min-h-12 flex-col items-stretch justify-start gap-2 rounded-xl border-2 p-2 text-center text-[13px] font-semibold ${look === value ? 'border-brand bg-pale text-link' : 'border-line bg-card text-ink hover:bg-pale'}`}>
              <LookPreview value={value} />
              <span className="flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-1.5 sm:text-[15px]"><Glyph size={18} aria-hidden="true" />{name}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base font-semibold">Your goal (optional)</legend>
        <p className="text-sm text-muted">Steppy uses it to give you better advice. Tap again to clear. You can also change it on your <Link to="/profile" className="link">profile page</Link>.</p>
        <GoalChoices value={me.goal ?? ''} onChange={(goal) => save({ goal })} />
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base font-semibold">Hours per week</legend>
        <p className="text-sm text-muted">How long you can study each week. It decides the "finish in about" line on Home. Tap again to clear.</p>
        <HoursChoices value={me.hours_per_week ?? null} onChange={(hours) => save({ hours_per_week: hours })} />
      </fieldset>
      <Toast toast={toast} />
    </section>
  )
}

// A tiny picture of how a look will appear: a light card, a dark card, or one split half and half.
// The colours are written out here (not tokens) because each picture must always show its own look.
function LookPreview({ value }: { value: 'system' | 'light' | 'dark' }) {
  const light = '#FAFAF8'
  const dark = '#0B1220'
  const background = value === 'light' ? light : value === 'dark' ? dark : `linear-gradient(135deg, ${light} 50%, ${dark} 50%)`
  return (
    <span aria-hidden="true" className="flex h-9 w-full flex-col justify-end gap-1 rounded-lg border border-line-dark p-1.5" style={{ background }}>
      <span className="h-1.5 w-2/3 rounded-full" style={{ background: value === 'dark' ? '#FB923C' : '#0B1533' }} />
      <span className="h-1.5 w-1/2 rounded-full bg-accent" />
    </span>
  )
}

// The banners an admin wrote (Admin > Announcements): live today and not closed by this learner. A failed load shows nothing, Home never waits for it.
function Announcements() {
  const { data: list } = useGet('/api/announcements')
  const [closed, setClosed] = useState<number[]>([])

  // Hides a banner at once and tells the server, so it stays closed
  function close(id: number) {
    setClosed([...closed, id])
    send('POST', `/api/announcements/${id}/dismiss`).catch(() => undefined)
  }

  const open: Row[] = (list ?? []).filter((a: Row) => !closed.includes(a.id))
  if (open.length === 0) return null
  return (
    <section aria-label="Announcements" className="flex flex-col gap-2">
      {open.map((a: Row) => (
        <div key={a.id} className="rise flex items-start gap-3 rounded-2xl bg-sky py-3 pr-1.5 pl-4 text-accent-text">
          <Megaphone size={20} aria-hidden="true" className="mt-2.5 shrink-0" />
          <p className="min-w-0 flex-1 py-2 text-[15px] leading-snug font-semibold break-words">
            {a.text}
            {a.link && <> <a href={a.link} target="_blank" rel="noopener noreferrer" className="underline">Learn more<span className="sr-only"> (opens in a new tab)</span></a></>}
          </p>
          <button type="button" onClick={() => close(a.id)} aria-label="Dismiss this announcement" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-pale"><X size={20} aria-hidden="true" /></button>
        </div>
      ))}
    </section>
  )
}

// Home: next lesson, week, portfolio and matched opportunities
export default function Home() {
  const navigate = useNavigate()
  // Must stay the first line: one request brings all four answers below (and the next lesson)
  useEffect(() => {
    warmUp()
  }, [])
  const { data: learn, error } = useGet('/api/learn')
  const { data: me } = useGet('/api/me')
  const { data: projects } = useGet('/api/projects')
  const { data: matched } = useGet('/api/opportunities?limit=3')

  // Signing in with an existing account brings us here with welcomeBack in the link: say it once (then the link is cleaned, so a reload does not say it again)
  const [welcome, showWelcome] = useToast()
  const welcomeBack = Boolean((useLocation().state as { welcomeBack?: boolean } | null)?.welcomeBack)
  const name = me?.full_name?.trim().split(' ')[0] ?? ''
  useEffect(() => {
    if (!welcomeBack || !me) return
    showWelcome({ ok: true, text: name ? `Welcome back, ${name}!` : 'Welcome back!' })
    navigate('/home', { replace: true, state: null })
  }, [welcomeBack, me, name, navigate, showWelcome])

  if (error) return <p role="alert" className="card text-danger-text">{error}</p>
  if (!learn || !me || !projects || !matched) return <div className="flex flex-col gap-6" role="status" aria-label="Getting things ready..."><div className="h-10 w-2/3 rounded-xl skeleton" /><div className="h-64 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /></div>
  if (!learn.track) return <Navigate to="/track" replace />
  const stairs: Row[] = learn.steps.filter((step: Row) => step.kind === 'module')
  const xp = xpOf(learn.done, stairs.filter((mod: Row) => mod.status === 'done').length)
  const nextProject = projects.find((p: Row) => p.status !== 'reviewed')

  // Signs out and goes to the first screen
  async function leave() {
    await signOut()
    navigate('/')
  }
  const firstName = me.full_name.split(' ')[0] || 'there'

  const lessonOf = (id: number) => stairs.flatMap((mod: Row) => mod.chapters).find((c: Row) => c.id === id)
  const nextMinutes: number | null = learn.next ? lessonOf(learn.next.id)?.duration_min ?? null : null
  const nextTo = learn.next ? `/lesson/${learn.next.id}` : '/certificate'
  const estimate = learn.next ? finishEstimate(learn.total - learn.done, me.hours_per_week ?? null) : ''
  const firstMatch: Row | undefined = matched[0]

  return (
    <div className="page lg:gap-8">
      <Toast toast={welcome} />
      <Announcements />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="h1">{greeting()}, {firstName} <span aria-hidden="true">👋</span></h1>
          <p className="mt-1 text-base text-muted">{learn.next ? glue(learn.done === 0 ? `Ready for Lesson ${learn.next.position}? Let's start.` : `Ready for Lesson ${learn.next.position}?`) : 'You finished every lesson. Well done!'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="chip bg-accent-tint text-accent-text shadow-card">
            <Flame size={18} aria-hidden="true" className="flicker" />
            <span><Tally value={learn.streak} name={`streak:${me.id}`} />-day streak</span>
          </div>
          <div className="chip bg-accent-tint text-accent-text shadow-card">
            <Zap size={18} aria-hidden="true" />
            <span><Tally value={xp} name={`xp:${me.id}`} /> XP</span>
          </div>
        </div>
      </div>

      {learn.streak > 0 && !learn.studied_today && learn.next && (
        <section className="card rise flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Streak reminder">
          <SteppySays mood="sleepy" size={88}>Zzz… your streak misses you!</SteppySays>
          <Link to={`/lesson/${learn.next.id}`} {...hot(`/lesson/${learn.next.id}`)} className="btn-main sm:w-auto sm:px-6">Do one lesson today</Link>
        </section>
      )}

      <section className="hero rise p-5 lg:p-10" aria-label="Continue where you left off">
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-center lg:gap-12">
          {learn.next && (
            <Link to={nextTo} state={{ play: true }} {...hot(nextTo)} tabIndex={-1} aria-hidden="true" className="lift-card block rounded-3xl lg:order-last">
              <LessonThumb title={learn.next.title} moduleNumber={learn.next.module_number} lessonNumber={learn.next.lesson_number} minutes={learn.next.duration_min ?? nextMinutes} />
            </Link>
          )}
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-xs font-bold tracking-widest text-onnavy uppercase">{learn.next ? 'Continue where you left off' : 'Course complete'}</p>
              <h2 className="mt-2 mb-2 font-heading text-[26px] leading-tight font-semibold tracking-tight lg:text-4xl">{learn.next ? learn.next.title : 'All lessons done'}</h2>
              <p className="text-base text-onnavy">{learn.track.title}{learn.next && ` · ${learn.next.module}`}</p>
            </div>
            <div>
              <div className="h-3 overflow-hidden rounded-full bg-white/20">
                <div className="fill h-full rounded-full bg-accent" style={{ width: `${Math.max(learn.percent, 2)}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-sm text-onnavy">
                <span>{glue(`${learn.done} of ${learn.total} lessons`)}</span>
                <span className="font-bold text-white">{learn.percent}%</span>
              </div>
            </div>
            {learn.next && (estimate
              ? <p className="text-sm text-onnavy">{estimate}</p>
              : <p className="text-sm text-onnavy">Want to know how long it could take? <button type="button" onClick={() => document.getElementById('settings')?.scrollIntoView()} className="inline-flex min-h-11 items-center font-semibold underline">Set your study hours</button>.</p>)}
            <Link to={nextTo} {...hot(nextTo)} className="btn-light h-14 text-lg lg:w-auto lg:self-start lg:px-10">
              <Play size={18} aria-hidden="true" fill="currentColor" strokeWidth={0} />
              {learn.next ? 'Continue' : 'See your certificate'}
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
        <section className="card rise flex flex-col gap-4" aria-label="Your staircase">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Your staircase</p>
              <p className="h2">Step {Math.min(stairs.filter((mod: Row) => mod.status === 'done').length + 1, stairs.length)} of {stairs.length}</p>
            </div>
            <Link to="/learn" {...hot('/learn')} className="link gap-1">See the path<ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <ModuleStairs modules={stairs} height={190} remember={learn.track.id} />
          <p className="small text-muted">Each module is one step. Finish a module and Steppy climbs up.</p>
        </section>
        <section className="card rise flex flex-col gap-4" style={{ animationDelay: '0.04s' }}>
          <div>
            <p className="eyebrow text-muted">This week</p>
            <p className="h2">{learn.week.filter(Boolean).length} of 5 study days</p>
          </div>
          <div className="flex justify-between gap-2" aria-label="Days studied this week">
            {days.map((d, i) => (
              <span key={i} className={`flex size-10 items-center justify-center rounded-full text-sm font-bold ${learn.week[i] ? 'bg-brand text-white shadow-card' : 'bg-soft text-muted'}`}>{d}</span>
            ))}
          </div>
          <p className="small text-muted">{learn.streak > 0 ? `You're on a ${learn.streak}-day streak. Keep it going!` : 'Study today to start a streak.'}</p>
        </section>
      </div>

      <section aria-label="Next steps" className="flex flex-col gap-4">
        <h2 className="h2">Your next steps</h2>
        <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
          <Link to="/build" {...hot('/build')} className="card lift-card rise flex flex-col gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-sky text-accent-text"><Layers size={24} aria-hidden="true" /></span>
            <span>
              <span className="eyebrow block text-muted">Portfolio · {projects.filter((p: Row) => p.status === 'reviewed').length} of {projects.length} ready</span>
              <span className="h3 mt-1 block">{nextProject ? nextProject.title : 'All projects done'}</span>
            </span>
            <span className="grid grid-cols-3 gap-1.5" aria-hidden="true">
              {projects.map((p: Row) => <span key={p.id} className={`fill h-2 rounded-full ${p.status === 'reviewed' ? 'bg-accent' : p.status === 'locked' ? 'bg-soft' : 'bg-accent/45'}`} />)}
            </span>
            <span className="small text-muted">{nextProject?.status === 'locked' ? nextProject.unlock_text : 'Build a real project for your portfolio.'}</span>
          </Link>
          <Link to="/guide" {...hot('/guide')} className="card lift-card rise flex flex-col gap-3" style={{ animationDelay: '0.05s' }}>
            <Steppy mood="think" size={72} decorative still />
            <span>
              <span className="eyebrow block text-muted">Stuck? Curious?</span>
              <span className="h3 mt-1 block">Ask Steppy</span>
            </span>
            <span className="small text-muted">Not sure what to learn or apply for? Steppy answers from our own lessons and checked opportunities.</span>
          </Link>
          {firstMatch ? (
            <Link to={`/opportunities/${firstMatch.id}`} {...hot(`/opportunities/${firstMatch.id}`)} className="card lift-card rise flex flex-col gap-3" style={{ animationDelay: '0.1s' }}>
              {firstMatch.flyer_url ? <img src={firstMatch.flyer_url} alt="" width="48" height="48" loading="lazy" decoding="async" className="size-12 rounded-2xl object-cover" /> : <span className="flex size-12 items-center justify-center rounded-2xl bg-pale text-link"><Zap size={24} aria-hidden="true" /></span>}
              <span>
                <span className="eyebrow block text-muted">Matched for you · {firstMatch.type}</span>
                <span className="h3 mt-1 block">{firstMatch.title}</span>
              </span>
              <span className="small text-muted">{firstMatch.organisation}{firstMatch.deadline_text ? ` · Closes ${firstMatch.deadline_text}` : ''}</span>
            </Link>
          ) : (
            <div className="card rise flex flex-col gap-3" style={{ animationDelay: '0.1s' }}>
              <Steppy mood="sleepy" size={72} decorative still />
              <span className="h3">Nothing matched yet</span>
              <span className="small text-muted">Checked opportunities appear here. Keep learning and check back soon.</span>
            </div>
          )}
        </div>
      </section>

      {matched.length > 1 && (
        <section className="flex flex-col gap-4" aria-label="More opportunities">
          <div className="flex items-baseline justify-between">
            <h2 className="h2">More for you</h2>
            <Link to="/opportunities" {...hot('/opportunities')} className="link gap-1">See all<ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {matched.slice(1).map((o: Row, n: number) => (
              <Link key={o.id} to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} style={{ animationDelay: `${n * 0.05}s` }} className="card lift-card rise flex items-center gap-4 p-4 lg:p-4">
                {o.flyer_url ? <img src={o.flyer_url} alt="" width="56" height="56" loading="lazy" decoding="async" className="size-14 shrink-0 rounded-2xl object-cover" /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-sky text-accent-text"><Zap size={22} aria-hidden="true" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="eyebrow block text-muted">{o.type}{o.location && ` · ${o.location}`}</span>
                  <span className="block text-base font-semibold">{o.title}</span>
                  <span className="block text-sm text-muted">{o.deadline_text ? `Closes ${o.deadline_text}` : o.organisation}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <Settings me={me} />
      <div className="flex justify-center gap-6 lg:hidden">
        {me.is_admin && <Link to="/admin" className="link">Admin</Link>}
        <button type="button" onClick={leave} className="link">Sign out</button>
      </div>
    </div>
  )
}
