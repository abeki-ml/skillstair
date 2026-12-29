import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, BadgeCheck, Briefcase, CalendarDays, GraduationCap, Search, type LucideIcon } from 'lucide-react'
import { hot, useGet, type Row } from '../api'
import { Steppy } from '../components/Steppy'

const types = ['All', 'Job', 'Internship', 'Grant', 'Scholarship', 'Event', 'Training']

// A picture for each kind of opportunity (shown when there is no flyer)
const typeIcons: Record<string, LucideIcon> = { Job: Briefcase, Internship: GraduationCap, Training: GraduationCap, Grant: Award, Event: CalendarDays }

// Opportunities: search, filter, open one
export default function Opportunities() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [remote, setRemote] = useState(false)
  const [soon, setSoon] = useState(false)
  const query = new URLSearchParams({ search, type, remote: String(remote), closing_soon: String(soon) })
  const { data: list, error } = useGet(`/api/opportunities?${query}`)

  const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full border px-5 text-base font-semibold shadow-card ${on ? 'border-brand bg-brand text-white' : 'border-line-dark bg-card hover:bg-pale'}`

  return (
    <div className="page">
      <div>
        <p className="eyebrow">Checked by a person</p>
        <h1 className="h1">Opportunities</h1>
        <p className="mt-1 text-base text-muted">Real listings, each linked to its official page</p>
      </div>

      <div className="relative">
        <label htmlFor="search" className="sr-only">Search jobs, grants, events</label>
        <Search size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs, grants, events" className="input rounded-2xl pl-12 shadow-card" />
      </div>

      <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filters">
        {types.map((t) => (
          <button key={t} type="button" aria-pressed={type === (t === 'All' ? '' : t)} onClick={() => setType(t === 'All' ? '' : t)} className={chip(type === (t === 'All' ? '' : t))}>{t === 'All' ? t : `${t}s`}</button>
        ))}
        <button type="button" aria-pressed={remote} onClick={() => setRemote(!remote)} className={chip(remote)}>Remote</button>
        <button type="button" aria-pressed={soon} onClick={() => setSoon(!soon)} className={chip(soon)}>Closing soon</button>
      </div>

      {error && <p role="alert" className="card text-danger-text">{error}</p>}
      {!list && !error && <div className="grid gap-4 lg:grid-cols-2 lg:gap-6" role="status" aria-label="Getting things ready..."><div className="h-36 rounded-3xl skeleton" /><div className="h-36 rounded-3xl skeleton" /><div className="h-36 rounded-3xl skeleton" /><div className="h-36 rounded-3xl skeleton" /></div>}
      {list?.length === 0 && (
        <div className="card flex flex-col items-center gap-3 py-10 text-center">
          <Steppy mood="sleepy" size={144} />
          <p className="max-w-sm text-base text-muted">Nothing new here yet. Check back soon, or keep learning in the meantime.</p>
          <Link to="/learn" {...hot('/learn')} className="btn-main w-auto px-6">Continue</Link>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      {list?.map((o: Row, n: number) => (
        <Link key={o.id} to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className="card lift-card rise flex gap-4 p-4 lg:p-5">
          {o.flyer_url ? <img src={o.flyer_url} alt="" width="72" height="72" loading="lazy" decoding="async" className="size-18 shrink-0 rounded-2xl object-cover" /> : (() => { const Glyph = typeIcons[o.type] ?? Briefcase; return <div aria-hidden="true" className="flex size-18 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-sky to-pale text-link"><Glyph size={30} /></div> })()}
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{o.type}{o.location && ` · ${o.location}`}</p>
            <p className="h3 mt-0.5 leading-snug">{o.title}</p>
            <p className="text-[15px] text-muted">{o.organisation}</p>
            {o.event_text && <p className="text-base font-semibold">{o.event_text}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className={o.deadline_text ? 'font-bold text-link' : 'text-muted'}>{o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'}</span>
              <span className="flex items-center gap-1 font-semibold text-link"><BadgeCheck size={16} aria-hidden="true" />Checked</span>
            </p>
          </div>
        </Link>
      ))}
      </div>

      <Link to="/guide" className="lift-card flex min-h-16 items-center gap-3 rounded-3xl bg-sky px-5 text-base font-semibold text-accent-text shadow-card">
        <Steppy mood="avatar" size={36} decorative still />
        Not sure which fits you? Ask Steppy
      </Link>
    </div>
  )
}
