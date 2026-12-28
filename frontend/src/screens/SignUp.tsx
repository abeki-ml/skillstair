import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, Eye, EyeOff } from 'lucide-react'
import { recoveryLink, resetPassword, setNewPassword, signIn, signUp } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'
import { Fluid, Logo, ProgressMock, ThemeToggle } from './Welcome'

// Sign up, sign in, reset password, or set a new password (after the reset email)
export default function SignUp() {
  const navigate = useNavigate()
  // When someone who is not signed in opens a private page, they arrive here with that page's address (so we can return them to it)
  const from = (useLocation().state as { from?: string } | null)?.from
  const wantsSignIn = new URLSearchParams(useLocation().search).get('mode') === 'in' // the landing page's "I have an account" button
  const [mode, setMode] = useState(recoveryLink ? 'new' : from || wantsSignIn ? 'in' : 'up')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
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
        else setInfo('Nearly there! Check your email and tap the link to confirm your account. Then come back and sign in.')
      } else if (mode === 'in') {
        await signIn(email, password)
        navigate(from ?? '/home')
      } else if (mode === 'reset') {
        await resetPassword(email)
        setInfo("We've sent you an email with a link to reset your password.")
      } else {
        await setNewPassword(password)
        navigate('/home')
      }
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      {/* Laptop: the gradient panel with a floating Home progress card (Steppy, staircase, streak and XP) */}
      <Fluid shape="tall" className="hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/" aria-label="Skillstair home" className="flex min-h-11 w-fit items-center"><Logo light /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8 py-10">
          <div className="float-y"><ProgressMock /></div>
          <SteppySays mood="wave" steppyClass="h-20" className="gap-3">Hi, I'm Steppy! Let's climb one small step at a time.</SteppySays>
        </div>
        <div className="flex flex-col gap-2">
          <p className="max-w-md font-heading text-3xl leading-tight font-semibold tracking-tight">One skill. Three real projects. One small step at a time.</p>
          <p className="text-onblue">Free to start · Works on your phone</p>
        </div>
      </Fluid>

      {/* Phone and tablet: a short gradient header above the form */}
      <Fluid className="text-white lg:hidden">
        <div className="flex items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <Link to="/" className="flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-white hover:underline">
            <ChevronLeft size={20} aria-hidden="true" />
            Back
          </Link>
          <ThemeToggle className="text-white! hover:bg-white/15! hover:text-white!" />
        </div>
        <div className="flex items-end justify-between gap-3 px-5 pb-9">
          <div className="flex flex-col gap-2">
            <Logo light />
            <p className="max-w-[15rem] text-[15px] leading-snug font-semibold text-onblue">Climb one small step at a time.</p>
          </div>
          <Steppy mood="wave" decorative className="h-20 shrink-0" />
        </div>
      </Fluid>

      <main className="relative -mt-5 flex flex-col rounded-t-3xl bg-page lg:mt-0 lg:justify-center lg:rounded-none">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 py-6 sm:px-0 lg:py-12">
          <div className="hidden items-center justify-between lg:flex">
            <Link to="/" className="-ml-2.5 flex min-h-11 items-center gap-1 px-2.5 text-sm font-semibold text-muted hover:text-link">
              <ChevronLeft size={20} aria-hidden="true" />
              Back
            </Link>
            <ThemeToggle />
          </div>

      <div>
        <h1 className="h1">{titles[mode]}</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">{from && mode === 'in' ? 'Sign in first, then we can open that page for you.' : 'Your lessons, projects and certificate are saved here.'}</p>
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
            <input id="name" name="name" type="text" autoComplete="name" autoCapitalize="words" placeholder="Aisha Bello" required className="input" />
          </div>
        )}
        {mode !== 'new' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-semibold">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required className="input" />
          </div>
        )}
        {mode !== 'reset' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-semibold">{mode === 'new' ? 'New password' : 'Password'}</label>
            <div className="relative">
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={8} required aria-describedby="hint" className="input pr-14" />
              {/* Show or hide the password (a real button, 44px wide and tall) */}
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-pale hover:text-link">
                {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            </div>
            <p id="hint" className="text-[13px] text-muted">{mode === 'in' ? 'The password you chose when you signed up' : 'At least 8 characters'}</p>
          </div>
        )}
        {error && (
          <div role="alert" className="flex flex-col items-start gap-1 rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">
            <p>{error}</p>
            {/* The next sensible step for the two most common mistakes */}
            {mode === 'in' && error.startsWith('Wrong email') && <button type="button" onClick={() => { setError(''); setMode('reset') }} className="min-h-11 underline">Forgot your password? Reset it</button>}
            {mode === 'up' && error.includes('already has an account') && <button type="button" onClick={() => { setError(''); setMode('in') }} className="min-h-11 underline">Go to sign in</button>}
          </div>
        )}
        {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-link">{info}</p>}
        <button type="submit" disabled={busy} className="btn-blue h-13">
          {busy ? 'One moment...' : { up: 'Create account', in: 'Sign in', reset: 'Send reset link', new: 'Save new password' }[mode]}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        {mode === 'reset' ? (
          <button type="button" onClick={() => setMode('in')} className="min-h-11 font-semibold text-link">Back to sign in</button>
        ) : (
          <>Forgot your password? <button type="button" onClick={() => setMode('reset')} className="min-h-11 font-semibold text-link">Reset it</button></>
        )}
      </p>
        </div>
      </main>
    </div>
  )
}
