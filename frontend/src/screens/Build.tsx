import { Link } from 'react-router-dom'
import { project, projects, user } from '../sampleData'

// Build: the 3 portfolio projects, CV and public portfolio
export default function Build() {
  const ready = projects.filter((p) => p.status === 'done').length
  const stepPercent = Math.round((project.current / project.milestones.length) * 100)
  const bars = ['bg-[#FB923C]', 'bg-accent', 'bg-[#26365E]']

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <p className="text-[15px] text-muted">Your portfolio for {user.role} roles</p>
        <h1 className="heading">Build</h1>
      </div>

      <section className="rounded-[20px] bg-ink px-4.5 py-5 text-white">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] text-sky">Portfolio ready</span>
          <span className="font-heading text-[26px] font-bold">{ready} <span className="text-lg text-sky">of 3</span></span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {bars.map((c) => <div key={c} className={`h-1.5 rounded-full ${c}`} />)}
        </div>
      </section>

      {projects.map((p) => (
        <section key={p.title} className={`rounded-[20px] p-4.5 ${p.status === 'progress' ? 'border-2 border-brand bg-white' : p.status === 'locked' ? 'border border-dashed border-line-dark bg-pale' : 'border border-line bg-white'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">{p.level}</p>
            {p.status === 'done' && <span className="rounded-full bg-sky px-3 py-1 text-sm font-semibold text-brand">✓ Done</span>}
            {p.status === 'progress' && <span className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">In progress</span>}
            {p.status === 'locked' && <span className="text-sm font-semibold text-muted">🔒 Locked</span>}
          </div>
          <h2 className="mt-1.5 font-heading text-[22px] font-bold">{p.title}</h2>
          <p className="mt-1 text-base text-muted">{p.status === 'progress' ? `Milestone ${project.current + 1} of ${project.milestones.length} · ${project.milestones[project.current - 1]}` : p.note}</p>
          {p.status === 'progress' && (
            <>
              <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-soft">
                <div className="h-full rounded-full bg-brand" style={{ width: `${stepPercent}%` }} />
              </div>
              <Link to="/project" className="btn-blue mt-3.5 min-h-11">Continue with Project Coach</Link>
            </>
          )}
        </section>
      ))}

      <div className="grid grid-cols-2 gap-3">
        <Link to="/portfolio" className="card flex flex-col gap-2 rounded-[20px] p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent-tint text-accent-text" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" /></svg>
          </span>
          <span className="font-heading text-lg font-bold">Your CV</span>
          <span className="text-[15px] text-muted">Built from your work</span>
        </Link>
        <Link to="/portfolio" className="card flex flex-col gap-2 rounded-[20px] p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sky text-brand" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
          </span>
          <span className="font-heading text-lg font-bold">Public portfolio</span>
          <span className="text-[15px] text-muted">Private · Turn on</span>
        </Link>
      </div>
      <Link to="/certificate" className="link self-start">See your certificate progress</Link>
    </div>
  )
}
