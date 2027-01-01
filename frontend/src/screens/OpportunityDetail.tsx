import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, Bookmark, Briefcase, CalendarDays, ChevronLeft, ExternalLink, GraduationCap, Share2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { send, useGet, useTitle } from '../api'
import { LoadError } from './Welcome'

// A picture for each kind of opportunity, used when there is no flyer
const typeIcons: Record<string, LucideIcon> = { Job: Briefcase, Internship: GraduationCap, Training: GraduationCap, Grant: Award, Event: CalendarDays }

// Opportunity details: facts, how it was checked, apply link
export default function OpportunityDetail() {
  const { id } = useParams()
  const { data: o, error, reload } = useGet(`/api/opportunities/${id}`)
  useTitle(o?.title ?? 'Opportunity')
  const { data: tracks } = useGet('/api/tracks')
  const [saved, setSaved] = useState<boolean | null>(null)
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState(false)
  const Glyph = typeIcons[o?.type ?? ''] ?? Briefcase

  if (error) return <div className="page-narrow"><LoadError text={error} retry={reload} /><Link to="/opportunities" className="link">Back to opportunities</Link></div>
  if (!o || !tracks) return <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>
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
    else {
      try {
        await navigator.clipboard.writeText(window.location.href)
        setCopied(true)
      } catch {
        setProblem("We couldn't copy the link. Copy it from the address bar.")
      }
    }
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
        <Link to="/opportunities" className="-ml-2.5 flex min-h-11 items-center gap-1 px-2.5 text-base font-semibold text-muted hover:text-link">
          <ChevronLeft size={20} aria-hidden="true" />
          All opportunities
        </Link>
        <button type="button" onClick={share} className="flex min-h-11 items-center gap-2 px-2.5 text-base font-semibold text-muted hover:text-link">
          <Share2 size={18} aria-hidden="true" />
          <span role="status">{copied ? 'Link copied' : 'Share'}</span>
        </button>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-8">
        {o.flyer_url ? <img src={o.flyer_url} alt={`Flyer for ${o.title}`} width="800" height="600" fetchPriority="high" decoding="async" className="max-h-110 w-full rounded-3xl object-contain" /> : <div aria-hidden="true" className="hero flex h-40 items-center justify-center lg:h-80"><Glyph size={56} /></div>}

        <div className="flex flex-col gap-4 lg:gap-6">
          <div>
            <p className="eyebrow">{o.type}{o.location && ` · ${o.location}`}</p>
            <h1 className="h1 mt-1">{o.title}</h1>
            <p className="mt-1.5 text-base text-muted">{o.organisation}</p>
            {o.description && <p className="mt-3 text-base leading-normal">{o.description}</p>}
          </div>

          <dl className="divide-y divide-line border-y border-line">
            {facts.map((f) => (
              <div key={f.label} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{f.label}</dt>
                <dd className={`text-right font-semibold ${f.hot ? 'text-link' : ''}`}>{f.value}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h2 className="h3">How we checked it</h2>
            <p className="text-muted">{o.how_checked || 'Checked by the Skillstair team.'}</p>
            <p className="mt-2 text-sm font-semibold">Apply only on the official page. Never pay to apply.</p>
          </section>
          {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}

          <div className="fixed inset-x-0 bottom-0 flex gap-3 border-t border-line bg-card px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <button type="button" aria-pressed={isSaved} onClick={toggleSave} className={`flex h-13 shrink-0 items-center justify-center gap-2 rounded-2xl border border-line-dark px-4 font-semibold hover:border-muted ${isSaved ? 'bg-pale text-link' : 'bg-card'}`}>
              <Bookmark size={20} aria-hidden="true" fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? 'Saved' : 'Save'}
            </button>
            {o.official_link ? (
              <a href={o.official_link} target="_blank" rel="noopener noreferrer" className="btn-main h-13 flex-1 lg:w-auto lg:flex-none lg:px-8">Apply on official page<ExternalLink size={18} aria-hidden="true" /></a>
            ) : (
              <button type="button" disabled className="btn-main h-13 flex-1 lg:w-auto lg:flex-none lg:px-8">Link not added yet</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
