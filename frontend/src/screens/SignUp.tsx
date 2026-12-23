import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { resetPassword, setNewPassword, signIn, signUp, startDemo } from '../api'
import { SteppySays } from '../components/Steppy'
import { ThemeToggle } from './Welcome'

// Sign up, sign in, reset password, or set a new password (after the reset email)
export default function SignUp() {
  const navigate = useNavigate()
  const [mode, setMode] = useState(window.location.hash.includes('type=recovery') ? 'new' : 'up')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const titles: Record<string, string> = { up: 'Create your account', in: 'Welcome back', reset: 'Reset your password', new: 'Choose a new password' }

  // Sends the form to Supabase and moves on
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const [name, email, password] = ['name', 'email', 'password'].map((k) => String(form.get(k) ?? ''))
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'up') {
        if (await signUp(name, email, password)) navigate('/track')
        else setInfo('Almost done! Check your email to confirm your account, then sign in.')
      } else if (mode === 'in') {
        await signIn(email, password)
        navigate('/home')
      } else if (mode === 'reset') {
        await resetPassword(email)
        setInfo('We sent you an email with a link to reset your password.')
      } else {
        await setNewPassword(password)
        navigate('/home')
      }
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  // Opens the app with sample data
  function tryDemo() {
    startDemo()
    navigate('/home')
  }

  return (
    <div className="flex min-h-screen items-center justify-center sm:p-8">
      <div className="flex w-full flex-col gap-4 px-5 py-4 sm:max-w-md sm:rounded-3xl sm:border sm:border-line sm:bg-card sm:px-8 sm:py-6 sm:shadow-sm sm:shadow-night/5">
      <div className="flex items-center justify-between">
        <Link to="/" className="-ml-2.5 flex min-h-11 items-center gap-1 px-2.5 text-sm font-semibold text-muted hover:text-link">
          <ChevronLeft size={20} aria-hidden="true" />
          Back
        </Link>
        <svg viewBox="0 0 100 100" width="32" height="32" className="text-link" role="img" aria-label="Skillstair logo">
          <g fill="currentColor">
            <rect x="16" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="64" width="20" height="20" rx="5" />
            <rect x="64" y="64" width="20" height="20" rx="5" />
            <rect x="40" y="40" width="20" height="20" rx="5" />
            <rect x="64" y="40" width="20" height="20" rx="5" />
          </g>
          <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
        </svg>
        <div className="flex w-16 justify-end"><ThemeToggle /></div>
      </div>

      {(mode === 'up' || mode === 'in') && <SteppySays mood="wave" size={88}>Hi! I'm Steppy. Let's climb to your dream job, one step at a time.</SteppySays>}

      <div>
        <h1 className="heading">{titles[mode]}</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">Your progress, projects and certificate are saved here.</p>
      </div>

      {(mode === 'up' || mode === 'in') && (
        <div className="grid grid-cols-2 rounded-2xl bg-soft p-1">
          {['up', 'in'].map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-11 rounded-[10px] text-[15px] font-semibold ${mode === m ? 'bg-card shadow-sm' : 'text-muted'}`}>
              {m === 'up' ? 'Sign up' : 'Sign in'}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === 'up' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-semibold">Full name</label>
            <input id="name" name="name" type="text" autoComplete="name" placeholder="Aisha Bello" required className="input" />
          </div>
        )}
        {mode !== 'new' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-semibold">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="input" />
          </div>
        )}
        {mode !== 'reset' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-semibold">{mode === 'new' ? 'New password' : 'Password'}</label>
            <input id="password" name="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={8} required aria-describedby="hint" className="input" />
            <p id="hint" className="text-[13px] text-muted">At least 8 characters</p>
          </div>
        )}
        {error && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-link">{info}</p>}
        <button type="submit" disabled={busy} className="btn-blue h-13">
          {busy ? 'Please wait...' : { up: 'Create account', in: 'Sign in', reset: 'Send reset link', new: 'Save new password' }[mode]}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        {mode === 'reset' ? (
          <button type="button" onClick={() => setMode('in')} className="min-h-11 font-semibold text-link">Back to sign in</button>
        ) : (
          <>Forgot your password? <button type="button" onClick={() => setMode('reset')} className="min-h-11 font-semibold text-link">Reset it</button></>
        )}
      </p>
      <div className="flex items-center gap-3 text-[13px] text-muted">
        <div className="h-px flex-1 bg-line" /> <span>or</span> <div className="h-px flex-1 bg-line" />
      </div>
      <button type="button" onClick={tryDemo} className="btn-outline">Try the demo, no sign-up</button>
      </div>
    </div>
  )
}
