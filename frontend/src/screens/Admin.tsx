import { useState } from 'react'
import { Link } from 'react-router-dom'
import { tracks } from '../sampleData'

const types = ['Job', 'Internship', 'Event', 'Scholarship', 'Training']
const empty = { title: '', org: '', type: 'Job', place: '', deadline: '', link: '', track: tracks[0].title, description: '', checked: '' }

// Admin: add an opportunity (saving to the database comes in Stage 6)
export default function Admin() {
  const [form, setForm] = useState(empty)
  const [message, setMessage] = useState('')

  // Update one field of the form
  function change(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  // Show a demo message when the form is sent
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage('Demo: nothing is saved yet.')
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className="flex flex-col gap-4 border-b border-line bg-white p-4 lg:w-64 lg:shrink-0 lg:gap-7 lg:border-r lg:border-b-0 lg:py-6">
        <div className="flex items-center gap-2.5 px-2">
          <svg viewBox="0 0 100 100" width="30" height="30" role="img" aria-label="Skillstair logo">
            <g fill="#1E3A8A">
              <rect x="16" y="64" width="20" height="20" rx="5" />
              <rect x="40" y="64" width="20" height="20" rx="5" />
              <rect x="64" y="64" width="20" height="20" rx="5" />
              <rect x="40" y="40" width="20" height="20" rx="5" />
              <rect x="64" y="40" width="20" height="20" rx="5" />
            </g>
            <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
          </svg>
          <span className="font-heading text-2xl font-bold tracking-tighter">skillstair</span>
          <span className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white">Admin</span>
        </div>
        <nav aria-label="Admin" className="flex flex-col gap-1">
          <span aria-current="page" className="flex min-h-12 items-center rounded-xl bg-pale px-3.5 font-semibold text-brand">Opportunities</span>
          <span className="flex min-h-12 items-center rounded-xl px-3.5 font-semibold text-muted">Project reviews</span>
        </nav>
      </aside>

      <main className="flex-1 px-5 py-6 lg:px-12 lg:py-10">
        <Link to="/home" className="link text-[15px]">← Back to the app</Link>
        <h1 className="mt-2 font-heading text-4xl font-bold tracking-tight">Add an opportunity</h1>
        <p className="mt-1 text-base text-muted">Only add what you have checked yourself. Learners trust every listing.</p>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
          <form onSubmit={submit} className="card grid gap-4 rounded-3xl p-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="title" className="text-[15px] font-semibold">Title</label>
              <input id="title" name="title" value={form.title} onChange={change} required className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="org" className="text-[15px] font-semibold">Organisation</label>
              <input id="org" name="org" value={form.org} onChange={change} required className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="type" className="text-[15px] font-semibold">Type</label>
              <select id="type" name="type" value={form.type} onChange={change} className="input">
                {types.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="place" className="text-[15px] font-semibold">Location</label>
              <input id="place" name="place" value={form.place} onChange={change} className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="deadline" className="text-[15px] font-semibold">Deadline</label>
              <input id="deadline" name="deadline" type="date" value={form.deadline} onChange={change} className="input" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="link" className="text-[15px] font-semibold">Official link</label>
              <input id="link" name="link" type="url" pattern="https://.*" placeholder="https://" value={form.link} onChange={change} required aria-describedby="link-hint" className="input" />
              <p id="link-hint" className="text-sm text-muted">The organiser&apos;s own page, not a repost. Must start with https://</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="track" className="text-[15px] font-semibold">Fits track</label>
              <select id="track" name="track" value={form.track} onChange={change} className="input">
                {tracks.map((t) => <option key={t.id}>{t.title}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="description" className="text-[15px] font-semibold">Short description</label>
              <textarea id="description" name="description" rows={3} placeholder="What the role is and who should apply" value={form.description} onChange={change} className="input h-auto py-3" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="flyer" className="text-[15px] font-semibold">Flyer (optional)</label>
              <input id="flyer" type="file" accept="image/*" className="input h-auto rounded-2xl border-dashed bg-pale py-6 text-sm" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="checked" className="text-[15px] font-semibold">How you checked it <span className="text-accent-text">(required)</span></label>
              <textarea id="checked" name="checked" rows={4} required placeholder="e.g. Found on the company's own LinkedIn page and opened the link" value={form.checked} onChange={change} className="input h-auto py-3" />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
              {message && <p role="status" className="mr-auto text-sm font-semibold text-brand">{message}</p>}
              <button type="submit" className="btn-outline w-auto px-6">Save draft</button>
              <button type="submit" className="btn-blue w-auto px-8">Publish</button>
            </div>
          </form>

          <aside className="flex flex-col gap-4">
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Preview: what learners see</p>
            <div className="flex gap-3.5 rounded-2xl border border-line bg-white p-3.5">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-[#F3DCE3] text-[11px] text-[#7A2942]">Flyer</div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-widest text-accent-text uppercase">{form.type} · {form.place || 'Location'}</p>
                <p className="text-[15px] font-semibold">{form.title || 'Title'}</p>
                <p className="text-[13px] text-muted">{form.org || 'Organisation'}</p>
                <p className="text-[13px] font-semibold text-accent-text">{form.deadline ? `Closes ${form.deadline}` : '[Deadline]'}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-accent-tint p-4 text-accent-text">
              <p className="text-lg font-semibold">Before you publish</p>
              <p className="mt-1 text-[15px] leading-normal text-accent-ink">Open the official link. Check the deadline. Never post a job that asks learners to pay.</p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
