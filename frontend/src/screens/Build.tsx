import { Link } from 'react-router-dom'
import { LoadError } from './Welcome'
import { Check, ChevronRight, Lock } from 'lucide-react'
import { hot, useGet, type Row } from '../api'

// Build: the 3 portfolio projects, the public portfolio and the CV builder
export default function Build() {
  const { data: projects, error, reload } = useGet('/api/projects')
  const { data: me } = useGet('/api/me')

  if (error) return <LoadError text={error} retry={reload} />
  if (!projects || !me) return <div className="flex flex-col gap-6" role="status" aria-label="Getting things ready..."><div className="h-10 w-1/3 rounded-xl skeleton" /><div className="h-28 rounded-3xl skeleton" /><div className="grid gap-4 lg:grid-cols-3"><div className="h-48 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /><div className="h-48 rounded-3xl skeleton" /></div></div>
  const ready = projects.filter((p: Row) => p.status === 'reviewed').length
  // Only one project gets the main button: the first open one that is not finished
  const focus = projects.find((p: Row) => p.unlocked && p.status !== 'reviewed' && p.status !== 'submitted')?.id

  return (
    <div className="page">
      <div>
        <h1 className="h1">Build</h1>
        <p className="mt-1 text-muted">{ready} of {projects.length} projects finished. Approved projects go into your portfolio and CV.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
      {projects.map((p: Row) => (
        <section key={p.id} className={`reveal flex flex-col rounded-3xl border p-4 lg:p-6 ${p.id === focus ? 'border-brand bg-card' : p.status === 'locked' ? 'border-line bg-pale' : 'border-line bg-card'}`}>
          <p className="eyebrow">Project {p.position}{p.capstone && ' · Capstone'}</p>
          <h2 className="h3 mt-1 text-pretty">{p.title}</h2>
          <p className="mt-2 flex items-start gap-1.5 text-muted">
            {p.status === 'locked' && <Lock size={16} aria-hidden="true" className="mt-1 shrink-0" />}
            {p.status === 'reviewed' && <Check size={16} aria-hidden="true" className="mt-1 shrink-0" />}
            {p.status === 'locked' ? p.unlock_text : p.status === 'reviewed' ? `Completed${p.score !== null ? ` · Score ${p.score}%` : ''}` : p.status === 'submitted' ? 'Pending' : p.status === 'rejected' ? 'Changes needed' : `${p.steps_done} of ${p.steps_total} milestones done`}
          </p>
          {p.unlocked && (
            <div className="mt-auto flex flex-col gap-4 pt-4">
              {p.status !== 'reviewed' && (
                <div className="meter" aria-hidden="true">
                  <div className="fill" style={{ width: `${(p.steps_done / p.steps_total) * 100}%` }} />
                </div>
              )}
              <Link to={`/project/${p.id}`} {...hot(`/project/${p.id}`)} className={p.id === focus ? 'btn-main' : 'btn-outline'}>
                {p.status === 'open' ? 'Start project' : p.status === 'progress' ? 'Continue project' : p.status === 'rejected' ? 'See what to fix' : 'Open project'}
              </Link>
            </div>
          )}
        </section>
      ))}
      </div>

      <h2 className="h2 mt-2">Show your work</h2>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      <Link to="/portfolio" {...hot('/portfolio')} className="card lift-card flex items-center justify-between gap-4">
        <span>
          <span className="h3 block">Portfolio</span>
          <span className="text-muted">{me.portfolio_public ? 'Your public link is on' : 'Private. Turn on your public link when you are ready.'}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
      <Link to="/cv" {...hot('/cv')} className="card lift-card flex items-center justify-between gap-4">
        <span>
          <span className="h3 block">CV builder</span>
          <span className="text-muted">Write your CV and save it as a PDF. Only you can see it.</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
      </div>
    </div>
  )
}
