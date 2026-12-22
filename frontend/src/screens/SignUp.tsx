import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

// Sign up / sign in form (real login comes in Stage 3)
export default function SignUp() {
  const navigate = useNavigate()
  const [signingUp, setSigningUp] = useState(true)

  // Go to the next screen after the form is sent
  function submit(e: React.FormEvent) {
    e.preventDefault()
    navigate(signingUp ? '/track' : '/home')
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-5 py-4">
      <div className="flex items-center justify-between">
        <Link to="/" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <svg viewBox="0 0 100 100" width="28" height="28" role="img" aria-label="Skillstair logo">
          <g fill="#1E3A8A">
            <rect x="16" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="64" width="20" height="20" rx="5" />
            <rect x="64" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="40" width="20" height="20" rx="5" />
            <rect x="64" y="40" width="20" height="20" rx="5" />
          </g>
          <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
        </svg>
        <span className="w-8.5" />
      </div>

      <div>
        <h1 className="heading">{signingUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">Your progress, projects and certificate are saved here.</p>
      </div>

      <div className="grid grid-cols-2 rounded-2xl bg-soft p-1">
        {[true, false].map((up) => (
          <button key={String(up)} type="button" aria-pressed={signingUp === up} onClick={() => setSigningUp(up)} className={`h-11 rounded-[10px] text-[15px] font-semibold ${signingUp === up ? 'bg-white shadow-sm' : 'text-muted'}`}>
            {up ? 'Sign up' : 'Sign in'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        {signingUp && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-semibold">Full name</label>
            <input id="name" type="text" autoComplete="name" placeholder="Aisha Bello" required className="input" />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-semibold">Email</label>
          <input id="email" type="email" autoComplete="email" placeholder="you@example.com" required className="input" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-semibold">Password</label>
          <input id="password" type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} minLength={8} required aria-describedby="hint" className="input" />
          <p id="hint" className="text-[13px] text-muted">At least 8 characters</p>
        </div>
        <button type="submit" className="btn-blue h-13">{signingUp ? 'Create account' : 'Sign in'}</button>
      </form>

      <p className="text-center text-sm text-muted">
        Forgot your password? <button type="button" className="min-h-11 font-semibold text-brand">Reset it</button>
      </p>
      <div className="flex items-center gap-3 text-[13px] text-muted">
        <div className="h-px flex-1 bg-line" /> <span>or</span> <div className="h-px flex-1 bg-line" />
      </div>
      <Link to="/home" className="btn-outline">Try the demo, no sign-up</Link>
    </div>
  )
}
