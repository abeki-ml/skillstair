import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet } from '../api'

// Opportunity details: facts, how it was checked, apply link
export default function OpportunityDetail() {
  const { id } = useParams()
  const { data: o, error } = useGet(`/api/opportunities/${id}`)
  const { data: tracks } = useGet('/api/tracks')
  const [saved, setSaved] = useState<boolean | null>(null)
  const [problem, setProblem] = useState('')

  if (error) return <div className="page-narrow"><p role="alert" className="card text-accent-text">{error}</p><Link to="/opportunities" className="link">Back to opportunities</Link></div>
  if (!o || !tracks) return <div className="flex animate-pulse flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /></div>
  const isSaved = saved ?? o.saved
  const facts = [
    ...(o.event_text ? [{ label: 'When', value: o.event_text, hot: true }] : []),
    { label: 'Deadline', value: o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline', hot: Boolean(o.deadline_text) },
    { label: 'Location', value: o.location || 'Not stated' },
    { label: 'Type', value: o.type },
    { label: 'Fits track', value: tracks.find((t: { id: string }) => t.id === o.track_id)?.title ?? 'All tracks' },
  ]

  // Opens the phone share menu, or copies the link on a laptop
  async function share() {
    if (navigator.share) await navigator.share({ title: o?.title, url: window.location.href }).catch(() => undefined)
    else await navigator.clipboard?.writeText(window.location.href)
  }

  // Saves or un-saves this opportunity
  async function toggleSave() {
    try {
      setProblem('')
      setSaved((await send(isSaved ? 'DELETE' : 'POST', `/api/opportunities/${id}/save`)).saved)
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  return (
    <div className="page pb-24 lg:pb-0">
      <div className="flex items-center justify-between">
        <Link to="/opportunities" className="-ml-2.5 flex min-h-11 items-center gap-1 px-2.5 text-[15px] font-semibold text-muted hover:text-brand">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          All opportunities
        </Link>
        <button type="button" aria-label="Share" onClick={share} className="-mr-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
        </button>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-8">
        {o.flyer_url ? <img src={o.flyer_url} alt={`Flyer for ${o.title}`} className="max-h-110 w-full rounded-3xl object-contain" /> : <div className="flex h-55 items-center justify-center rounded-3xl bg-accent-tint text-base text-accent-text lg:h-80">Flyer</div>}

        <div className="flex flex-col gap-4 lg:gap-6">
          <div>
            <p className="eyebrow">{o.type}{o.location && ` · ${o.location}`}</p>
            <h1 className="mt-1 font-heading text-[32px] leading-tight font-extrabold tracking-tight lg:text-4xl">{o.title}</h1>
            <p className="mt-1.5 text-lg text-muted">{o.organisation}</p>
            {o.description && <p className="mt-3 text-base leading-normal">{o.description}</p>}
          </div>

          <dl className="grid grid-cols-2 gap-3">
            {facts.map((f) => (
              <div key={f.label} className="card px-4 py-3 lg:p-4">
                <dt className="text-[15px] text-muted">{f.label}</dt>
                <dd className={`mt-0.5 text-lg font-semibold ${f.hot ? 'text-accent-text' : ''}`}>{f.value}</dd>
              </div>
            ))}
          </dl>

          <section className="card flex gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky text-brand" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold">How we checked it</h2>
              <p className="text-base text-muted">{o.how_checked || 'Checked by the Skillstair team.'}</p>
              <p className="mt-2 text-sm font-semibold">Apply only on the official page. Never pay to apply.</p>
            </div>
          </section>
          {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}

          <div className="fixed inset-x-0 bottom-0 flex gap-3 border-t border-line bg-white px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <button type="button" aria-pressed={isSaved} aria-label={isSaved ? 'Remove from saved' : 'Save'} onClick={toggleSave} className={`flex size-13 shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 border-line-dark ${isSaved ? 'bg-pale text-brand' : 'bg-white'}`}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
            </button>
            {o.official_link ? (
              <a href={o.official_link} target="_blank" rel="noopener noreferrer" className="btn-orange h-13 flex-1 lg:w-auto lg:flex-none lg:px-8">Apply on official page ↗</a>
            ) : (
              <button type="button" disabled className="btn-orange h-13 flex-1 lg:w-auto lg:flex-none lg:px-8">Official link: not available in the demo</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
