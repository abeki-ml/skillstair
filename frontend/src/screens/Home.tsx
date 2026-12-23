import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Flame, Moon, Play, Smartphone, Sun, Zap } from 'lucide-react'
import { changeAll, hot, send, setTheme, signOut, useGet, useTheme, warmUp, xpOf, type Row } from '../api'
import { CountUp, ModuleStairs } from './Learn'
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

// A friendly empty state: a sleepy Steppy, a kind line and one helpful button
function Empty({ text, to, button }: { text: string; to: string; button: string }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-8 text-center">
      <Steppy mood="sleepy" size={136} />
      <p className="max-w-sm text-base text-muted">{text}</p>
      <Link to={to} {...hot(to)} className="btn-orange w-auto px-6">{button}</Link>
    </div>
  )
}

// Says "Good morning", "Good afternoon" or "Good evening" (or the Yoruba words), by the hour in Lagos (Africa/Lagos), wherever the phone is
function greeting(yoruba: boolean) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date()))
  const part = hour < 12 ? 0 : hour < 17 ? 1 : 2
  return yoruba ? ['Ẹ káàárọ̀', 'Ẹ kààsán', 'Ẹ kúùrọ̀lẹ́'][part] : ['Good morning', 'Good afternoon', 'Good evening'][part]
}

// Settings: light or dark look, data saver switch, learning goal and study hours (the Guide uses the last two to give better advice)
function Settings({ me, yoruba, onYoruba }: { me: Row; yoruba: boolean; onYoruba: (on: boolean) => void }) {
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState('')
  const [goal, setGoal] = useState<string>(me.goal ?? '')
  const { theme: look } = useTheme()

  // Saves one setting at once on screen, and in the profile (undone if it fails)
  async function save(change: Row, message: string) {
    const before = { data_saver: me.data_saver, goal: me.goal, hours_per_week: me.hours_per_week }
    setProblem('')
    setSaved('')
    changeAll('/api/me', (data) => ({ ...data, ...change }))
    if ('data_saver' in change) localStorage.setItem('dataSaver', change.data_saver ? '1' : '0')
    try {
      await send('PUT', '/api/me', change)
      setSaved(message)
    } catch (err) {
      changeAll('/api/me', (data) => ({ ...data, ...before }))
      setProblem((err as Error).message)
    }
  }

  return (
    <section className="card flex flex-col gap-4" aria-labelledby="settings-title">
      <h2 id="settings-title" className="font-heading text-lg font-bold">Settings</h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="saver-label" className="text-base font-semibold">Data saver</p>
          <p className="text-sm text-muted">Watch lessons in 360p to use less data (when a lesson has that video).</p>
        </div>
        <button type="button" role="switch" aria-checked={me.data_saver} aria-labelledby="saver-label" onClick={() => save({ data_saver: !me.data_saver }, me.data_saver ? 'Data saver is off.' : 'Data saver is on.')} className={`relative h-8 w-14 shrink-0 rounded-full border-2 ${me.data_saver ? 'border-brand bg-brand' : 'border-line-dark bg-soft'}`}>
          <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-card shadow transition-transform ${me.data_saver ? 'translate-x-6' : ''}`} />
          <span className="sr-only">{me.data_saver ? 'On' : 'Off'}</span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="yoruba-label" className="text-base font-semibold">Greet me in Yoruba</p>
          <p className="text-sm text-muted">Ẹ káàárọ̀, Ẹ kààsán, Ẹ kúùrọ̀lẹ́ instead of Good morning, afternoon, evening.</p>
        </div>
        <button type="button" role="switch" aria-checked={yoruba} aria-labelledby="yoruba-label" onClick={() => onYoruba(!yoruba)} className={`relative h-8 w-14 shrink-0 rounded-full border-2 ${yoruba ? 'border-brand bg-brand' : 'border-line-dark bg-soft'}`}>
          <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${yoruba ? 'translate-x-6' : ''}`} />
          <span className="sr-only">{yoruba ? 'On' : 'Off'}</span>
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
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor="goal" className="text-[15px] font-semibold">Your goal (optional)</label>
          <input id="goal" value={goal} maxLength={300} onChange={(e) => setGoal(e.target.value)} onBlur={() => goal.trim() !== (me.goal ?? '') && save({ goal }, 'Goal saved.')} placeholder="For example: get my first data job" className="input mt-1" />
        </div>
        <div>
          <label htmlFor="hours" className="text-[15px] font-semibold">Hours per week</label>
          <select id="hours" value={me.hours_per_week ?? 0} onChange={(e) => save({ hours_per_week: Number(e.target.value) }, 'Study time saved.')} className="input mt-1">
            <option value={0}>Not set</option>
            {[2, 4, 6, 8, 10, 15, 20].map((h) => <option key={h} value={h}>{h} hours</option>)}
          </select>
        </div>
      </div>
      {saved && <p role="status" className="text-sm font-semibold text-link">{saved}</p>}
      {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}
    </section>
  )
}

// A tiny picture of how a look will appear: a light card, a dark card, or one split half and half.
// The colours are written out here (not tokens) because each picture must always show its own look.
function LookPreview({ value }: { value: 'system' | 'light' | 'dark' }) {
  const light = '#F8FAFF'
  const dark = '#0B1220'
  const background = value === 'light' ? light : value === 'dark' ? dark : `linear-gradient(135deg, ${light} 50%, ${dark} 50%)`
  return (
    <span aria-hidden="true" className="flex h-9 w-full flex-col justify-end gap-1 rounded-lg border border-line-dark p-1.5" style={{ background }}>
      <span className="h-1.5 w-2/3 rounded-full" style={{ background: value === 'dark' ? '#93C5FD' : '#1E3A8A' }} />
      <span className="h-1.5 w-1/2 rounded-full bg-accent" />
    </span>
  )
}

// Home: next lesson, week, portfolio and matched opportunities
export default function Home() {
  const navigate = useNavigate()
  const [yoruba, setYoruba] = useState(() => localStorage.getItem('yoruba') === '1')
  // Must stay the first line: one request brings all four answers below (and the next lesson)
  useEffect(() => {
    warmUp()
  }, [])
  const { data: learn, error } = useGet('/api/learn')
  const { data: me } = useGet('/api/me')
  const { data: projects } = useGet('/api/projects')
  const { data: matched } = useGet('/api/opportunities?limit=3')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!learn || !me || !projects || !matched) return <div className="flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>
  if (!learn.track) return <Navigate to="/track" replace />
  const stairs: Row[] = learn.steps.filter((step: Row) => step.kind === 'module')
  const xp = xpOf(learn.done, stairs.filter((mod: Row) => mod.status === 'done').length)
  const nextProject = projects.find((p: Row) => p.status !== 'reviewed')

  // Turns the Yoruba greeting on or off (kept on this device)
  function chooseYoruba(on: boolean) {
    localStorage.setItem('yoruba', on ? '1' : '0')
    setYoruba(on)
  }

  // Signs out and goes to the first screen
  async function leave() {
    await signOut()
    navigate('/')
  }
  const firstName = me.full_name.split(' ')[0] || 'there'

  return (
    <div className="page">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="font-heading text-[28px] leading-tight font-extrabold tracking-tight lg:text-4xl">{greeting(yoruba)}, {firstName} <span aria-hidden="true">👋</span></h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-tint px-3.5 text-sm font-semibold text-accent-text">
            <Flame size={18} aria-hidden="true" className="flicker" />
            <span><Tally value={learn.streak} name={`streak:${me.id}`} />-day streak</span>
          </div>
          <div className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-pale px-3.5 text-sm font-semibold text-link">
            <Zap size={18} aria-hidden="true" />
            <span><Tally value={xp} name={`xp:${me.id}`} /> XP</span>
          </div>
        </div>
      </div>

      {learn.streak > 0 && !learn.studied_today && learn.next && (
        <section className="card rise flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Streak reminder">
          <SteppySays mood="sleepy" size={88}>Zzz… your streak misses you!</SteppySays>
          <Link to={`/lesson/${learn.next.id}`} {...hot(`/lesson/${learn.next.id}`)} className="btn-orange sm:w-auto sm:px-6">Do one lesson today</Link>
        </section>
      )}

      <section className="rise relative overflow-hidden rounded-3xl bg-brand p-5 text-white lg:p-8">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute -right-6 -bottom-6 size-48 opacity-15 lg:right-8 lg:bottom-auto lg:size-64">
          <g fill="#fff">
            <rect x="16" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="64" width="20" height="20" rx="5" />
            <rect x="64" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="40" width="20" height="20" rx="5" />
            <rect x="64" y="40" width="20" height="20" rx="5" />
          </g>
          <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
        </svg>
        <div className="relative flex max-w-xl flex-col gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-onblue uppercase">Your next step</p>
            <h2 className="mt-2 mb-1 font-heading text-2xl leading-tight font-extrabold lg:text-3xl">{learn.next ? learn.next.title : 'All chapters done'}</h2>
            <p className="text-[15px] text-onblue">{learn.track.title}{learn.next && ` · Chapter ${learn.next.position} of ${learn.total}`}</p>
          </div>
          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
              <div className="fill h-full rounded-full bg-accent" style={{ width: `${learn.percent}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-sm text-onblue">
              <span>{learn.done} of {learn.total} chapters</span>
              <span>{learn.percent}%</span>
            </div>
          </div>
          <Link to={learn.next ? `/lesson/${learn.next.id}` : '/certificate'} {...hot(learn.next ? `/lesson/${learn.next.id}` : '/certificate')} className="btn-orange lg:w-auto lg:self-start lg:px-8">
            <Play size={16} aria-hidden="true" fill="currentColor" strokeWidth={0} />
            {learn.next ? 'Continue lesson' : 'See your certificate'}
          </Link>
        </div>
      </section>

      <section className="card rise flex flex-col gap-3" aria-label="Your staircase">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Your staircase</p>
            <p className="font-heading text-xl font-bold">Step {Math.min(stairs.filter((mod: Row) => mod.status === 'done').length + 1, stairs.length)} of {stairs.length}</p>
          </div>
          <Link to="/learn" {...hot('/learn')} className="link">See the path</Link>
        </div>
        <ModuleStairs modules={stairs} height={190} remember={learn.track.id} />
        <p className="text-sm text-muted">Each module is one step. Finish a module and Steppy climbs up.</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <section className="card rise flex flex-col gap-3" style={{ animationDelay: '0.04s' }}>
          <div>
            <p className="eyebrow text-muted">This week</p>
            <p className="font-heading text-xl font-bold">{learn.week.filter(Boolean).length} of 5 study days</p>
          </div>
          <div className="flex gap-2" aria-label="Days studied this week">
            {days.map((d, i) => (
              <span key={i} className={`flex size-8 items-center justify-center rounded-full text-xs font-semibold ${learn.week[i] ? 'bg-brand text-white' : 'bg-soft text-muted'}`}>{d}</span>
            ))}
          </div>
        </section>
        <section className="card rise flex flex-col gap-3" style={{ animationDelay: '0.08s' }}>
          <div>
            <p className="eyebrow text-muted">Portfolio</p>
            <p className="font-heading text-xl font-bold">{projects.filter((p: Row) => p.status === 'reviewed').length} of {projects.length} projects ready</p>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {projects.map((p: Row) => <div key={p.id} className={`fill h-2 rounded-full ${p.status === 'reviewed' ? 'bg-brand' : p.status === 'locked' ? 'bg-soft' : 'bg-accent'}`} />)}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">{nextProject ? `Next: ${nextProject.title}` : 'All projects done'}</p>
            <Link to="/build" {...hot('/build')} className="link">Open</Link>
          </div>
        </section>
        <Link to="/guide" {...hot('/guide')} className="card lift rise flex flex-col gap-3 hover:border-line-dark" style={{ animationDelay: '0.1s' }}>
          <Steppy mood="avatar" size={44} decorative />
          <span className="font-heading text-xl font-bold">Ask Steppy</span>
          <span className="text-sm text-muted">Not sure what to learn or apply for? Ask.</span>
        </Link>
      </div>

      <section className="panel flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-xl font-bold lg:text-2xl">Matched for you</h2>
          <Link to="/opportunities" {...hot('/opportunities')} className="link">See all</Link>
        </div>
        {matched.length === 0 && <Empty text="Nothing new yet. Check back soon, or keep learning!" to="/learn" button="Continue learning" />}
        <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
          {matched.map((o: Row, n: number) => (
            <Link key={o.id} to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className="card lift rise flex items-center gap-3 p-3 hover:border-line-dark lg:items-start lg:p-4">
              {o.flyer_url ? <img src={o.flyer_url} alt="" className="size-14 shrink-0 rounded-xl object-cover" /> : <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-[11px] text-accent-text">Flyer</div>}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-widest text-accent-text uppercase">{o.type}{o.location && ` · ${o.location}`}</p>
                <p className="text-[15px] font-semibold">{o.title}</p>
                <p className="text-[13px] text-muted">{o.deadline_text ? `Closes ${o.deadline_text}` : o.organisation}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <Settings me={me} yoruba={yoruba} onYoruba={chooseYoruba} />
      <div className="flex justify-center gap-6 lg:hidden">
        {me.is_admin && <Link to="/admin" className="link">Admin</Link>}
        <button type="button" onClick={leave} className="link">Sign out</button>
      </div>
    </div>
  )
}
