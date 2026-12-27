import { Link } from 'react-router-dom'
import { Check, FileText, Globe, Lock } from 'lucide-react'
import { hot, useGet, type Row } from '../api'

// Build: the 3 portfolio projects, CV and public portfolio
export default function Build() {
  const { data: projects, error } = useGet('/api/projects')
  const { data: me } = useGet('/api/me')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!projects || !me) return <div className="flex flex-col gap-6" role="status" aria-label="Loading"><div className="h-10 w-1/3 rounded-xl skeleton" /><div className="h-28 rounded-3xl skeleton" /><div className="grid gap-4 lg:grid-cols-3"><div className="h-48 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /></div></div>
  const ready = projects.filter((p: Row) => p.status === 'reviewed').length

  return (
    <div className="mx-auto flex w-full max-w-270 flex-col gap-4 lg:gap-6">
      <div>
        <p className="eyebrow">Your portfolio</p>
        <h1 className="h1">Build</h1>
      </div>

      <section className="hero p-5 lg:p-6"><span aria-hidden="true" className="stair-pattern pointer-events-none absolute inset-0" />
        <div className="relative flex items-baseline justify-between">
          <span className="text-base font-semibold text-onblue">Portfolio ready</span>
          <span className="font-heading text-[26px] font-bold">{ready} <span className="text-lg text-onblue">of {projects.length}</span></span>
        </div>
        <div className="relative mt-4 grid grid-cols-3 gap-2">
          {projects.map((p: Row) => <div key={p.id} className={`fill h-2 rounded-full ${p.status === 'reviewed' ? 'bg-accent' : 'bg-white/20'}`} />)}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
      {projects.map((p: Row, n: number) => (
        <section key={p.id} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className={`rise flex flex-col rounded-3xl p-5 lg:p-6 ${p.unlocked && p.status !== 'reviewed' ? 'lift-card border border-brand bg-card shadow-card ring-1 ring-brand' : p.status === 'locked' ? 'border border-dashed border-line-dark bg-pale' : 'border border-line bg-card shadow-card'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Project {p.position}{p.capstone && ' · Capstone'}</p>
            {p.status === 'reviewed' && <span className="inline-flex items-center gap-1 rounded-full bg-sky px-3 py-1 text-sm font-semibold text-link"><Check size={16} aria-hidden="true" />Done</span>}
            {p.status === 'submitted' && <span className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">Waiting for review</span>}
            {(p.status === 'progress' || p.status === 'open') && <span className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">{p.status === 'open' ? 'Ready to start' : 'In progress'}</span>}
            {p.status === 'locked' && <span className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Lock size={16} aria-hidden="true" />Locked</span>}
          </div>
          <h2 className="h2 mt-2">{p.title}</h2>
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
        <Link to="/portfolio" className="card lift-card flex flex-col gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent-tint text-accent-text" aria-hidden="true">
            <FileText size={18} aria-hidden="true" />
          </span>
          <span className="h3">Your CV</span>
          <span className="text-[15px] text-muted">Built from your work</span>
        </Link>
        <Link to="/portfolio" className="card lift-card flex flex-col gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sky text-link" aria-hidden="true">
            <Globe size={18} aria-hidden="true" />
          </span>
          <span className="h3">Public portfolio</span>
          <span className="text-[15px] text-muted">{me.portfolio_public ? 'Public' : 'Private · Turn on'}</span>
        </Link>
      </div>
    </div>
  )
}
