import { Link } from 'react-router-dom'
import { hot, useGet, type Row } from '../api'

// Build: the 3 portfolio projects, CV and public portfolio
export default function Build() {
  const { data: projects, error } = useGet('/api/projects')
  const { data: me } = useGet('/api/me')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!projects || !me) return <div className="flex animate-pulse flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /></div>
  const ready = projects.filter((p: Row) => p.status === 'reviewed').length

  return (
    <div className="mx-auto flex w-full max-w-270 flex-col gap-4 lg:gap-6">
      <div>
        <p className="text-[15px] text-muted">Your portfolio</p>
        <h1 className="heading">Build</h1>
      </div>

      <section className="rounded-[20px] bg-night px-4.5 py-5 text-white">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] text-onblue">Portfolio ready</span>
          <span className="font-heading text-[26px] font-bold">{ready} <span className="text-lg text-onblue">of {projects.length}</span></span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {projects.map((p: Row) => <div key={p.id} className={`fill h-1.5 rounded-full ${p.status === 'reviewed' ? 'bg-accent' : 'bg-white/20'}`} />)}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
      {projects.map((p: Row, n: number) => (
        <section key={p.id} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className={`rise flex flex-col rounded-[20px] p-4.5 ${p.unlocked && p.status !== 'reviewed' ? 'border-2 border-brand bg-card' : p.status === 'locked' ? 'border border-dashed border-line-dark bg-pale' : 'border border-line bg-card'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Project {p.position}{p.capstone && ' · Capstone'}</p>
            {p.status === 'reviewed' && <span className="rounded-full bg-sky px-3 py-1 text-sm font-semibold text-link">✓ Done</span>}
            {p.status === 'submitted' && <span className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">Waiting for review</span>}
            {(p.status === 'progress' || p.status === 'open') && <span className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">{p.status === 'open' ? 'Ready to start' : 'In progress'}</span>}
            {p.status === 'locked' && <span className="text-sm font-semibold text-muted">🔒 Locked</span>}
          </div>
          <h2 className="mt-1.5 font-heading text-[22px] font-bold">{p.title}</h2>
          <p className="mt-1 text-base text-muted">
            {p.status === 'locked' ? p.unlock_text : p.status === 'reviewed' ? `Reviewed${p.score !== null ? ` · Score ${p.score}%` : ''}` : `Milestone ${p.steps_done} of ${p.steps_total} done`}
          </p>
          {p.unlocked && (
            <div className="mt-auto flex flex-col gap-3.5 pt-3.5">
              {p.status !== 'reviewed' && (
                <div className="h-1.5 overflow-hidden rounded-full bg-soft">
                  <div className="fill h-full rounded-full bg-brand" style={{ width: `${(p.steps_done / p.steps_total) * 100}%` }} />
                </div>
              )}
              <Link to={`/project/${p.id}`} {...hot(`/project/${p.id}`)} className={`${p.status === 'reviewed' ? 'btn-outline' : 'btn-blue'} min-h-11 text-center`}>
                {p.status === 'reviewed' ? 'Open project' : p.status === 'open' ? 'Start with Project Coach' : 'Continue with Project Coach'}
              </Link>
            </div>
          )}
        </section>
      ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:gap-6">
        <Link to="/portfolio" className="card lift flex flex-col gap-2 rounded-[20px] p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent-tint text-accent-text" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" /></svg>
          </span>
          <span className="font-heading text-lg font-bold">Your CV</span>
          <span className="text-[15px] text-muted">Built from your work</span>
        </Link>
        <Link to="/portfolio" className="card lift flex flex-col gap-2 rounded-[20px] p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sky text-link" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
          </span>
          <span className="font-heading text-lg font-bold">Public portfolio</span>
          <span className="text-[15px] text-muted">{me.portfolio_public ? 'Public' : 'Private · Turn on'}</span>
        </Link>
      </div>
    </div>
  )
}
