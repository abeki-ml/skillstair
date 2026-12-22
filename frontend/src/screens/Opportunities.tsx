import { useState } from 'react'
import { Link } from 'react-router-dom'
import { opportunities } from '../sampleData'

const filters = [
  { label: 'All', match: '' },
  { label: 'Jobs', match: 'job' },
  { label: 'Internships', match: 'internship' },
  { label: 'Events', match: 'event' },
  { label: 'Scholarships', match: 'scholarship' },
]

// Opportunities: search, filter by type, open one
export default function Opportunities() {
  const [search, setSearch] = useState('')
  const [match, setMatch] = useState('')
  const shown = opportunities.filter((o) => o.type.toLowerCase().includes(match) && `${o.title} ${o.org}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="heading text-4xl">Opportunities</h1>
        <p className="mt-1 text-base text-muted">Real listings, each linked to its official page</p>
      </div>

      <div>
        <label htmlFor="search" className="sr-only">Search jobs, internships, events</label>
        <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs, internships, events" className="input rounded-2xl" />
      </div>

      <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Filter by type">
        {filters.map((f) => (
          <button key={f.label} type="button" aria-pressed={match === f.match} onClick={() => setMatch(f.match)} className={`min-h-11 shrink-0 rounded-full border px-5 text-base font-semibold ${match === f.match ? 'border-ink bg-ink text-white' : 'border-line-dark bg-white'}`}>{f.label}</button>
        ))}
      </div>

      {shown.length === 0 && <p className="card text-muted">No opportunities match your search.</p>}
      {shown.map((o) => (
        <Link key={o.id} to={`/opportunities/${o.id}`} className="flex gap-3.5 rounded-[20px] border border-line bg-white p-3.5">
          <div className={`flex size-16 shrink-0 items-center justify-center rounded-2xl text-[13px] ${o.color}`}>Flyer</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">{o.type} · {o.place}</p>
            <p className="text-lg leading-snug font-semibold">{o.title}</p>
            <p className="text-[15px] text-muted">{o.org}</p>
            <p className={`text-base font-semibold ${o.deadline ? 'text-[#C2410C]' : 'font-normal text-muted'}`}>{o.deadline ? `Closes ${o.deadline}` : '[Deadline]'}</p>
          </div>
        </Link>
      ))}

      <Link to="/guide" className="flex min-h-14 items-center gap-3 rounded-2xl bg-sky px-4 text-base font-semibold text-brand">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" /></svg>
        Not sure which fits you? Ask the Guide
      </Link>
    </div>
  )
}
