import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Award, Bell, Briefcase, Check, ChevronLeft, ClipboardCheck, History, LayoutDashboard, ListChecks, Megaphone, Menu, MessageCircle, Minus, Search, Trash2, Users, X } from 'lucide-react'
import { get, send, useGet, type Row } from '../api'
import { Avatar } from './Welcome'
import { Steppy } from '../components/Steppy'

// The admin area (admins only). The server checks is_admin on EVERY admin request, so a learner who types /admin sees nothing, whatever this page does.
// Pages: Dashboard, Opportunities, Learners, Content status, Notify me, Announcements, Certificates, Ask Steppy, Activity, Project reviews.

const types = ['Grant', 'Internship', 'Job', 'Training', 'Event', 'Scholarship']
const emptyForm = { title: '', organisation: '', type: 'Job', location: '', event_date: '', event_time: '', deadline: '', official_link: '', track_id: '', description: '', how_checked: '', tags: '' }
const MAX_FLYER_MB = 5

// The pages: key (in the address), name, icon
const tabs = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['opportunities', 'Opportunities', Briefcase],
  ['learners', 'Learners', Users],
  ['content', 'Content status', ListChecks],
  ['interest', 'Notify me', Bell],
  ['announcements', 'Announcements', Megaphone],
  ['certificates', 'Certificates', Award],
  ['steppy', 'Ask Steppy', MessageCircle],
  ['activity', 'Activity', History],
  ['reviews', 'Project reviews', ClipboardCheck],
] as const

// The look of the data tables: a real table on a laptop, one card per row on a phone (each cell shows its own label)
const th = 'px-2 py-2.5 lg:px-3 text-xs font-semibold tracking-wider text-muted uppercase'
const td = 'flex gap-3 px-3 py-1 before:w-24 before:shrink-0 before:pt-0.5 before:text-xs before:font-semibold before:text-muted before:content-[attr(data-label)] not-[[data-label]]:before:hidden md:table-cell md:px-2 md:py-3 md:before:hidden lg:px-3'
const tr = 'block rounded-2xl border border-line bg-card p-2 md:table-row md:rounded-none md:border-0 md:border-b md:bg-transparent md:p-0'
const fieldLabel = 'text-base font-semibold'

// Today as YYYY-MM-DD on this device's clock (for the date boxes)
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// A server time as "29 Dec, 14:05" (the server sends UTC without a Z, so one is added)
function whenText(value: string) {
  const d = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`)
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// A date like 2026-12-29 as "29 Dec 2026"
function dayText(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

// The main frame: sidebar on a laptop, top bar + bottom bar + bottom sheet on a phone
export default function Admin() {
  const { data: me } = useGet('/api/me')
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState(false)
  const current = tabs.find(([key]) => key === params.get('tab')) ?? tabs[0]
  const tab = current[0]

  if (me && !me.is_admin) return <Navigate to="/home" replace />
  if (!me) return <div className="flex flex-col gap-3 p-5" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>

  // Opens a page (and closes the phone menu)
  function open(key: string) {
    setSheet(false)
    setParams({ tab: key })
  }

  // One entry of the menu
  function item([key, name, Icon]: (typeof tabs)[number], extra = '') {
    return (
      <button key={key} type="button" onClick={() => open(key)} aria-current={tab === key ? 'page' : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-left font-semibold ${tab === key ? 'bg-pale text-link' : 'text-muted hover:bg-pale'} ${extra}`}>
        <Icon size={20} aria-hidden="true" />{name}
      </button>
    )
  }

  const logo = (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" width="30" height="30" className="text-link" role="img" aria-label="Skillstair logo">
        <g fill="currentColor">
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className="font-heading text-[24px] font-semibold tracking-tighter">skillstair</span>
      <span className="rounded-lg bg-night px-2.5 py-1 text-xs font-semibold text-white">Admin</span>
    </div>
  )

  return (
    <div className="flex h-full flex-col lg:flex-row print:block print:h-auto">
      <aside className="hidden shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-card p-4 py-6 lg:flex lg:w-64">
        <div className="flex items-center gap-2 px-2">{logo}</div>
        <nav aria-label="Admin" className="flex flex-col gap-1">{tabs.map((t) => item(t))}</nav>
        <div className="mt-auto flex items-center px-2">
          <Link to="/home" className="link text-base"><ChevronLeft size={18} aria-hidden="true" />Back to the app</Link>
        </div>
      </aside>

      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-card px-4 py-2.5 lg:hidden">
        {logo}
      </header>

      <main data-scroll className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-5xl">
          <Link to="/home" className="link text-base lg:hidden"><ChevronLeft size={18} aria-hidden="true" />Back to the app</Link>
          {tab === 'dashboard' ? <Dashboard /> : tab === 'opportunities' ? <Opportunities /> : tab === 'learners' ? <Learners myId={me.id} /> : tab === 'content' ? <ContentStatus />
            : tab === 'interest' ? <Interest /> : tab === 'announcements' ? <Announcements /> : tab === 'certificates' ? <Certificates /> : tab === 'steppy' ? <AskSteppy />
              : tab === 'activity' ? <Activity /> : <Reviews />}
        </div>
      </main>

      <nav aria-label="Admin pages" className="flex shrink-0 items-stretch justify-around border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[tabs[0], tabs[1], tabs[2]].map(([key, name, Icon]) => (
          <button key={key} type="button" onClick={() => open(key)} aria-current={tab === key ? 'page' : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${tab === key ? 'text-link' : 'text-muted'}`}>
            <Icon size={20} aria-hidden="true" />{name}
          </button>
        ))}
        <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${tabs.slice(3).some(([key]) => key === tab) ? 'text-link' : 'text-muted'}`}>
          <Menu size={20} aria-hidden="true" />All pages
        </button>
      </nav>

      {sheet && <Sheet onClose={() => setSheet(false)}>{tabs.map((t) => item(t))}</Sheet>}
    </div>
  )
}

// The phone menu: a sheet that slides up from the bottom. Escape or tapping outside closes it.
function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.querySelector('button')?.focus() }, [])
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-night/60" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="All admin pages" onClick={(e) => e.stopPropagation()} className="rise max-h-[85%] w-full overflow-y-auto rounded-t-3xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="font-heading text-base font-semibold">All pages</p>
          <button type="button" onClick={onClose} aria-label="Close the menu" className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-pale"><X size={22} aria-hidden="true" /></button>
        </div>
        <nav aria-label="Admin" className="flex flex-col gap-1">{children}</nav>
      </div>
    </div>
  )
}

// "Are you sure?" box for deletes and other serious changes. The safe button (Cancel) has the focus, Escape cancels, Tab stays inside the box.
function Confirm({ title, text, yes, busy, onYes, onNo }: { title: string; text: string; yes: string; busy?: boolean; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.querySelector<HTMLButtonElement>('[data-first]')?.focus() }, [])

  // Escape cancels; Tab goes around the two buttons only
  function keys(e: React.KeyboardEvent) {
    if (e.key === 'Escape') onNo()
    if (e.key !== 'Tab') return
    const buttons = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 p-4 sm:items-center" onKeyDown={keys}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text" className="rise w-full max-w-md rounded-3xl bg-card p-6 shadow-pop">
        <h2 id="confirm-title" className="h2">{title}</h2>
        <p id="confirm-text" className="mt-2 text-base text-muted">{text}</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" data-first onClick={onNo} className="btn-outline sm:w-auto sm:px-6">Cancel</button>
          <button type="button" onClick={onYes} disabled={busy} className="flex min-h-12 items-center justify-center rounded-2xl bg-[#b42318] px-6 text-base font-semibold text-white disabled:opacity-60">{busy ? 'Working...' : yes}</button>
        </div>
      </div>
    </div>
  )
}

// A page title with a short line under it and (optionally) a button on the right
function Page({ title, intro, action, children }: { title: string; intro: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">{title}</h1>
          <p className="mt-1 text-base text-muted">{intro}</p>
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </>
  )
}

// Grey boxes while a page loads
function Loading() {
  return <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-24 rounded-2xl skeleton" /><div className="h-24 rounded-2xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
}

// A friendly empty state with Steppy
function Empty({ text, hint, mood = 'think' }: { text: string; hint?: string; mood?: 'think' | 'sleepy' | 'wave' }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-8 text-center">
      <Steppy mood={mood} size={96} decorative still />
      <p className="text-base font-semibold">{text}</p>
      {hint && <p className="max-w-md text-base text-muted">{hint}</p>}
    </div>
  )
}

// A red message for a problem (the server's own friendly words)
function Problem({ text, retry }: { text: string; retry?: () => void }) {
  return text ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text"><p>{text}</p>{retry && <button type="button" onClick={retry} className="btn-outline w-auto px-4">Try again</button>}</div> : null
}

// A small label: tone "ok" (peach), "warn" (red) or plain (grey). The words always say it too, colour is never the only sign.
function Badge({ tone, children }: { tone?: 'ok' | 'warn'; children: React.ReactNode }) {
  const look = tone === 'ok' ? 'bg-sky text-accent-text' : tone === 'warn' ? 'bg-danger-tint text-danger-text' : 'bg-soft text-muted'
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${look}`}>{children}</span>
}

// A yes / missing mark for the content table (optional things say "Not added" in grey, not "Missing" in red)
function Mark({ yes, optional }: { yes: boolean; optional?: boolean }) {
  return yes
    ? <span className="inline-flex items-center gap-1 text-base whitespace-nowrap md:whitespace-normal lg:whitespace-nowrap font-semibold text-link"><Check size={16} aria-hidden="true" />Yes</span>
    : optional
      ? <span className="inline-flex items-center gap-1 text-base whitespace-nowrap md:whitespace-normal lg:whitespace-nowrap text-muted"><Minus size={16} aria-hidden="true" />Not added</span>
      : <span className="inline-flex items-center gap-1 text-base whitespace-nowrap md:whitespace-normal lg:whitespace-nowrap font-semibold text-danger-text"><Minus size={16} aria-hidden="true" />Missing</span>
}

// A number card
function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="card p-4 lg:p-5">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 font-heading text-title font-semibold tracking-tight">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  )
}

// A bar chart of the last days (days = [{ day, label, count }]). Drawn with plain boxes; the numbers are also read out to screen readers.
function Bars({ days, name }: { days: Row[]; name: string }) {
  const top = Math.max(1, ...days.map((d) => d.count))
  const total = days.reduce((sum: number, d: Row) => sum + d.count, 0)
  if (total === 0) return <p className="rounded-2xl bg-pale p-4 text-base text-muted">Nothing yet in the last {days.length} days.</p>
  return (
    <div role="img" aria-label={`${name}, last ${days.length} days: ${days.map((d) => `${d.label} ${d.count}`).join(', ')}`}>
      <div className="flex h-36 items-end gap-1 border-b border-line-dark" aria-hidden="true">
        {days.map((d) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5" title={`${d.label}: ${d.count}`}>
            <span className="text-xs leading-none font-semibold text-muted">{d.count || ''}</span>
            <div className={`w-full max-w-6 rounded-t-md ${d.count ? 'bg-accent' : 'bg-line-dark'}`} style={{ height: d.count ? `${Math.max(6, (d.count / top) * 100)}px` : '2px' }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true"><span>{days[0].label}</span><span>{days[days.length - 1].label}</span></div>
    </div>
  )
}

// Dashboard: the numbers that say how learning is going
function Dashboard() {
  const { data: d, error, reload } = useGet('/api/admin/dashboard')
  return (
    <Page title="Dashboard" intro="How Skillstair is doing. Numbers are live and counted from the database.">
      {error && <Problem text={error} retry={reload} />}
      {!d && !error && <Loading />}
      {d && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            <Stat label="Learners" value={d.learners} note="signed up in all" />
            <Stat label="New today" value={d.new_today} note={`${d.new_week} in the last 7 days`} />
            <Stat label="Active today" value={d.active_today} note="finished a lesson, took a quick check or asked Steppy" />
            <Stat label="Lessons completed" value={d.lessons_completed} note="by all learners" />
            <Stat label="Quick-check pass rate" value={d.pass_rate === null ? '-' : `${d.pass_rate}%`} note={d.attempts ? `of ${d.attempts} attempts` : 'no attempts yet'} />
            <Stat label="Certificates" value={d.certificates} note="learners who finished a track" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card" aria-label="New sign-ups">
              <h2 className="h3 mb-3">New sign-ups</h2>
              <Bars days={d.signups} name="New sign-ups" />
            </section>
            <section className="card" aria-label="Lessons completed">
              <h2 className="h3 mb-3">Lessons completed</h2>
              <Bars days={d.completions} name="Lessons completed" />
            </section>
          </div>
          <section className="card" aria-label="Where learners stop">
            <h2 className="h3">Where learners stop</h2>
            <p className="mt-1 mb-4 text-sm text-muted">The last lesson each learner finished, when they have not finished the whole track. Many learners on one lesson may mean the next one is too hard or has a problem.</p>
            {d.where_stop.length === 0 ? <p className="rounded-2xl bg-pale p-4 text-base text-muted">Nobody has stopped part-way yet.</p> : (
              <ol className="flex flex-col gap-3">
                {d.where_stop.map((s: Row) => (
                  <li key={s.title} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-base"><span className="min-w-0 font-semibold">{s.title} <span className="font-normal text-muted">· {s.module}</span></span><span className="shrink-0 font-semibold">{s.learners}</span></div>
                    <div className="h-2.5 rounded-full bg-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(4, (s.learners / d.where_stop[0].learners) * 100)}%` }} /></div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Page>
  )
}

// Opportunities: search, filter, add, edit, publish, delete
function Opportunities() {
  const { data: tracks } = useGet('/api/tracks')
  const { data: list, error, reload } = useGet('/api/admin/opportunities')
  const [form, setForm] = useState<Row | null>(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [type, setType] = useState('all')
  const [doomed, setDoomed] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!tracks || (!list && !error)) return <Loading />

  // Updates one field of the form
  function change(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  // Sends the form: "Save draft" or "Publish" (the button decides), then uploads the flyer
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const status = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft'
    if (busy) return
    setProblem('')
    const file = fileRef.current?.files?.[0]
    if (file && file.size > MAX_FLYER_MB * 1024 * 1024) {
      setProblem(`That picture is too big. Please use one under ${MAX_FLYER_MB} MB.`)
      return
    }
    setBusy(true)
    try {
      const body = { ...form, deadline: form?.deadline || null, event_date: form?.type === 'Event' ? form?.event_date || null : null, event_time: form?.type === 'Event' ? form?.event_time ?? '' : '', track_id: form?.track_id || null, status }
      const saved = await send(form?.id ? 'PUT' : 'POST', form?.id ? `/api/admin/opportunities/${form.id}` : '/api/admin/opportunities', body)
      if (file) await send('PUT', `/api/admin/opportunities/${saved.id}/flyer`, file)
      setForm(null)
      setMessage(status === 'published' ? 'Published. Learners can see it now.' : 'Draft saved. Learners cannot see it yet.')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Publishes or unpublishes a listing
  async function flip(o: Row) {
    if (busy) return
    setProblem('')
    setBusy(true)
    try {
      await send('PUT', `/api/admin/opportunities/${o.id}`, { ...o, tags: o.tags_text, status: o.status === 'published' ? 'draft' : 'published' })
      await reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Deletes the listing the admin confirmed
  async function remove() {
    if (!doomed) return
    setBusy(true)
    try {
      await send('DELETE', `/api/admin/opportunities/${doomed.id}`)
      setMessage(`Deleted "${doomed.title}".`)
      setDoomed(null)
      reload()
    } catch (err) {
      setProblem((err as Error).message)
      setDoomed(null)
    }
    setBusy(false)
  }

  if (form) {
    const preview = form
    return (
      <>
        <button type="button" onClick={() => setForm(null)} className="link mt-2 text-base"><ChevronLeft size={18} aria-hidden="true" />All opportunities</button>
        <h1 className="mt-2 heading">{form.id ? 'Edit an opportunity' : 'Add an opportunity'}</h1>
        <p className="mt-1 text-base text-muted">Only add what you have checked yourself. Learners trust every listing.</p>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
          <form onSubmit={save} className="card grid gap-4 rounded-3xl p-5 sm:grid-cols-2 lg:p-6">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="title" className={fieldLabel}>Title</label>
              <input id="title" name="title" value={form.title} onChange={change} required maxLength={160} className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="organisation" className={fieldLabel}>Organisation</label>
              <input id="organisation" name="organisation" value={form.organisation} onChange={change} required className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="type" className={fieldLabel}>Type</label>
              <select id="type" name="type" value={form.type} onChange={change} className="input">
                {types.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="location" className={fieldLabel}>Location or Remote</label>
              <input id="location" name="location" value={form.location} onChange={change} placeholder={form.type === 'Event' ? 'Lagos, or Online' : 'Remote, Nigeria'} required={form.type === 'Event'} aria-describedby={form.type === 'Event' ? 'location-hint' : undefined} className="input" />
              {form.type === 'Event' && <p id="location-hint" className="text-sm text-muted">Where it happens. For a virtual event, write Online.</p>}
            </div>
            {form.type === 'Event' && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="event_date" className={fieldLabel}>Event date</label>
                  <input id="event_date" name="event_date" type="date" value={form.event_date} onChange={change} required className="input" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="event_time" className={fieldLabel}>Event time</label>
                  <input id="event_time" name="event_time" type="time" value={form.event_time} onChange={change} className="input" />
                </div>
              </>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="deadline" className={fieldLabel}>Deadline</label>
              <input id="deadline" name="deadline" type="date" value={form.deadline} onChange={change} aria-describedby="deadline-hint" className="input" />
              <p id="deadline-hint" className="text-sm text-muted">After this day the listing hides from learners by itself.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="official_link" className={fieldLabel}>Official link</label>
              <input id="official_link" name="official_link" type="url" pattern="https://.*" placeholder="https://" value={form.official_link} onChange={change} required aria-describedby="link-hint" className="input" />
              <p id="link-hint" className="text-sm text-muted">The organiser&apos;s own page, not a repost. Must start with https://</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="track_id" className={fieldLabel}>Fits track</label>
              <select id="track_id" name="track_id" value={form.track_id} onChange={change} className="input">
                <option value="">All tracks</option>
                {tracks.map((t: Row) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tags" className={fieldLabel}>Tags (optional)</label>
              <input id="tags" name="tags" value={form.tags} onChange={change} placeholder="remote, beginner, paid" aria-describedby="tags-hint" className="input" />
              <p id="tags-hint" className="text-sm text-muted">Words separated by commas. Up to 8.</p>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="description" className={fieldLabel}>Short description</label>
              <textarea id="description" name="description" rows={3} placeholder="What the role is and who should apply" value={form.description} onChange={change} className="input h-auto py-3" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="flyer" className={fieldLabel}>Flyer (optional)</label>
              <input id="flyer" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="flyer-hint" className="input h-auto rounded-2xl border-dashed bg-pale py-6 text-sm" />
              <p id="flyer-hint" className="text-sm text-muted">JPG, PNG or WebP, up to {MAX_FLYER_MB} MB.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="how_checked" className={fieldLabel}>How you checked it <span className="text-danger-text">(required)</span></label>
              <textarea id="how_checked" name="how_checked" rows={4} required placeholder="e.g. Found on the company's own LinkedIn page and opened the link" value={form.how_checked} onChange={change} className="input h-auto py-3" />
            </div>
            <div className="sm:col-span-2"><Problem text={problem} /></div>
            <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
              <button type="submit" value="draft" disabled={busy} className="btn-outline w-auto px-6 disabled:opacity-60">Save draft</button>
              <button type="submit" value="published" disabled={busy} className="btn-main w-auto px-8">{busy ? 'Saving...' : 'Publish'}</button>
            </div>
          </form>

          <aside className="flex flex-col gap-4">
            <p className="text-xs font-semibold text-muted">Preview: what learners see</p>
            <div className="flex gap-3.5 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-pale text-xs text-link">Flyer</div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-link">{preview.type} · {preview.location || 'Location'}</p>
                <p className="text-base font-semibold">{preview.title || 'Title'}</p>
                <p className="text-xs text-muted">{preview.organisation || 'Organisation'}</p>
                <p className="text-xs font-semibold text-link">{preview.deadline ? `Closes ${dayText(preview.deadline)}` : 'No deadline'}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-danger-tint p-4">
              <p className="text-base font-semibold text-danger-text">Before you publish</p>
              <p className="mt-1 text-base leading-normal text-danger-text">Open the official link. Check the deadline. Never post a job that asks learners to pay.</p>
            </div>
          </aside>
        </div>
      </>
    )
  }

  const word = search.trim().toLowerCase()
  const shown: Row[] = (list ?? []).filter((o: Row) => {
    if (word && !`${o.title} ${o.organisation} ${o.tags_text}`.toLowerCase().includes(word)) return false
    if (type !== 'all' && o.type !== type) return false
    if (status === 'expired') return o.expired
    if (status === 'published') return o.status === 'published' && !o.expired
    if (status === 'draft') return o.status !== 'published'
    return true
  })

  return (
    <Page title="Opportunities" intro="Only add what you have checked yourself. Learners trust every listing." action={<button type="button" onClick={() => { setMessage(''); setProblem(''); setForm(emptyForm) }} className="btn-main w-auto px-6">Add an opportunity</button>}>
      {error && <Problem text={error} retry={reload} />}
      {message && <p role="status" className="mb-3 rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">{message}</p>}
      <div className="mb-3"><Problem text={problem} /></div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative col-span-2 sm:col-span-1">
          <label htmlFor="opp-search" className="sr-only">Search opportunities</label>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input id="opp-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, organisation or tag" className="input pl-10" />
        </div>
        <div>
          <label htmlFor="opp-status" className="sr-only">Show</label>
          <select id="opp-status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
            <option value="all">All</option><option value="published">Published</option><option value="draft">Draft</option><option value="expired">Expired</option>
          </select>
        </div>
        <div>
          <label htmlFor="opp-type" className="sr-only">Type</label>
          <select id="opp-type" value={type} onChange={(e) => setType(e.target.value)} className="input">
            <option value="all">All types</option>{types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
      </div>
      {list?.length === 0 ? <Empty text="No opportunities yet" hint="Add the first one. Check the official link yourself before you publish." /> : shown.length === 0 ? <Empty text="Nothing matches" hint="Try another word or clear the filters." mood="sleepy" /> : (
        <ul className="flex flex-col gap-3">
          {shown.map((o: Row) => (
            <li key={o.id} className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="text-base font-semibold">{o.title}</p>
                <p className="text-sm text-muted">{o.organisation} · {o.type}{o.location ? ` · ${o.location}` : ''} · {o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  {o.expired ? <Badge tone="warn">Expired</Badge> : <Badge tone={o.status === 'published' ? 'ok' : undefined}>{o.status === 'published' ? 'Published' : 'Draft'}</Badge>}
                  {o.expired && o.status === 'published' && <Badge>Hidden from learners</Badge>}
                  {o.tags.map((t: string) => <Badge key={t}>{t}</Badge>)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 lg:flex-nowrap">
                <button type="button" onClick={() => { setMessage(''); setProblem(''); setForm({ ...o, deadline: o.deadline ?? '', event_date: o.event_date ?? '', event_time: o.event_time ?? '', track_id: o.track_id ?? '', tags: o.tags_text }) }} className="btn-outline w-auto min-h-11 px-4">Edit</button>
                <button type="button" onClick={() => flip(o)} disabled={busy} className="btn-outline w-auto min-h-11 px-4 disabled:opacity-60">{o.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                <button type="button" onClick={() => setDoomed(o)} aria-label={`Delete ${o.title}`} className="btn-outline w-auto min-h-11 px-4 text-danger-text"><Trash2 size={18} aria-hidden="true" />Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {doomed && <Confirm title="Delete this opportunity?" text={`"${doomed.title}" will be removed for good, and so will every learner's saved mark on it. This cannot be undone. To hide it only for now, use Unpublish instead.`} yes="Delete it" busy={busy} onYes={remove} onNo={() => setDoomed(null)} />}
    </Page>
  )
}

// Learners: search, see progress, pause an account, make or remove admin
function Learners({ myId }: { myId: string }) {
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState('')
  const { data, error, reload } = useGet(`/api/admin/learners?search=${encodeURIComponent(search)}&offset=${page * 30}`, true)

  // Waits until the admin stops typing, then searches
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(typed.trim()); setPage(0) }, 300)
    return () => clearTimeout(timer)
  }, [typed])

  if (openId) return <LearnerDetail id={openId} myId={myId} onBack={() => setOpenId('')} />
  return (
    <Page title="Learners" intro="Everyone who signed up. Search by name or email.">
      <div className="relative mb-4">
        <label htmlFor="learner-search" className="sr-only">Search learners by name or email</label>
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input id="learner-search" type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Search by name or email" className="input pl-10" />
      </div>
      {data && !data.emails_known && <p className="mb-3 rounded-xl bg-pale p-3 text-sm text-muted">Emails cannot be read from the sign-in system right now, so search works on names only.</p>}
      {error && <Problem text={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && data.learners.length === 0 && <Empty text={search ? 'No learner found' : 'No learners yet'} hint={search ? 'Check the spelling, or try part of the email.' : 'When people sign up they appear here.'} mood="sleepy" />}
      {data && data.learners.length > 0 && (
        <>
          <p className="mb-2 text-base text-muted" aria-live="polite">{data.total} {data.total === 1 ? 'learner' : 'learners'}{search ? ` match "${search}"` : ''}</p>
          <div className="md:overflow-x-auto md:rounded-3xl md:border md:border-line md:bg-card md:p-2">
            <table className="block w-full text-left md:table">
              <thead className="hidden md:table-header-group"><tr className="border-b border-line"><th scope="col" className={th}>Learner</th><th scope="col" className={th}>Track</th><th scope="col" className={th}>Progress</th><th scope="col" className={th}>Last active</th><th scope="col" className={th}>Status</th><th scope="col" className={th}><span className="sr-only">Open</span></th></tr></thead>
              <tbody className="flex flex-col gap-3 md:table-row-group">
                {data.learners.map((l: Row) => (
                  <tr key={l.id} className={tr}>
                    <td data-label="Learner" className={td}>
                      <span className="flex items-center gap-3"><Avatar name={l.name} url={l.avatar_url} size={36} decorative /><span className="min-w-0"><span className="block font-semibold">{l.name}</span><span className="block text-sm [overflow-wrap:anywhere] text-muted">{l.email ?? ''}</span></span></span>
                    </td>
                    <td data-label="Track" className={`${td} text-base md:text-base`}>{l.track || <span className="text-muted">Not chosen</span>}</td>
                    <td data-label="Progress" className={`${td} text-base md:text-base`}>{l.lessons_total ? `${l.lessons_done} of ${l.lessons_total} lessons (${l.percent}%)` : '-'}</td>
                    <td data-label="Last active" className={`${td} text-base md:text-base`}>{l.last_active ? dayText(l.last_active) : 'Never'}</td>
                    <td data-label="Status" className={td}><span className="flex flex-wrap gap-1.5">{l.disabled ? <Badge tone="warn">Paused</Badge> : <Badge tone="ok">Active</Badge>}{l.is_admin && <Badge>Admin</Badge>}{l.certificate_id && <Badge>Certificate</Badge>}</span></td>
                    <td className={`${td} md:text-right`}><button type="button" onClick={() => setOpenId(l.id)} aria-label={`Open ${l.name}`} className="btn-outline min-h-11 w-full px-4 md:w-auto">Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0} className="btn-outline w-auto px-5 disabled:opacity-50">Previous</button>
            <span className="text-sm text-muted">Page {page + 1} of {Math.max(1, Math.ceil(data.total / 30))}</span>
            <button type="button" onClick={() => setPage(page + 1)} disabled={(page + 1) * 30 >= data.total} className="btn-outline w-auto px-5 disabled:opacity-50">Next</button>
          </div>
        </>
      )}
    </Page>
  )
}

// One learner in detail, with the two serious actions behind a confirm box
function LearnerDetail({ id, myId, onBack }: { id: string; myId: string; onBack: () => void }) {
  const { data: l, error, reload } = useGet(`/api/admin/learners/${id}`)
  const [ask, setAsk] = useState<'pause' | 'allow' | 'admin' | 'unadmin' | ''>('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  const [reason, setReason] = useState('')

  // Takes the learner's portfolio down (with a reason they can read), or puts it back
  async function takeDown(takenDown: boolean) {
    setBusy(true)
    setProblem('')
    setMessage('')
    try {
      await send('PUT', `/api/admin/learners/${id}/portfolio`, { taken_down: takenDown, reason })
      setMessage(takenDown ? 'The portfolio is hidden on every link.' : 'The portfolio is back.')
      setReason('')
      await reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Does the action the admin confirmed
  async function run() {
    setBusy(true)
    setProblem('')
    try {
      if (ask === 'pause' || ask === 'allow') {
        const result = await send('PUT', `/api/admin/learners/${id}/disabled`, { value: ask === 'pause' })
        setMessage(ask === 'allow' ? 'The account works again.' : result.login_blocked ? 'The account is paused. They cannot sign in or use the app.' : 'The account is paused. They cannot use the app (their sign-in was not blocked at Supabase, but every page says no).')
      } else {
        await send('PUT', `/api/admin/learners/${id}/admin`, { value: ask === 'admin' })
        setMessage(ask === 'admin' ? 'They are an admin now.' : 'Admin rights removed.')
      }
      await reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setAsk('')
    setBusy(false)
  }

  const words = {
    pause: ['Pause this account?', 'They will not be able to sign in or use Skillstair until you allow it again. Their progress is kept.', 'Pause the account'],
    allow: ['Allow this account again?', 'They can sign in and learn again.', 'Allow the account'],
    admin: ['Make this person an admin?', 'An admin can add and delete opportunities, pause accounts and see all learners. Only do this for someone you trust.', 'Make admin'],
    unadmin: ['Remove admin rights?', 'They go back to being a normal learner.', 'Remove admin'],
  }
  return (
    <>
      <button type="button" onClick={onBack} className="link mt-2 text-base"><ChevronLeft size={18} aria-hidden="true" />All learners</button>
      {error && <div className="mt-3"><Problem text={error} retry={reload} /></div>}
      {!l && !error && <div className="mt-4"><Loading /></div>}
      {l && (
        <>
          <div className="mt-3 flex items-center gap-4">
            <Avatar name={l.name} url={l.avatar_url} size={64} decorative />
            <div className="min-w-0">
              <h1 className="h1 break-words">{l.name}</h1>
              <p className="text-base [overflow-wrap:anywhere] text-muted">{l.email ?? 'Email not available'}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">{l.disabled ? <Badge tone="warn">Paused</Badge> : <Badge tone="ok">Active</Badge>}{l.is_admin && <Badge>Admin</Badge>}</p>
            </div>
          </div>
          {message && <p role="status" className="mt-4 rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">{message}</p>}
          <div className="mt-4"><Problem text={problem} /></div>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Lessons done" value={l.lessons_total ? `${l.lessons_done} of ${l.lessons_total}` : '0'} note={l.track || 'No track chosen'} />
            <Stat label="XP" value={l.xp} note={`${l.modules_done} of ${l.modules_total} modules done`} />
            <Stat label="Streak" value={`${l.streak} ${l.streak === 1 ? 'day' : 'days'}`} note={l.last_active ? `last active ${dayText(l.last_active)}` : 'not active yet'} />
            <Stat label="Certificate" value={l.certificate_id ? 'Yes' : 'Not yet'} note={l.certificate_id ?? `${l.quizzes_taken} ${l.quizzes_taken === 1 ? 'quick check' : 'quick checks'} taken`} />
          </div>
          <div className="card mt-4 grid gap-1 text-base sm:grid-cols-2">
            <p><b>Joined:</b> {l.joined ? dayText(l.joined) : 'unknown'}</p>
            <p><b>Projects reviewed:</b> {l.projects_reviewed}</p>
            <p><b>Study time:</b> {l.hours_per_week ? `${l.hours_per_week} hours a week` : 'not said'}</p>
            <p className="break-words"><b>Goal:</b> {l.goal || 'not said'}</p>
          </div>
          {(l.public || l.taken_down) && (
            <div className="card mt-4 flex flex-col gap-3">
              <h2 className="h3">Portfolio: {l.taken_down ? 'taken down' : 'public'}</h2>
              {l.taken_down ? (
                <button type="button" onClick={() => takeDown(false)} disabled={busy} className="btn-outline sm:w-auto sm:self-start sm:px-6">Put it back</button>
              ) : (
                <>
                  <a href={l.slug ? `/p/${l.slug}` : `/portfolio/${l.id}`} target="_blank" rel="noreferrer" className="link text-base">Open the public page</a>
                  <label htmlFor="takedown-reason" className="text-sm font-semibold">Why are you taking it down? (the learner reads this)</label>
                  <input id="takedown-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className="input" />
                  <button type="button" onClick={() => takeDown(true)} disabled={busy || !reason.trim()} className="btn-outline sm:w-auto sm:self-start sm:px-6">Take it down</button>
                </>
              )}
            </div>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {l.id === myId ? <p className="rounded-xl bg-pale p-3 text-sm text-muted">This is you, so you cannot pause or demote yourself here.</p> : (
              <>
                <button type="button" onClick={() => setAsk(l.disabled ? 'allow' : 'pause')} className="btn-outline sm:w-auto sm:px-6">{l.disabled ? 'Allow this account' : 'Pause this account'}</button>
                <button type="button" onClick={() => setAsk(l.is_admin ? 'unadmin' : 'admin')} className="btn-outline sm:w-auto sm:px-6">{l.is_admin ? 'Remove admin rights' : 'Make admin'}</button>
              </>
            )}
          </div>
          {ask && <Confirm title={words[ask][0]} text={words[ask][1]} yes={words[ask][2]} busy={busy} onYes={run} onNo={() => setAsk('')} />}
        </>
      )}
    </>
  )
}

// Content status: every lesson and what it has
function ContentStatus() {
  const { data: tracks, error, reload } = useGet('/api/admin/content')
  const [posters, setPosters] = useState<Row | null>(null)
  const [onlyGaps, setOnlyGaps] = useState(false)

  // The thumbnails are picture files on the website: the list says which lessons have one
  useEffect(() => {
    fetch('/posters/manifest.json').then((r) => (r.ok ? r.json() : {})).then(setPosters).catch(() => setPosters({}))
  }, [])

  return (
    <Page title="Content status" intro="Every lesson, and what is still missing. A lesson shows to learners as ready when it has a video and a quick check.">
      {error && <Problem text={error} retry={reload} />}
      {(!tracks || !posters) && !error && <Loading />}
      {tracks && posters && (
        <>
          <label className="mb-4 flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-base font-semibold">
            <input type="checkbox" className="check size-5 rounded" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} />Only show lessons with something missing (video, quick check or thumbnail)
          </label>
          {tracks.length === 0 && <Empty text="No tracks yet" hint="Run the seed step to load the course." />}
          {tracks.map((t: Row) => {
            const lessons: Row[] = t.lessons.filter((x: Row) => !onlyGaps || !(x.video && x.quiz && posters[x.code]))
            return (
              <section key={t.id} className="mb-8" aria-label={t.title}>
                <h2 className="h2">{t.title} <Badge tone={t.status === 'active' ? 'ok' : undefined}>{t.status === 'active' ? 'Open' : 'Coming soon'}</Badge></h2>
                <p className="mt-1 mb-3 text-base text-muted">{t.ready} of {t.lessons.length} lessons ready</p>
                {t.lessons.length === 0 ? <p className="card text-muted">No lessons in this track yet.</p> : lessons.length === 0 ? <p className="card text-muted">Nothing is missing here.</p> : (
                  <div className="md:overflow-x-auto md:rounded-3xl md:border md:border-line md:bg-card md:p-2">
                    <table className="block w-full text-left md:table">
                      <thead className="hidden md:table-header-group"><tr className="border-b border-line"><th scope="col" className={th}>Lesson</th><th scope="col" className={th}>Status</th><th scope="col" className={th}>Video</th><th scope="col" className={th}>Captions</th><th scope="col" className={th}>Stream (HLS)</th><th scope="col" className={th}>Thumbnail</th><th scope="col" className={th}>Quick check</th></tr></thead>
                      <tbody className="flex flex-col gap-3 md:table-row-group">
                        {lessons.map((x) => (
                          <tr key={x.id} className={tr}>
                            <td data-label="Lesson" className={td}><span className="min-w-0"><span className="block font-semibold">{x.module_number}.{x.lesson_number} {x.title}</span><span className="block text-sm text-muted">{x.minutes ? `${x.minutes} min` : 'length not set'}</span></span></td>
                            <td data-label="Status" className={td}>{x.ready ? <Badge tone="ok">Ready</Badge> : <Badge>Coming soon</Badge>}</td>
                            <td data-label="Video" className={td}><Mark yes={x.video} /></td>
                            <td data-label="Captions" className={td}><Mark yes={x.captions} optional /></td>
                            <td data-label="Stream (HLS)" className={td}><Mark yes={x.hls} optional /></td>
                            <td data-label="Thumbnail" className={td}><Mark yes={Boolean(posters[x.code])} /></td>
                            <td data-label="Quick check" className={td}>{x.quiz ? <span className="text-base font-semibold whitespace-nowrap text-link">{x.quiz} questions</span> : <Mark yes={false} />}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )
          })}
        </>
      )}
    </Page>
  )
}

// Notify me: how many learners want each coming-soon track, and who
function Interest() {
  const { data: rows, error, reload } = useGet('/api/admin/interest')
  const [openId, setOpenId] = useState('')
  const { data: people, error: peopleError } = useGet(openId ? `/api/admin/interest/${openId}` : null)
  const total = (rows ?? []).reduce((sum: number, row: Row) => sum + row.count, 0)
  return (
    <Page title="Notify me" intro="How many learners asked to be told when a track is ready. Each learner is counted once for each track.">
      {error && <Problem text={error} retry={reload} />}
      {!rows && !error && <Loading />}
      {rows?.length === 0 && <Empty text="Every track is open" hint="Nobody is waiting for a track." mood="wave" />}
      {rows && rows.length > 0 && (
        <>
          <p className="mb-3 text-base font-semibold">{total} {total === 1 ? 'request' : 'requests'} in all</p>
          <ul className="flex flex-col gap-3">
            {rows.map((row: Row) => (
              <li key={row.track_id} className="card flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-base font-semibold">{row.title}</p>
                  <p className="shrink-0 rounded-full bg-pale px-4 py-1.5 text-base font-semibold text-link">{row.count} {row.count === 1 ? 'learner' : 'learners'}</p>
                </div>
                {row.count > 0 && <button type="button" onClick={() => setOpenId(openId === row.track_id ? '' : row.track_id)} aria-expanded={openId === row.track_id} className="btn-outline min-h-11 sm:w-fit sm:px-5">{openId === row.track_id ? 'Hide the list' : 'See who asked'}</button>}
                {openId === row.track_id && (
                  <div>
                    {peopleError && <Problem text={peopleError} />}
                    {!people && !peopleError && <div className="h-16 rounded-2xl skeleton" role="status" aria-label="Getting things ready..." />}
                    {people && (
                      <ul className="divide-y divide-line rounded-2xl border border-line">
                        {people.map((p: Row) => <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2.5 text-base"><span className="font-semibold">{p.name}</span><span className="[overflow-wrap:anywhere] text-muted">{p.email ?? ''}</span><span className="text-sm text-muted">asked {dayText(p.asked_on)}</span></li>)}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}

// Announcements: the banner at the top of every learner's Home page
function Announcements() {
  const { data: list, error, reload } = useGet('/api/admin/announcements')
  const [form, setForm] = useState<Row | null>(null)
  const [doomed, setDoomed] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  // Saves the announcement (new or edited)
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setProblem('')
    setBusy(true)
    try {
      const body = { text: form?.text, link: form?.link ?? '', starts_on: form?.starts_on, ends_on: form?.ends_on || null }
      await send(form?.id ? 'PUT' : 'POST', form?.id ? `/api/admin/announcements/${form.id}` : '/api/admin/announcements', body)
      setForm(null)
      setMessage('Saved. Learners see it on their Home page from the start date.')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Deletes the announcement the admin confirmed
  async function remove() {
    if (!doomed) return
    setBusy(true)
    try {
      await send('DELETE', `/api/admin/announcements/${doomed.id}`)
      setMessage('Announcement deleted.')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setDoomed(null)
    setBusy(false)
  }

  if (form) {
    return (
      <>
        <button type="button" onClick={() => setForm(null)} className="link mt-2 text-base"><ChevronLeft size={18} aria-hidden="true" />All announcements</button>
        <h1 className="mt-2 heading">{form.id ? 'Edit the announcement' : 'New announcement'}</h1>
        <form onSubmit={save} className="card mt-6 grid max-w-2xl gap-4 p-5 sm:grid-cols-2 lg:p-6">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="ann-text" className={fieldLabel}>Message</label>
            <textarea id="ann-text" rows={3} maxLength={300} required value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} aria-describedby="ann-count" className="input h-auto py-3" />
            <p id="ann-count" className="text-sm text-muted">{form.text.length} of 300 letters. Keep it short and kind.</p>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="ann-link" className={fieldLabel}>Link (optional)</label>
            <input id="ann-link" type="url" pattern="https://.*" placeholder="https://" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className="input" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ann-start" className={fieldLabel}>Show from</label>
            <input id="ann-start" type="date" required value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} className="input" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ann-end" className={fieldLabel}>Show until (optional)</label>
            <input id="ann-end" type="date" min={form.starts_on} value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} className="input" />
          </div>
          <div className="sm:col-span-2">
            <p className="mb-2 text-xs font-semibold text-muted">Preview: what learners see</p>
            <div className="flex items-start gap-3 rounded-2xl bg-sky p-4 text-accent-text"><Megaphone size={20} aria-hidden="true" className="mt-0.5 shrink-0" /><p className="text-base font-semibold">{form.text || 'Your message'}{form.link && <span className="underline"> Learn more</span>}</p></div>
          </div>
          <div className="sm:col-span-2"><Problem text={problem} /></div>
          <div className="flex justify-end gap-3 sm:col-span-2">
            <button type="button" onClick={() => setForm(null)} className="btn-outline w-auto px-6">Cancel</button>
            <button type="submit" disabled={busy} className="btn-main w-auto px-8">{busy ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </>
    )
  }

  const stateBadge = (s: string) => (s === 'live' ? <Badge tone="ok">Showing now</Badge> : s === 'scheduled' ? <Badge>Starts later</Badge> : <Badge>Ended</Badge>)
  return (
    <Page title="Announcements" intro="A short message at the top of the learners' Home page. Learners can close it." action={<button type="button" onClick={() => { setMessage(''); setProblem(''); setForm({ text: '', link: '', starts_on: localToday(), ends_on: '' }) }} className="btn-main w-auto px-6">New announcement</button>}>
      {error && <Problem text={error} retry={reload} />}
      {message && <p role="status" className="mb-3 rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">{message}</p>}
      <div className="mb-3"><Problem text={problem} /></div>
      {!list && !error && <Loading />}
      {list?.length === 0 && <Empty text="No announcements yet" hint="Use one for news like a new lesson, an event or a holiday break." mood="wave" />}
      <ul className="flex flex-col gap-3">
        {list?.map((a: Row) => (
          <li key={a.id} className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="text-base font-semibold break-words">{a.text}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{stateBadge(a.state)} <span>{a.ends_on ? `${dayText(a.starts_on)} to ${dayText(a.ends_on)}` : `From ${dayText(a.starts_on)} until deleted`}</span>{a.link && <span className="min-w-0 [overflow-wrap:anywhere]">{a.link}</span>}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setMessage(''); setProblem(''); setForm({ ...a, ends_on: a.ends_on ?? '' }) }} className="btn-outline w-auto min-h-11 px-4">Edit</button>
              <button type="button" onClick={() => setDoomed(a)} aria-label="Delete this announcement" className="btn-outline w-auto min-h-11 px-4 text-danger-text"><Trash2 size={18} aria-hidden="true" />Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {doomed && <Confirm title="Delete this announcement?" text="It disappears from every learner's Home page at once. This cannot be undone." yes="Delete it" busy={busy} onYes={remove} onNo={() => setDoomed(null)} />}
    </Page>
  )
}

// Certificates: type an ID and see if it is real, and whose
function Certificates() {
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Row | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  // Looks the ID up on the server
  async function look(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const id = code.trim()
    if (!id) return
    setBusy(true)
    setProblem('')
    setResult(null)
    try {
      setResult({ ...(await get(`/api/admin/certificates/${encodeURIComponent(id)}`)), asked: id })
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  return (
    <Page title="Certificates" intro="Check a certificate ID that someone showed you (it is printed on the certificate).">
      <form onSubmit={look} className="card flex max-w-xl flex-col gap-3 p-5">
        <label htmlFor="cert-id" className={fieldLabel}>Certificate ID</label>
        <input id="cert-id" value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} autoComplete="off" spellCheck={false} placeholder="Paste or type the ID" className="input" />
        <button type="submit" disabled={busy || !code.trim()} className="btn-main sm:w-fit sm:px-8">{busy ? 'Checking...' : 'Check it'}</button>
      </form>
      <div className="mt-4 max-w-xl" aria-live="polite">
        <Problem text={problem} />
        {result && (result.valid ? (
          <div className="card flex flex-col gap-1 border-brand">
            <p className="flex items-center gap-2 text-base font-semibold text-link"><Check size={20} aria-hidden="true" />This certificate is real</p>
            <p className="mt-1 text-base"><b>Name:</b> {result.name || '(no name)'}</p>
            <p className="text-base"><b>Track:</b> {result.track}</p>
            <p className="text-base"><b>Issued:</b> {dayText(result.issued_on)}</p>
            {result.email && <p className="text-base [overflow-wrap:anywhere]"><b>Email:</b> {result.email}</p>}
            <p className="text-base"><b>ID:</b> {result.id}</p>
            <Link to={`/verify/${result.id}`} className="link mt-2 text-base">Open the public page</Link>
          </div>
        ) : (
          <div className="rounded-2xl bg-danger-tint p-4">
            <p className="flex items-center gap-2 text-base font-semibold text-danger-text"><X size={20} aria-hidden="true" />Not valid</p>
            <p className="mt-1 text-base text-danger-text">We have no certificate with the ID &quot;{result.asked}&quot;. Check each letter and number, then try again.</p>
          </div>
        ))}
      </div>
    </Page>
  )
}

// Ask Steppy: how much it is used and how often the hourly limit stops someone. Never what anyone asked.
function AskSteppy() {
  const { data: s, error, reload } = useGet('/api/admin/steppy')
  return (
    <Page title="Ask Steppy" intro="How often learners ask Steppy, and how often the limit stops them. You never see what anyone asked.">
      {error && <Problem text={error} retry={reload} />}
      {!s && !error && <Loading />}
      {s && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <Stat label="Questions to Steppy" value={s.questions} note="last 14 days" />
            <Stat label="Learners asking" value={s.learners_asking} note="last 14 days" />
            <Stat label="Limit reached" value={s.limit_hits} note={`${s.learners_limited} ${s.learners_limited === 1 ? 'learner' : 'learners'} · limit is ${s.limit_per_hour} an hour`} />
            <Stat label="Project Coach questions" value={s.coach_questions} note="last 14 days" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card" aria-label="Questions a day">
              <h2 className="h3 mb-3">Questions a day</h2>
              <Bars days={s.per_day} name="Questions a day" />
            </section>
            <section className="card" aria-label="Times the limit was reached">
              <h2 className="h3 mb-3">Times the limit was reached</h2>
              <Bars days={s.limit_hits_per_day} name="Times the limit was reached" />
            </section>
          </div>
        </div>
      )}
    </Page>
  )
}

// Activity: what every admin did (newest first)
function Activity() {
  const [page, setPage] = useState(0)
  const { data, error, reload } = useGet(`/api/admin/activity?offset=${page * 50}`, true)
  return (
    <Page title="Activity" intro="Everything an admin did: who, what and when. It cannot be changed or deleted from here.">
      {error && <Problem text={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && data.items.length === 0 && <Empty text="Nothing yet" hint="When an admin adds, edits or deletes something, it is written here." mood="sleepy" />}
      {data && data.items.length > 0 && (
        <>
          <div className="md:overflow-x-auto md:rounded-3xl md:border md:border-line md:bg-card md:p-2">
            <table className="block w-full text-left md:table">
              <thead className="hidden md:table-header-group"><tr className="border-b border-line"><th scope="col" className={th}>When</th><th scope="col" className={th}>Who</th><th scope="col" className={th}>What</th><th scope="col" className={th}>About</th></tr></thead>
              <tbody className="flex flex-col gap-3 md:table-row-group">
                {data.items.map((i: Row) => (
                  <tr key={i.id} className={tr}>
                    <td data-label="When" className={`${td} text-base md:text-base whitespace-nowrap`}>{whenText(i.when)}</td>
                    <td data-label="Who" className={`${td} text-base md:text-base font-semibold`}>{i.who}</td>
                    <td data-label="What" className={`${td} text-base md:text-base`}>{i.action}</td>
                    <td data-label="About" className={`${td} text-base md:text-base break-words text-muted`}>{i.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0} className="btn-outline w-auto px-5 disabled:opacity-50">Newer</button>
            <span className="text-sm text-muted">Page {page + 1}</span>
            <button type="button" onClick={() => setPage(page + 1)} disabled={!data.more} className="btn-outline w-auto px-5 disabled:opacity-50">Older</button>
          </div>
        </>
      )}
    </Page>
  )
}

// Project reviews: read the learner's work and give a score
function Reviews() {
  const { data: reviews, error, reload } = useGet('/api/admin/reviews')
  const [problem, setProblem] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const [savedId, setSavedId] = useState<number | null>(null)

  // Approves or rejects one project (the button that was pressed says which)
  async function decide(e: React.FormEvent<HTMLFormElement>, id: number) {
    e.preventDefault()
    if (savingId !== null) return
    const decision = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'approve'
    const form = new FormData(e.currentTarget)
    const value = form.get('score') ? Number(form.get('score')) : null
    setProblem('')
    setSavedId(null)
    setSavingId(id)
    try {
      await send('PUT', `/api/admin/reviews/${id}`, { decision, score: value, reason: String(form.get('reason') ?? '') })
      setSavedId(id)
      await reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setSavingId(null)
  }

  return (
    <Page title="Project reviews" intro="Read the work, then approve it or reject it with a reason. Approving the capstone needs a score at or above its pass mark.">
      <Problem text={error} retry={reload} />
      <Problem text={problem} />
      {!reviews && !error && <Loading />}
      {reviews?.length === 0 && <Empty text="No projects to review" hint="When a learner sends a project for review, it shows up here." mood="sleepy" />}
      <ul className="flex flex-col gap-4">
        {reviews?.map((r: Row) => (
          <li key={r.id} className="card flex flex-col gap-3 p-5">
            <div>
              <p className="text-base font-semibold">{r.project}</p>
              <p className="text-sm text-muted">{r.learner} · <b>{r.status === 'submitted' ? 'Pending' : r.status === 'reviewed' ? 'Approved' : 'Rejected'}{r.score !== null && ` · ${r.score}%`}</b>{r.tries !== null && ` · Try ${r.tries} of 3`}</p>
            </div>
            <ol className="flex flex-col gap-1.5 text-base">
              {r.work.map((w: Row) => <li key={w.milestone}><b>{w.milestone}:</b> <span className="break-words">{w.submission}</span></li>)}
            </ol>
            {r.marking && (
              <p className="text-sm text-muted">Marking: {Object.entries(r.marking).map(([part, points]) => `${part} (${points})`).join(', ')}. Pass mark {r.pass_percent}%.</p>
            )}
            <form key={r.status} onSubmit={(e) => decide(e, r.id)} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`score-${r.id}`} className="text-sm font-semibold">Score (0 to 100{r.pass_percent ? '' : ', optional'})</label>
                <input id={`score-${r.id}`} name="score" type="number" inputMode="numeric" min={0} max={100} defaultValue={r.score ?? ''} className="input w-32" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`reason-${r.id}`} className="text-sm font-semibold">Reason (needed to reject; the learner reads it)</label>
                <textarea id={`reason-${r.id}`} name="reason" rows={2} maxLength={1000} defaultValue={r.reason} className="input h-auto py-3" />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" value="approve" disabled={savingId !== null} className="btn-main w-auto px-6">{savingId === r.id ? 'Saving...' : 'Approve'}</button>
                <button type="submit" value="reject" disabled={savingId !== null} className="btn-outline w-auto px-6">Reject</button>
                <span role="status" className="text-sm font-semibold text-accent-text">{savedId === r.id ? 'Saved' : ''}</span>
              </div>
            </form>
          </li>
        ))}
      </ul>
    </Page>
  )
}
