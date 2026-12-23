import { Link, Navigate, useNavigate } from 'react-router-dom'
import { signOut, useGet, type Row } from '../api'

const days = ['M', 'T', 'W', 'T', 'F']
const flame = 'M12 2c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z'

// Says "Good morning", "Good afternoon" or "Good evening"
function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  return hour < 18 ? 'Good afternoon' : 'Good evening'
}

// Home: next lesson, week, portfolio and matched opportunities
export default function Home() {
  const navigate = useNavigate()
  const { data: learn, error } = useGet('/api/learn')
  const { data: me } = useGet('/api/me')
  const { data: projects } = useGet('/api/projects')
  const { data: matched } = useGet('/api/opportunities?limit=3')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!learn || !me || !projects || !matched) return <p className="text-muted">Loading...</p>
  if (!learn.track) return <Navigate to="/track" replace />
  const nextProject = projects.find((p: Row) => p.status !== 'reviewed')

  // Signs out and goes to the first screen
  async function leave() {
    await signOut()
    navigate('/')
  }
  const firstName = me.full_name.split(' ')[0] || 'there'

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 100 100" width="40" height="40" role="img" aria-label="Skillstair logo" className="rounded-[11px] bg-brand p-1.25 lg:hidden">
            <g fill="#fff">
              <rect x="16" y="64" width="20" height="20" rx="5" />
              <rect x="40" y="64" width="20" height="20" rx="5" />
              <rect x="64" y="64" width="20" height="20" rx="5" />
              <rect x="40" y="40" width="20" height="20" rx="5" />
              <rect x="64" y="40" width="20" height="20" rx="5" />
            </g>
            <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
          </svg>
          <div>
            <p className="text-[13px] text-muted lg:text-[15px]">{greeting()}</p>
            <h1 className="font-heading text-[26px] font-bold tracking-tight lg:text-4xl">{firstName}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 items-center gap-1.5 rounded-full bg-accent-tint px-3 text-[13px] font-semibold text-accent-text lg:h-9 lg:px-3.5 lg:text-sm">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={flame} /></svg>
            {learn.streak}-day streak
          </div>
          <div className="flex size-10 items-center justify-center rounded-full bg-sky text-sm font-semibold text-brand lg:hidden" aria-label="Profile">{firstName.slice(0, 2).toUpperCase()}</div>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.5fr_1fr] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-3.5 rounded-[20px] bg-brand p-5 text-page lg:gap-4.5 lg:rounded-3xl lg:p-7">
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#BFD0FF] uppercase">Your next step</p>
              <h2 className="mt-2 mb-1 font-heading text-2xl leading-tight font-bold lg:text-3xl">{learn.next ? learn.next.title : 'All chapters done'}</h2>
              <p className="text-sm text-sky lg:text-[15px]">{learn.track.title}{learn.next && ` · Chapter ${learn.next.position} of ${learn.total}`}</p>
            </div>
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-[#3B5BB5] lg:h-2.5">
                <div className="h-full rounded-full bg-accent" style={{ width: `${learn.percent}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[13px] text-sky lg:text-sm">
                <span>{learn.done} of {learn.total} chapters</span>
                <span>{learn.percent}%</span>
              </div>
            </div>
            <Link to={learn.next ? `/lesson/${learn.next.id}` : '/certificate'} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-page px-5 text-[15px] font-semibold text-brand lg:self-start">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
              {learn.next ? 'Continue lesson' : 'See your certificate'}
            </Link>
          </section>

          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2">
            <section className="card flex items-center justify-between gap-3 py-3.5 lg:flex-col lg:items-start lg:justify-start">
              <div>
                <p className="text-[15px] font-semibold">This week</p>
                <p className="text-[13px] text-muted">{learn.week.filter(Boolean).length} of 5 study days</p>
              </div>
              <div className="flex gap-1.5" aria-label="Days studied this week">
                {days.map((d, i) => (
                  <span key={i} className={`flex size-6.5 items-center justify-center rounded-full text-[11px] font-semibold lg:size-7 ${learn.week[i] ? 'bg-brand text-page' : 'bg-soft text-muted'}`}>{d}</span>
                ))}
              </div>
            </section>
            <section className="card flex flex-col gap-2.5">
              <p className="eyebrow text-muted">Portfolio</p>
              <p className="font-heading text-[19px] font-bold">{projects.filter((p: Row) => p.status === 'reviewed').length} of {projects.length} projects ready</p>
              <div className="grid grid-cols-3 gap-1.5">
                {projects.map((p: Row) => <div key={p.id} className={`h-1.5 rounded-full ${p.status === 'reviewed' ? 'bg-brand' : p.status === 'locked' ? 'bg-soft' : 'bg-accent'}`} />)}
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted">{nextProject ? `Next: ${nextProject.title}` : 'All projects done'}</p>
                <Link to="/build" className="link">Open</Link>
              </div>
            </section>
          </div>
        </div>

        <section className="flex flex-col gap-2.5 lg:gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-[19px] font-bold lg:text-[22px]">Matched for you</h2>
            <Link to="/opportunities" className="link">See all</Link>
          </div>
          {matched.length === 0 && <p className="card text-muted">New opportunities will show here soon.</p>}
          {matched.map((o: Row, i: number) => (
            <Link key={o.id} to={`/opportunities/${o.id}`} className={`items-center gap-3 rounded-[14px] border border-line bg-white p-3 lg:items-start lg:gap-3.5 lg:rounded-2xl lg:p-3.5 ${i === 2 ? 'hidden lg:flex' : 'flex'}`}>
              {o.flyer_url ? <img src={o.flyer_url} alt="" className="size-11 shrink-0 rounded-xl object-cover lg:size-16" /> : <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-[11px] text-accent-text lg:size-16">Flyer</div>}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-widest text-accent-text uppercase">{o.type}{o.location && ` · ${o.location}`}</p>
                <p className="text-[15px] font-semibold">{o.title}</p>
                <p className="text-[13px] text-muted">{o.deadline_text ? `Closes ${o.deadline_text}` : o.organisation}</p>
              </div>
            </Link>
          ))}
          <Link to="/guide" className="flex min-h-12 items-center gap-3 rounded-2xl bg-sky px-4 text-sm font-semibold text-brand">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" /></svg>
            Not sure which fits you? Ask the Guide
          </Link>
        </section>
      </div>
      <div className="flex justify-center gap-6 lg:hidden">
        {me.is_admin && <Link to="/admin" className="link">Admin</Link>}
        <button type="button" onClick={leave} className="link">Sign out</button>
      </div>
    </div>
  )
}
