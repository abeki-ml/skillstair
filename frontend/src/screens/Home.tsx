import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, Megaphone, X } from 'lucide-react'
import { glue, hot, send, stairsOf, useToast, useGet, warmUp, xpOf, type Row } from '../api'
import { ModuleStairs, Tally } from './Learn'
import { LessonThumb, LoadError } from './Welcome'
import { Toast } from './ChooseTrack'

const days = ['M', 'T', 'W', 'T', 'F']

// Says "Good morning", "Good afternoon" or "Good evening", by the hour in Lagos (Africa/Lagos), wherever the phone is
function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date()))
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

// 390 minutes -> "6 h 30 min". Counted from the real lengths of the lesson videos that are left.
function videoTime(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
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
          <p className="min-w-0 flex-1 py-2 text-base leading-snug font-medium break-words">
            {a.text}
            {a.link && <> <a href={a.link} target="_blank" rel="noopener noreferrer" className="underline">Learn more<span className="sr-only"> (opens in a new tab)</span></a></>}
          </p>
          <button type="button" onClick={() => close(a.id)} aria-label="Dismiss this announcement" className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-card/60"><X size={20} aria-hidden="true" /></button>
        </div>
      ))}
    </section>
  )
}

// Home: the next lesson first, then your progress, your next project and matched opportunities
export default function Home() {
  const navigate = useNavigate()
  // Must stay the first line: one request brings all four answers below (and the next lesson)
  useEffect(() => {
    warmUp()
  }, [])
  const { data: learn, error, reload } = useGet('/api/learn')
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

  if (error) return <LoadError text={error} retry={reload} />
  if (!learn || !me || !projects || !matched) return <div className="flex flex-col gap-6" role="status" aria-label="Getting things ready..."><div className="h-10 w-2/3 rounded-xl skeleton" /><div className="h-64 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /></div>
  if (!learn.track) return <Navigate to="/track" replace />
  const stairs: Row[] = learn.steps.filter((step: Row) => step.kind === 'module')
  const xp = xpOf(learn.done, stairs.filter((mod: Row) => mod.status === 'done').length)
  const nextProject = projects.find((p: Row) => p.status !== 'reviewed')
  const chapters: Row[] = stairs.flatMap((mod: Row) => mod.chapters)
  const nextMinutes: number | null = learn.next ? chapters.find((c) => c.id === learn.next.id)?.duration_min ?? null : null
  const blocker: Row | null = learn.next?.project ?? null // the next lesson waits for this project to be sent
  const nextTo = blocker ? `/project/${blocker.id}` : learn.next ? `/lesson/${learn.next.id}` : '/certificate'
  const minutesLeft: number = chapters.filter((c) => !c.done).reduce((sum, c) => sum + (c.duration_min ?? 0), 0)
  const days_done = learn.week.filter(Boolean).length
  const row = 'flex min-h-16 items-center justify-between gap-4 px-4 py-3 hover:bg-pale lg:px-6'
  const head = 'flex items-center justify-between gap-3 px-4 pt-4 lg:px-6 lg:pt-5' // the title line of the two lists on the right

  return (
    <div className="page lg:gap-8">
      <Toast toast={welcome} />
      <Announcements />
      <div>
        <h1 className="h1">{greeting()}, {name || 'there'}</h1>
        <p className="mt-1 text-muted">
          <Tally value={learn.streak} name={`streak:${me.id}`} />-day streak · <Tally value={xp} name={`xp:${me.id}`} /> XP
          {learn.streak > 0 && !learn.studied_today && learn.next && ' · Study today to keep your streak'}
        </p>
      </div>

      <section className={`card grid gap-6 ${learn.next ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-center lg:gap-10 lg:p-8' : ''}`} aria-label="Continue where you left off">
        {learn.next && (
          <Link to={nextTo} state={{ play: true }} {...hot(nextTo)} tabIndex={-1} aria-hidden="true" className="block lg:order-last">
            <LessonThumb title={learn.next.title} moduleNumber={learn.next.module_number} lessonNumber={learn.next.lesson_number} minutes={learn.next.duration_min ?? nextMinutes} />
          </Link>
        )}
        <div className="flex flex-col gap-4">
          <div>
            <p className="eyebrow">{learn.next ? `${learn.track.title} · ${learn.next.module}` : learn.track.title}</p>
            <h2 className="h2 mt-1">{learn.next ? learn.next.title : 'You finished every lesson'}</h2>
            {blocker && <p className="mt-1 text-muted">Send your project "{blocker.title}" to open this lesson.</p>}
          </div>
          <div>
            <div className="meter">
              <div className="fill" style={{ width: `${learn.percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">{glue(`${learn.done} of ${learn.total} lessons`)}{learn.next && minutesLeft > 0 && ` · ${videoTime(minutesLeft)} of video left`}</p>
          </div>
          <Link to={nextTo} {...hot(nextTo)} className="btn-main h-13 lg:w-auto lg:self-start lg:px-10">
            {blocker ? 'Start your project' : learn.next ? (learn.done === 0 ? 'Start lesson 1' : 'Continue') : 'See your certificate'}
          </Link>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <section className="card flex flex-col gap-4" aria-labelledby="home-path">
          <div className="flex items-center justify-between gap-3">
            <h2 id="home-path" className="h2">Your path</h2>
            <Link to="/learn" {...hot('/learn')} className="link text-sm">See every lesson</Link>
          </div>
          <p className="-mt-3 text-sm text-muted">Module {Math.min(stairs.filter((mod: Row) => mod.status === 'done').length + 1, stairs.length)} of {stairs.length}{learn.next && `: ${learn.next.module}`}</p>
          <ModuleStairs stairs={stairsOf(stairs)} height={170} remember={learn.track.id} />
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm text-muted">{days_done} of 5 study days this week</p>
            <div className="flex gap-1.5" role="img" aria-label={`Studied ${days_done} of 5 days this week`}>
              {days.map((d, i) => <span key={i} className={`flex size-8 items-center justify-center rounded-full text-xs font-semibold ${learn.week[i] ? 'bg-brand text-white' : 'bg-soft text-muted'}`}>{d}</span>)}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-4 lg:gap-6">
          <section className="card overflow-hidden p-0!" aria-labelledby="home-project">
            <div className={`${head} pb-1`}>
              <h2 id="home-project" className="h2">Next project</h2>
              <span className="text-sm text-muted">{projects.filter((p: Row) => p.status === 'reviewed').length} of {projects.length} done</span>
            </div>
            <Link to="/build" {...hot('/build')} className={row}>
              <span className="min-w-0">
                <span className="block font-medium">{nextProject ? nextProject.title : 'All projects done'}</span>
                {nextProject?.status === 'locked' && <span className="block text-sm text-muted">{nextProject.unlock_text}</span>}
                {(nextProject?.status === 'submitted' || nextProject?.status === 'rejected') && <span className="block text-sm text-muted">{nextProject.status === 'submitted' ? 'Pending' : 'Changes needed'}</span>}
              </span>
              <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted" />
            </Link>
          </section>

          <section className="card overflow-hidden p-0!" aria-labelledby="home-opportunities">
            <div className={`${head} pb-1`}>
              <h2 id="home-opportunities" className="h2">Opportunities for you</h2>
              <Link to="/opportunities" {...hot('/opportunities')} className="link text-sm">See all</Link>
            </div>
            {matched.length === 0 && <p className="px-4 pb-5 text-muted lg:px-6">Nothing matches your track right now.</p>}
            <ul className="divide-y divide-line">
              {matched.map((o: Row) => (
                <li key={o.id}>
                  <Link to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} className={row}>
                    <span className="min-w-0">
                      <span className="block font-medium">{o.title}</span>
                      <span className="block text-sm text-muted">{o.organisation} · {o.type}{o.deadline_text ? ` · Closes ${o.deadline_text}` : ''}</span>
                    </span>
                    <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
