import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Briefcase, CalendarDays, GraduationCap, Search, type LucideIcon } from 'lucide-react'
import { hot, useGet, type Row } from '../api'
import { Steppy } from '../components/Steppy'
import { LoadError } from './Welcome'

const types = ['Job', 'Internship', 'Grant', 'Scholarship', 'Event', 'Training']

// A picture for each kind of opportunity (shown when there is no flyer)
const typeIcons: Record<string, LucideIcon> = { Job: Briefcase, Internship: GraduationCap, Training: GraduationCap, Grant: Award, Event: CalendarDays }

// Opportunities: search, filter, open one
export default function Opportunities() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [remote, setRemote] = useState(false)
  const [soon, setSoon] = useState(false)
  const query = new URLSearchParams({ search, type, remote: String(remote), closing_soon: String(soon) })
  const { data: list, error, reload } = useGet(`/api/opportunities?${query}`)

  const chip = (on: boolean) => `min-h-11 rounded-full border px-4 text-[15px] font-semibold ${on ? 'border-brand bg-brand text-white' : 'border-line-dark bg-card hover:bg-pale'}`
  const filtering = Boolean(search || type || remote || soon)

  // Back to the full list
  function clear() {
    setSearch('')
    setType('')
    setRemote(false)
    setSoon(false)
  }

  return (
    <div className="page">
      <div>
        <h1 className="h1">Opportunities</h1>
        <p className="mt-1 text-muted">Each one was checked by a person and links to its official page.</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <label htmlFor="search" className="sr-only">Search jobs, grants, events</label>
          <Search size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs, grants, events" className="input pl-12" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filters">
          <label htmlFor="type" className="sr-only">Type</label>
          <select id="type" value={type} onChange={(e) => setType(e.target.value)} className="input h-11 w-auto">
            <option value="">All types</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button type="button" aria-pressed={remote} onClick={() => setRemote(!remote)} className={chip(remote)}>Remote</button>
          <button type="button" aria-pressed={soon} onClick={() => setSoon(!soon)} className={chip(soon)}>Closing soon</button>
        </div>
      </div>

      {error && <LoadError text={error} retry={reload} />}
      {!list && !error && <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Getting things ready..."><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /></div>}
      {list?.length === 0 && (
        <div className="card flex flex-col items-center gap-3 py-10 text-center">
          <Steppy mood="sleepy" size={112} />
          <p className="max-w-sm text-muted">{filtering ? 'Nothing matches your search and filters.' : 'No listings are open right now. Check back soon.'}</p>
          {filtering ? <button type="button" onClick={clear} className="btn-outline w-auto px-6">Clear filters</button> : <Link to="/learn" {...hot('/learn')} className="btn-outline w-auto px-6">Back to learning</Link>}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {list?.map((o: Row) => {
          const Glyph = typeIcons[o.type] ?? Briefcase
          return (
            <Link key={o.id} to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} className="card lift-card flex gap-4">
              {o.flyer_url ? <img src={o.flyer_url} alt="" width="56" height="56" loading="lazy" decoding="async" className="size-14 shrink-0 rounded-2xl object-cover" /> : <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-wash text-muted"><Glyph size={24} /></span>}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="eyebrow">{o.type}{o.location && ` · ${o.location}`}</span>
                <span className="h3">{o.title}</span>
                <span className="text-muted">{o.organisation}</span>
                {o.event_text && <span className="font-semibold">{o.event_text}</span>}
                <span className={`mt-2 text-sm ${o.deadline_text ? 'font-semibold text-link' : 'text-muted'}`}>{o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'}</span>
              </span>
            </Link>
          )
        })}
      </div>

      <Link to="/guide" className="link self-start">Not sure which fits you? Ask Steppy</Link>
    </div>
  )
}
