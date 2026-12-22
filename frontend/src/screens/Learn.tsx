import { Link } from 'react-router-dom'
import { path, progress } from '../sampleData'

// How each step looks: icon, circle colours
const look: Record<string, { icon: string; circle: string }> = {
  done: { icon: 'M20 6 9 17l-5-5', circle: 'bg-brand text-white' },
  project: { icon: 'm12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5', circle: 'bg-accent-tint text-accent-text' },
  locked: { icon: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z', circle: 'bg-soft text-muted' },
  certificate: { icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 14 7 22l5-3 5 3-1.2-8', circle: 'bg-soft text-muted' },
}

// Learn: the learning path for the chosen track
export default function Learn() {
  const percent = Math.round((progress.done / progress.total) * 100)

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[15px] text-muted">Your track</p>
          <h1 className="heading">Data Analysis</h1>
        </div>
        <Link to="/track" className="link">Change track</Link>
      </div>

      <section className="card">
        <div className="mb-2.5 flex justify-between text-[15px]">
          <span className="font-semibold">{progress.done} of {progress.total} chapters</span>
          <span className="text-muted">{progress.needed} for certificate</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Chapters finished">
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
      </section>

      <ol className="relative flex flex-col gap-3.5">
        <div className="absolute top-5 bottom-5 left-5 w-0.5 bg-line-dark" aria-hidden="true" />
        {path.map((step) => (
          <li key={step.title} className="relative flex items-start gap-4">
            {step.status === 'current' ? (
              <>
                <span className="-mx-1.25 flex size-12.5 shrink-0 items-center justify-center self-center rounded-full bg-accent-tint">
                  <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-ink">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                  </span>
                </span>
                <div className="flex-1 rounded-2xl border-2 border-brand bg-white p-4">
                  <p className="text-xs font-semibold tracking-widest text-brand uppercase">In progress</p>
                  <h2 className="mt-1.5 font-heading text-xl font-bold">{step.title}</h2>
                  <p className="mt-1 text-[15px] text-muted">{step.note}</p>
                  <Link to="/lesson" className="mt-3.5 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Continue</Link>
                </div>
              </>
            ) : (
              <>
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${look[step.status].circle}`}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={look[step.status].icon} /></svg>
                </span>
                <div className="pt-0.5">
                  <h2 className="text-[17px] font-semibold">{step.title}</h2>
                  <p className="text-[15px] text-muted">{step.note}</p>
                </div>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
