import { Link, useNavigate } from 'react-router-dom'
import { startDemo } from '../api'

// First screen: what Skillstair is, and where to start
export default function Welcome() {
  const navigate = useNavigate()

  // Opens the app with sample data
  function tryDemo() {
    startDemo()
    navigate('/home')
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-7 px-5 py-6">
      <div className="flex items-center gap-2.5">
        <svg viewBox="0 0 100 100" width="32" height="32" role="img" aria-label="Skillstair logo">
          <g fill="#1E3A8A">
            <rect x="16" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="64" width="20" height="20" rx="5" />
            <rect x="64" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="40" width="20" height="20" rx="5" />
            <rect x="64" y="40" width="20" height="20" rx="5" />
          </g>
          <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
        </svg>
        <span className="font-heading text-2xl font-bold tracking-tighter">skillstair</span>
      </div>

      <div className="flex flex-col gap-3">
        <p className="eyebrow">Free to start · Works on your phone</p>
        <h1 className="font-heading text-[34px] leading-[1.1] font-bold tracking-tight">Learn one skill. Build real projects. Get hired.</h1>
        <p className="text-[15px] leading-normal text-muted">Pick a track, learn step by step, build 3 portfolio projects with an AI coach, and find real opportunities.</p>
      </div>

      <div className="flex h-50 items-end gap-2" role="img" aria-label="Three steps: learn, build, get hired">
        <div className="flex h-23 flex-1 flex-col justify-between rounded-2xl bg-sky p-3 text-brand">
          <span className="text-xs font-semibold">Step 1</span>
          <span className="font-heading text-lg font-bold">Learn</span>
        </div>
        <div className="flex h-36.5 flex-1 flex-col justify-between rounded-2xl bg-brand p-3 text-white">
          <span className="text-xs font-semibold text-sky">Step 2</span>
          <span className="font-heading text-lg font-bold">Build</span>
        </div>
        <div className="flex h-50 flex-1 flex-col justify-between rounded-2xl bg-accent p-3 text-accent-ink">
          <span className="text-xs font-semibold">Step 3</span>
          <span className="font-heading text-lg font-bold">Get hired</span>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-2.5">
        <Link to="/signup" className="btn-orange h-13">Get started</Link>
        <Link to="/signup" className="btn-outline">I already have an account</Link>
        <button type="button" onClick={tryDemo} className="link justify-center text-sm">Try the demo first, no sign-up</button>
      </div>
    </div>
  )
}
