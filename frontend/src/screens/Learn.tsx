import { Link, Navigate } from 'react-router-dom'
import { useGet, type Row } from '../api'

// How each step looks: icon and circle colours
const look: Record<string, { icon: string; circle: string }> = {
  project: { icon: 'm12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5', circle: 'bg-accent-tint text-accent-text' },
  done: { icon: 'M20 6 9 17l-5-5', circle: 'bg-brand text-white' },
  locked: { icon: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z', circle: 'bg-soft text-muted' },
  certificate: { icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 14 7 22l5-3 5 3-1.2-8', circle: 'bg-soft text-muted' },
}

// Learn: the learning path, module by module
export default function Learn() {
  const { data, error } = useGet('/api/learn')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!data) return <p className="text-muted">Loading...</p>
  if (!data.track) return <Navigate to="/track" replace />

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[15px] text-muted">Your track</p>
          <h1 className="heading">{data.track.title}</h1>
        </div>
        <Link to="/track" className="link">Change track</Link>
      </div>

      <section className="card">
        <div className="mb-2.5 flex justify-between text-[15px]">
          <span className="font-semibold">{data.done} of {data.total} chapters</span>
          <span className="text-muted">{data.needed} for certificate</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Chapters finished">
          <div className="h-full rounded-full bg-brand" style={{ width: `${data.percent}%` }} />
        </div>
      </section>

      <ol className="relative flex flex-col gap-3.5">
        <div className="absolute top-5 bottom-5 left-5 w-0.5 bg-line-dark" aria-hidden="true" />
        {data.steps.map((step: Row) => step.kind === 'project' ? (
          <li key={`project-${step.id}`} className="relative flex items-start gap-4">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${look.project.circle}`}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={look.project.icon} /></svg>
            </span>
            <div className="pt-0.5">
              <h2 className="text-[17px] font-semibold">Project {step.position}: {step.title}</h2>
              <p className="text-[15px] text-muted">{step.unlocked ? (step.status === 'reviewed' ? 'Done' : 'Ready to build') : step.unlock_text}</p>
              {step.unlocked && <Link to={`/project/${step.id}`} className="link text-sm">Open project</Link>}
            </div>
          </li>
        ) : (
          <li key={step.title} className="relative flex items-start gap-4">
            {step.status === 'current' ? (
              <span className="-mx-1.25 flex size-12.5 shrink-0 items-center justify-center self-start rounded-full bg-accent-tint">
                <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-ink">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                </span>
              </span>
            ) : (
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${look[step.status].circle}`}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={look[step.status].icon} /></svg>
              </span>
            )}
            <div className={`min-w-0 flex-1 ${step.status === 'current' ? 'rounded-2xl border-2 border-brand bg-white p-4' : 'pt-0.5'}`}>
              {step.status === 'current' && <p className="text-xs font-semibold tracking-widest text-brand uppercase">In progress</p>}
              <h2 className={step.status === 'current' ? 'mt-1.5 font-heading text-xl font-bold' : 'text-[17px] font-semibold'}>{step.title}</h2>
              <p className="text-[15px] text-muted">
                {step.status === 'current' && data.next ? `Chapter ${data.next.position} · ${data.next.title}` : `${step.done} of ${step.total} chapters${step.status === 'done' ? ' · Completed' : ''}`}
              </p>
              {step.status === 'current' && data.next && (
                <Link to={`/lesson/${data.next.id}`} className="mt-3.5 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Continue</Link>
              )}
              <details className="mt-1">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand">See chapters</summary>
                <ul className="flex flex-col">
                  {step.chapters.map((c: Row) => (
                    <li key={c.id}>
                      {c.open ? (
                        <Link to={`/lesson/${c.id}`} className="flex min-h-11 items-center gap-2 text-[15px] hover:text-brand">
                          <span className="w-5 text-brand">{c.done ? '✓' : ''}</span>{c.position}. {c.title}
                        </Link>
                      ) : (
                        <span className="flex min-h-11 items-center gap-2 text-[15px] text-muted"><span className="w-5">🔒</span>{c.position}. {c.title}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </li>
        ))}
        <li className="relative flex items-start gap-4">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${look.certificate.circle}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={look.certificate.icon} /></svg>
          </span>
          <div className="pt-0.5">
            <h2 className="text-[17px] font-semibold">Certificate</h2>
            <p className="text-[15px] text-muted">80% of chapters, quiz and capstone</p>
            <Link to="/certificate" className="link text-sm">See your progress</Link>
          </div>
        </li>
      </ol>
    </div>
  )
}
