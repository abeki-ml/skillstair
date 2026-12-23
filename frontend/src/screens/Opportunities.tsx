import { useState } from 'react'
import { Link } from 'react-router-dom'
import { hot, useGet, type Row } from '../api'

const types = ['All', 'Job', 'Internship', 'Grant', 'Event', 'Training']

// Opportunities: search, filter, open one
export default function Opportunities() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [remote, setRemote] = useState(false)
  const [soon, setSoon] = useState(false)
  const query = new URLSearchParams({ search, type, remote: String(remote), closing_soon: String(soon) })
  const { data: list, error } = useGet(`/api/opportunities?${query}`)

  const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full border-2 px-5 text-base font-semibold ${on ? 'border-brand bg-brand text-white' : 'border-line-dark bg-card'}`

  return (
    <div className="page">
      <div>
        <p className="eyebrow">Checked by a person</p>
        <h1 className="heading">Opportunities</h1>
        <p className="mt-1 text-base text-muted">Real listings, each linked to its official page</p>
      </div>

      <div>
        <label htmlFor="search" className="sr-only">Search jobs, grants, events</label>
        <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs, grants, events" className="input rounded-2xl" />
      </div>

      <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filters">
        {types.map((t) => (
          <button key={t} type="button" aria-pressed={type === (t === 'All' ? '' : t)} onClick={() => setType(t === 'All' ? '' : t)} className={chip(type === (t === 'All' ? '' : t))}>{t === 'All' ? t : `${t}s`}</button>
        ))}
        <button type="button" aria-pressed={remote} onClick={() => setRemote(!remote)} className={chip(remote)}>Remote</button>
        <button type="button" aria-pressed={soon} onClick={() => setSoon(!soon)} className={chip(soon)}>Closing soon</button>
      </div>

      {error && <p role="alert" className="card text-accent-text">{error}</p>}
      {!list && !error && <div className="flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>}
      {list?.length === 0 && (
        <div className="card flex flex-col items-center gap-3 py-10 text-center">
          <img src="/illustrations/empty-opportunities.svg" alt="" width="240" height="160" loading="lazy" className="h-36 w-auto" />
          <p className="max-w-sm text-base text-muted">Nothing new yet. Check back soon, or keep learning!</p>
          <Link to="/learn" {...hot('/learn')} className="btn-orange w-auto px-6">Continue learning</Link>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      {list?.map((o: Row, n: number) => (
        <Link key={o.id} to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className="card lift rise flex gap-3.5 p-3.5 hover:border-line-dark">
          {o.flyer_url ? <img src={o.flyer_url} alt="" className="size-16 shrink-0 rounded-2xl object-cover" /> : <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-accent-tint text-[13px] text-accent-text">Flyer</div>}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">{o.type}{o.location && ` · ${o.location}`}</p>
            <p className="text-lg leading-snug font-semibold">{o.title}</p>
            <p className="text-[15px] text-muted">{o.organisation}</p>
            {o.event_text && <p className="text-base font-semibold">{o.event_text}</p>}
            <p className={`text-base ${o.deadline_text ? 'font-semibold text-accent-text' : 'text-muted'}`}>{o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'}</p>
          </div>
        </Link>
      ))}
      </div>

      <Link to="/guide" className="lift flex min-h-14 items-center gap-3 rounded-2xl bg-sky px-4 text-base font-semibold text-link hover:bg-pale">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" /></svg>
        Not sure which fits you? Ask the Guide
      </Link>
    </div>
  )
}
