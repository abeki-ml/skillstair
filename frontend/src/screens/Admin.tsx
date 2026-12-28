import { useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { send, useGet, type Row } from '../api'
import { ThemeToggle } from './Welcome'

const types = ['Grant', 'Internship', 'Job', 'Training', 'Event']
const emptyForm = { title: '', organisation: '', type: 'Job', location: '', event_date: '', event_time: '', deadline: '', official_link: '', track_id: '', description: '', how_checked: '' }

// Admin: add, edit, publish and unpublish opportunities (admins only)
export default function Admin() {
  const { data: me } = useGet('/api/me')
  const { data: tracks } = useGet('/api/tracks')
  const { data: list, error, reload } = useGet(me?.is_admin ? '/api/admin/opportunities' : null)
  const [form, setForm] = useState<Row | null>(null)
  const [tab, setTab] = useState('opportunities')
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  if (me && !me.is_admin) return <Navigate to="/home" replace />
  if (!me || !tracks || (!list && !error)) return <div className="flex flex-col gap-3 p-5" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>

  // Updates one field of the form
  function change(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  // Sends the form: "Save draft" or "Publish" (the button decides), then uploads the flyer
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const status = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft'
    setProblem('')
    try {
      const body = { ...form, deadline: form?.deadline || null, event_date: form?.type === 'Event' ? form?.event_date || null : null, event_time: form?.type === 'Event' ? form?.event_time ?? '' : '', track_id: form?.track_id || null, status }
      const saved = await send(form?.id ? 'PUT' : 'POST', form?.id ? `/api/admin/opportunities/${form.id}` : '/api/admin/opportunities', body)
      const file = fileRef.current?.files?.[0]
      if (file) await send('PUT', `/api/admin/opportunities/${saved.id}/flyer`, file)
      setForm(null)
      setMessage(status === 'published' ? 'Published. Learners can see it now.' : 'Draft saved. Learners cannot see it yet.')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Publishes or unpublishes a listing
  async function flip(o: Row) {
    try {
      await send('PUT', `/api/admin/opportunities/${o.id}`, { ...o, status: o.status === 'published' ? 'draft' : 'published' })
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  const label = 'text-[15px] font-semibold'
  const preview = form ?? emptyForm

  return (
    <div className="flex h-full flex-col lg:flex-row print:block print:h-auto">
      <aside className="flex shrink-0 flex-col gap-2 overflow-y-auto border-b border-line bg-card p-3 lg:w-64 lg:gap-7 lg:border-r lg:border-b-0 lg:p-4 lg:py-6">
        <div className="flex items-center gap-2.5 px-2">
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
          <span className="font-heading text-2xl font-semibold tracking-tighter">skillstair</span>
          <span className="rounded-lg bg-night px-2.5 py-1 text-xs font-semibold text-white">Admin</span>
          <ThemeToggle className="ml-auto" />
        </div>
        <nav aria-label="Admin" className="flex gap-1 lg:flex-col">
          {[['opportunities', 'Opportunities'], ['reviews', 'Project reviews'], ['interest', 'Track interest']].map(([key, name]) => (
            <button key={key} type="button" onClick={() => { setForm(null); setTab(key) }} aria-current={tab === key ? 'page' : undefined} className={`flex min-h-12 items-center rounded-xl px-3.5 font-semibold ${tab === key ? 'bg-pale text-link' : 'text-muted hover:bg-pale'}`}>{name}</button>
          ))}
        </nav>
      </aside>

      <main data-scroll className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-4xl">
        <Link to="/home" className="link text-[15px]"><ChevronLeft size={18} aria-hidden="true" />Back to the app</Link>
        {error && <p role="alert" className="card mt-3 text-danger-text">{error}</p>}
        {message && <p role="status" className="mt-3 rounded-xl bg-sky p-3 text-sm font-semibold text-link">{message}</p>}

        {tab === 'reviews' ? <Reviews /> : tab === 'interest' ? <Interest /> : !form ? (
          <>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="h1">Opportunities</h1>
                <p className="mt-1 text-base text-muted">Only add what you have checked yourself. Learners trust every listing.</p>
              </div>
              <button type="button" onClick={() => { setMessage(''); setForm(emptyForm) }} className="btn-blue w-auto px-6">Add an opportunity</button>
            </div>
            {problem && <p role="alert" className="mt-3 rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
            <ul className="mt-6 flex flex-col gap-3">
              {list?.length === 0 && <li className="card text-muted">No opportunities yet. Add the first one.</li>}
              {list?.map((o: Row) => (
                <li key={o.id} className="card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">{o.title}</p>
                    <p className="text-sm text-muted">{o.organisation} · {o.type} · {o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'} · <b>{o.status === 'published' ? 'Published' : 'Draft'}</b></p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setMessage(''); setForm({ ...o, deadline: o.deadline ?? '', event_date: o.event_date ?? '', event_time: o.event_time ?? '', track_id: o.track_id ?? '' }) }} className="btn-outline w-auto min-h-11 px-4">Edit</button>
                    <button type="button" onClick={() => flip(o)} className="btn-outline w-auto min-h-11 px-4">{o.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setForm(null)} className="link mt-2 text-[15px]"><ChevronLeft size={18} aria-hidden="true" />All opportunities</button>
            <h1 className="mt-2 heading">{form.id ? 'Edit an opportunity' : 'Add an opportunity'}</h1>
            <p className="mt-1 text-base text-muted">Only add what you have checked yourself. Learners trust every listing.</p>

            <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
              <form onSubmit={save} className="card grid gap-4 rounded-3xl p-6 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="title" className={label}>Title</label>
                  <input id="title" name="title" value={form.title} onChange={change} required className="input" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="organisation" className={label}>Organisation</label>
                  <input id="organisation" name="organisation" value={form.organisation} onChange={change} required className="input" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="type" className={label}>Type</label>
                  <select id="type" name="type" value={form.type} onChange={change} className="input">
                    {(form.type === 'Scholarship' ? [...types, 'Scholarship'] : types).map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="location" className={label}>Location</label>
                  <input id="location" name="location" value={form.location} onChange={change} placeholder={form.type === 'Event' ? 'Lagos, or Online' : 'Remote, Nigeria'} required={form.type === 'Event'} aria-describedby={form.type === 'Event' ? 'location-hint' : undefined} className="input" />
                  {form.type === 'Event' && <p id="location-hint" className="text-sm text-muted">Where it happens. For a virtual event, write Online.</p>}
                </div>
                {form.type === 'Event' && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="event_date" className={label}>Event date</label>
                      <input id="event_date" name="event_date" type="date" value={form.event_date} onChange={change} required className="input" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="event_time" className={label}>Event time</label>
                      <input id="event_time" name="event_time" type="time" value={form.event_time} onChange={change} className="input" />
                    </div>
                  </>
                )}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="deadline" className={label}>Deadline</label>
                  <input id="deadline" name="deadline" type="date" value={form.deadline} onChange={change} className="input" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="official_link" className={label}>Official link</label>
                  <input id="official_link" name="official_link" type="url" pattern="https://.*" placeholder="https://" value={form.official_link} onChange={change} required aria-describedby="link-hint" className="input" />
                  <p id="link-hint" className="text-sm text-muted">The organiser&apos;s own page, not a repost. Must start with https://</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="track_id" className={label}>Fits track</label>
                  <select id="track_id" name="track_id" value={form.track_id} onChange={change} className="input">
                    <option value="">All tracks</option>
                    {tracks.map((t: Row) => <option key={t.id} value={t.id}>{t.title}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="description" className={label}>Short description</label>
                  <textarea id="description" name="description" rows={3} placeholder="What the role is and who should apply" value={form.description} onChange={change} className="input h-auto py-3" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="flyer" className={label}>Flyer (optional)</label>
                  <input id="flyer" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="input h-auto rounded-2xl border-dashed bg-pale py-6 text-sm" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="how_checked" className={label}>How you checked it <span className="text-danger-text">(required)</span></label>
                  <textarea id="how_checked" name="how_checked" rows={4} required placeholder="e.g. Found on the company's own LinkedIn page and opened the link" value={form.how_checked} onChange={change} className="input h-auto py-3" />
                </div>
                {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text sm:col-span-2">{problem}</p>}
                <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
                  <button type="submit" value="draft" className="btn-outline w-auto px-6">Save draft</button>
                  <button type="submit" value="published" className="btn-blue w-auto px-8">Publish</button>
                </div>
              </form>

              <aside className="flex flex-col gap-4">
                <p className="text-xs font-semibold tracking-widest text-muted uppercase">Preview: what learners see</p>
                <div className="flex gap-3.5 rounded-2xl border border-line bg-card p-3.5">
                  <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-pale text-[11px] text-link">Flyer</div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-widest text-link uppercase">{preview.type} · {preview.location || 'Location'}</p>
                    <p className="text-[15px] font-semibold">{preview.title || 'Title'}</p>
                    <p className="text-[13px] text-muted">{preview.organisation || 'Organisation'}</p>
                    <p className="text-[13px] font-semibold text-link">{preview.deadline ? `Closes ${preview.deadline}` : 'No deadline'}</p>
                  </div>
                </div>
                <div className="rounded-2xl bg-danger-tint p-4">
                  <p className="text-lg font-semibold text-danger-text">Before you publish</p>
                  <p className="mt-1 text-[15px] leading-normal text-danger-text">Open the official link. Check the deadline. Never post a job that asks learners to pay.</p>
                </div>
              </aside>
            </div>
          </>
        )}
        </div>
      </main>
    </div>
  )
}

// Track interest: how many learners tapped "Notify me when it's ready" on each track that is coming soon
function Interest() {
  const { data: rows, error } = useGet('/api/admin/interest')
  const total = (rows ?? []).reduce((sum: number, row: Row) => sum + row.count, 0)
  return (
    <>
      <h1 className="mt-2 heading">Track interest</h1>
      <p className="mt-1 text-base text-muted">How many learners asked to be told when a track is ready. Each learner is counted once for each track.</p>
      {error && <p role="alert" className="card mt-3 text-danger-text">{error}</p>}
      {!rows && !error && <div className="mt-4 flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-16 rounded-2xl skeleton" /><div className="h-16 rounded-2xl skeleton" /></div>}
      {rows?.length === 0 && <p className="card mt-6 text-muted">Every track is open, so nobody is waiting.</p>}
      {rows && rows.length > 0 && (
        <>
          <p className="mt-6 text-[15px] font-semibold">{total} {total === 1 ? 'request' : 'requests'} in all</p>
          <ul className="mt-3 flex flex-col gap-3">
            {rows.map((row: Row) => (
              <li key={row.track_id} className="card flex items-center justify-between gap-3">
                <p className="text-lg font-semibold">{row.title}</p>
                <p className="shrink-0 rounded-full bg-pale px-4 py-1.5 text-[15px] font-semibold text-link">{row.count} {row.count === 1 ? 'learner' : 'learners'}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

// Project reviews: read the learner's work and give a score
function Reviews() {
  const { data: reviews, error, reload } = useGet('/api/admin/reviews')
  const [problem, setProblem] = useState('')

  // Saves the score for one submitted project
  async function score(e: React.FormEvent<HTMLFormElement>, id: number) {
    e.preventDefault()
    setProblem('')
    try {
      await send('PUT', `/api/admin/reviews/${id}`, { score: Number(new FormData(e.currentTarget).get('score')) })
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  return (
    <>
      <h1 className="mt-2 heading">Project reviews</h1>
      <p className="mt-1 text-base text-muted">Read the work, then give a score from 0 to 100. The capstone needs its pass mark for the certificate.</p>
      {(error || problem) && <p role="alert" className="card mt-3 text-danger-text">{error || problem}</p>}
      {!reviews && !error && <div className="mt-4 flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-20 rounded-2xl skeleton" /><div className="h-20 rounded-2xl skeleton" /></div>}
      {reviews?.length === 0 && <p className="card mt-6 text-muted">No projects have been sent for review yet.</p>}
      <ul className="mt-6 flex flex-col gap-4">
        {reviews?.map((r: Row) => (
          <li key={r.id} className="card flex flex-col gap-3 p-5">
            <div>
              <p className="text-lg font-semibold">{r.project}</p>
              <p className="text-sm text-muted">{r.learner} · <b>{r.status === 'reviewed' ? `Reviewed: ${r.score}%` : 'Waiting for review'}</b></p>
            </div>
            <ol className="flex flex-col gap-1.5 text-[15px]">
              {r.work.map((w: Row) => <li key={w.milestone}><b>{w.milestone}:</b> <span className="break-words">{w.submission}</span></li>)}
            </ol>
            {r.marking && (
              <p className="text-sm text-muted">Marking: {Object.entries(r.marking).map(([part, points]) => `${part} (${points})`).join(', ')}. Pass mark {r.pass_percent}%.</p>
            )}
            <form onSubmit={(e) => score(e, r.id)} className="flex items-end gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`score-${r.id}`} className="text-sm font-semibold">Score (0 to 100)</label>
                <input id={`score-${r.id}`} name="score" type="number" min={0} max={100} defaultValue={r.score ?? ''} required className="input w-32" />
              </div>
              <button type="submit" className="btn-blue w-auto px-6">Save score</button>
            </form>
          </li>
        ))}
      </ul>
    </>
  )
}
