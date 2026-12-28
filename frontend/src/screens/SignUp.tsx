import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, Eye, EyeOff } from 'lucide-react'
import { CODE_LENGTH, CODE_MINUTES, MAX_CODES, RESEND_SECONDS, checkCode, emailStatus, recoveryLink, resetPassword, send, sendCode, setNewPassword, signIn, type CodeProblem, type EmailStatus } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'
import { Fluid, Logo, ProgressMock, ThemeToggle } from './Welcome'

// Six boxes for the code. Typing moves to the next box, Backspace goes back, and pasting (or the phone's own "fill the code" button) fills all six.
// Only the first box carries autocomplete="one-time-code": that is the one the phone fills.
function CodeBoxes({ digits, onChange, disabled, invalid, focusKey }: { digits: string[]; onChange: (digits: string[]) => void; disabled: boolean; invalid: boolean; focusKey: number }) {
  const boxes = useRef<(HTMLInputElement | null)[]>([])

  // The first box gets the cursor when the screen opens and after a wrong code
  useEffect(() => {
    boxes.current[0]?.focus()
  }, [focusKey])

  // Puts the digits of `text` into the boxes, starting at box `start`, and moves the cursor after them
  function fill(start: number, text: string) {
    const clean = text.replace(/\D/g, '').slice(0, CODE_LENGTH - start)
    if (!clean) return
    const next = [...digits]
    clean.split('').forEach((digit, i) => { next[start + i] = digit })
    onChange(next)
    boxes.current[Math.min(start + clean.length, CODE_LENGTH - 1)]?.focus()
  }

  // A box changed: a letter is ignored, a digit is kept, several digits (a paste or autofill) are spread over the boxes
  function typed(i: number, value: string) {
    let clean = value.replace(/\D/g, '')
    if (!clean) {
      const next = [...digits]
      next[i] = ''
      onChange(next)
      return
    }
    // The box already had a digit and one more was typed next to it: keep the new one
    if (clean.length === 2 && digits[i]) clean = clean[0] === digits[i] ? clean[1] : clean[0]
    fill(i, clean)
  }

  // Backspace in an empty box goes back one box; the arrow keys move left and right
  function keys(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault()
      const next = [...digits]
      next[i - 1] = ''
      onChange(next)
      boxes.current[i - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight' && i < CODE_LENGTH - 1) boxes.current[i + 1]?.focus()
  }

  return (
    <div role="group" aria-label={`${CODE_LENGTH}-digit code`} className="-mx-2 flex justify-center gap-1.5 sm:mx-0 sm:gap-2.5">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(element) => { boxes.current[i] = element }}
          value={digit}
          onChange={(e) => typed(i, e.target.value)}
          onKeyDown={(e) => keys(i, e)}
          onPaste={(e) => { e.preventDefault(); const text = e.clipboardData.getData('text'); fill(text.replace(/\D/g, '').length >= CODE_LENGTH ? 0 : i, text) }}
          onFocus={(e) => e.target.select()}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
          aria-invalid={invalid}
          disabled={disabled}
          className={`h-14 min-w-0 flex-1 rounded-2xl border-2 bg-card text-center font-heading text-2xl font-semibold text-ink sm:max-w-14 ${invalid ? 'border-danger-text bg-danger-tint' : digit ? 'border-brand' : 'border-line-dark'}`}
        />
      ))}
    </div>
  )
}

// Sign up, sign in (with a code, or with a password), reset password, or set a new password (after the reset email)
export default function SignUp() {
  const navigate = useNavigate()
  // When someone who is not signed in opens a private page, they arrive here with that page's address (so we can return them to it)
  const from = (useLocation().state as { from?: string } | null)?.from
  const wantsSignIn = new URLSearchParams(useLocation().search).get('mode') === 'in' // the landing page's "I have an account" button
  const [mode, setMode] = useState(recoveryLink ? 'new' : from || wantsSignIn ? 'in' : 'up')
  const [usePassword, setUsePassword] = useState(false) // sign in with a password instead of a code (for accounts made with one)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [problem, setProblem] = useState<CodeProblem['kind'] | ''>('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  // The code step: the six digits, when we sent the code, when a new one may be asked for, how many were asked for, and a nudge to put the cursor back in the first box
  const [asked, setAsked] = useState(false)
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [sentAt, setSentAt] = useState(0)
  const [canResendAt, setCanResendAt] = useState(0)
  const [codesSent, setCodesSent] = useState(0)
  const [focusKey, setFocusKey] = useState(0)
  // The two friendly cards: "you already have an account" (on Sign up) and "we couldn't find an account" (on Sign in)
  const [card, setCard] = useState<'' | 'exists' | 'missing'>('')
  // Which field gets the cursor next (after a card closes)
  const [focusField, setFocusField] = useState<{ id: string; n: number } | null>(null)
  // What the code is for: a sign-up (an account is made, or a half-made one is finished) or a sign-in. And whether this person already had an account (for "Welcome back").
  const asSignup = useRef(false)
  const hadAccount = useRef(false)
  const [now, setNow] = useState(() => Date.now())
  const titles: Record<string, string> = { up: 'Create your account', in: 'Welcome back', reset: 'Reset your password', new: 'Choose a new password' }
  const waitSeconds = Math.max(0, Math.ceil((canResendAt - now) / 1000))

  // While the code step is open, the clock ticks every second (for the "Resend code in 42s" button)
  useEffect(() => {
    if (!asked) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [asked])

  // The cursor goes to the field that was asked for (after a card closes)
  useEffect(() => {
    if (focusField) document.getElementById(focusField.id)?.focus()
  }, [focusField])

  // Where to go after signing in: back to the page they wanted, or Home (with "Welcome back" for an account that already existed).
  // A brand new learner (no track yet) picks a track first: that is the start of onboarding.
  async function arrive() {
    let me: { track_id?: string } | null = null
    try {
      me = await send('GET', '/api/me')
    } catch {
      me = null
    }
    navigate(from ?? (me && !me.track_id ? '/track' : '/home'), { state: hadAccount.current && !from ? { welcomeBack: true } : null })
  }

  // Asks Supabase to email a code (the first time, or "Resend code", or after a code expired) and opens the code step
  async function askForCode(note = '') {
    setBusy(true)
    setError('')
    setProblem('')
    setInfo('')
    try {
      await sendCode(email.trim(), asSignup.current ? name.trim() : undefined)
      const time = Date.now()
      setNow(time)
      setSentAt(time)
      setCanResendAt(time + RESEND_SECONDS * 1000)
      setCodesSent((count) => count + 1)
      setDigits(Array(CODE_LENGTH).fill(''))
      setFocusKey((key) => key + 1)
      setAsked(true)
      setInfo(note)
    } catch (err) {
      const found = err as CodeProblem
      if (found.kind === 'noaccount') {
        setCard('missing') // the check could not be made earlier, but Supabase says there is no account
        setAsked(false)
      } else {
        setError(found.message)
        setProblem(found.kind)
        if (found.kind === 'wait') setCanResendAt(Date.now() + found.seconds * 1000)
      }
    }
    setBusy(false)
  }

  // The first step of sign up and of sign in with a code: ask our backend what it knows about this email, then say the right thing.
  // (If the check does not work, the code is sent as before.)
  async function startWithCode() {
    setBusy(true)
    const typed = email.trim()
    let status: EmailStatus = 'unknown'
    try {
      status = await emailStatus(typed)
    } catch (err) {
      setError((err as CodeProblem).message)
      setProblem('wait')
      setBusy(false)
      return
    }
    if (mode === 'up' && status === 'confirmed') {
      setCard('exists')
      setBusy(false)
      return
    }
    if (mode === 'in' && status === 'none') {
      setCard('missing')
      setBusy(false)
      return
    }
    hadAccount.current = status === 'confirmed' || (status === 'unknown' && mode === 'in')
    // A sign-up that was started and never finished is picked up again: the same kind of code finishes it, from either tab
    asSignup.current = mode === 'up' || status === 'unconfirmed'
    await askForCode(status === 'unconfirmed' ? "Looks like you started signing up before. We've sent you a new code so you can pick up where you left off." : '')
  }

  // The card "You already have an account": [Sign in] sends the code to the same email as a sign-in
  async function signInInstead() {
    setCard('')
    setMode('in')
    setUsePassword(false)
    hadAccount.current = true
    asSignup.current = false
    await askForCode()
  }

  // The card "We couldn't find an account": [Create account] goes to the sign-up form with the same email; the name is the only thing left to type
  function createInstead() {
    setCard('')
    setMode('up')
    setFocusField({ id: 'name', n: Date.now() })
  }

  // Both cards: [Use a different email] / [Try another email] go back to the form with the cursor in the email box
  function tryAnotherEmail(clear: boolean) {
    setCard('')
    if (clear) setEmail('')
    setFocusField({ id: 'email', n: Date.now() })
  }

  // Checks the six digits (called by itself when the sixth digit is typed or pasted)
  async function confirm(code: string) {
    setBusy(true)
    setError('')
    setProblem('')
    setInfo('')
    try {
      await checkCode(email.trim(), code, sentAt)
      await arrive()
      return
    } catch (err) {
      const found = err as CodeProblem
      if (found.kind === 'expired') {
        await askForCode(found.message)
        return
      }
      setError(found.message)
      setProblem(found.kind)
      setDigits(Array(CODE_LENGTH).fill(''))
      setFocusKey((key) => key + 1)
    }
    setBusy(false)
  }

  // The boxes changed: when all six are filled, check the code
  function changeDigits(next: string[]) {
    setDigits(next)
    setError('')
    setProblem('')
    if (next.every(Boolean) && !busy) confirm(next.join(''))
  }

  // Goes back from the code step to the form (to fix the email)
  function useAnotherEmail() {
    setAsked(false)
    setError('')
    setProblem('')
    setInfo('')
    setCodesSent(0)
  }

  // Sends the form: a code is emailed (sign up, or sign in without a password); the other forms go to Supabase directly
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password') ?? '')
    setError('')
    setProblem('')
    setInfo('')
    if (mode === 'up' || (mode === 'in' && !usePassword)) {
      await startWithCode()
      return
    }
    setBusy(true)
    try {
      if (mode === 'in') {
        await signIn(email, password)
        navigate(from ?? '/home', { state: from ? null : { welcomeBack: true } })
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

      {card ? (
        <div className="flex flex-col gap-5">
          <div role="status" className="flex flex-col gap-4 rounded-3xl border border-line bg-sky p-5">
            <div>
              <h1 className="h2">{card === 'exists' ? 'You already have a Skillstair account' : "We couldn't find an account with this email"}</h1>
              <p className="mt-2 text-base leading-normal text-muted">
                {card === 'exists' ? 'This email is already signed up. Want to sign in instead?' : 'Check for typos, or create a new account.'}
                <b className="mt-2 block break-all text-ink">{email.trim()}</b>
              </p>
            </div>
            <button type="button" onClick={card === 'exists' ? signInInstead : createInstead} disabled={busy} className="btn-blue h-13">{card === 'exists' ? (busy ? 'One moment...' : 'Sign in') : 'Create account'}</button>
            <button type="button" onClick={() => tryAnotherEmail(card === 'exists')} className="min-h-11 font-semibold text-link">{card === 'exists' ? 'Use a different email' : 'Try another email'}</button>
          </div>
          {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
        </div>
      ) : asked ? (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="h1">Check your email</h1>
            <p className="mt-1.5 text-base leading-normal text-muted">We sent a {CODE_LENGTH}-digit code to <b className="block break-all text-ink">{email.trim()}</b>It works for {CODE_MINUTES} minutes.</p>
          </div>
          <CodeBoxes digits={digits} onChange={changeDigits} disabled={busy} invalid={Boolean(error) && problem === 'wrong'} focusKey={focusKey} />
          {busy && <p role="status" className="text-center text-sm font-semibold text-muted">Checking your code...</p>}
          {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
          {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-link">{info}</p>}
          <div className="flex flex-col items-center gap-1 text-center text-sm text-muted">
            {codesSent >= MAX_CODES ? (
              <p>You have asked for a few codes already. Please wait a while and try again.{mode === 'in' && ' Or sign in with your password.'}</p>
            ) : (
              <button type="button" onClick={() => askForCode()} disabled={busy || waitSeconds > 0} className="min-h-11 px-3 font-semibold text-link disabled:text-muted">
                {waitSeconds > 0 ? `Resend code in ${waitSeconds}s` : 'Resend code'}
              </button>
            )}
            <p>Can't find it? Look in your spam folder.</p>
            <button type="button" onClick={useAnotherEmail} className="min-h-11 px-3 font-semibold text-link">Use a different email</button>
          </div>
        </div>
      ) : (
        <>
      <div>
        <h1 className="h1">{titles[mode]}</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">{from && mode === 'in' ? 'Sign in first, then we can open that page for you.' : mode === 'up' ? "We'll email you a 6-digit code. There's no password to remember." : 'Your lessons, projects and certificate are saved here.'}</p>
      </div>

      {(mode === 'up' || mode === 'in') && (
        <div className="grid grid-cols-2 rounded-2xl bg-soft p-1">
          {['up', 'in'].map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(''); setProblem('') }} className={`h-11 rounded-[10px] text-[15px] font-semibold ${mode === m ? 'bg-card shadow-sm' : 'text-muted'}`}>
              {m === 'up' ? 'Sign up' : 'Sign in'}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === 'up' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-semibold">Full name</label>
            <input id="name" name="name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoCapitalize="words" placeholder="Aisha Bello" required className="input" />
          </div>
        )}
        {mode !== 'new' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-semibold">Email</label>
            <input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required className="input" />
          </div>
        )}
        {(mode === 'new' || (mode === 'in' && usePassword)) && (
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
            {/* The next sensible step for the most common mistakes */}
            {mode === 'in' && usePassword && error.startsWith("That email and password") && <button type="button" onClick={() => { setError(''); setMode('reset') }} className="min-h-11 underline">Forgot your password? Reset it</button>}
          </div>
        )}
        {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-link">{info}</p>}
        <button type="submit" disabled={busy} className="btn-blue h-13">
          {busy ? 'One moment...' : mode === 'up' || (mode === 'in' && !usePassword) ? 'Send me a code' : { in: 'Sign in', reset: 'Send reset link', new: 'Save new password' }[mode]}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        {mode === 'reset' ? (
          <button type="button" onClick={() => { setMode('in'); setUsePassword(true) }} className="min-h-11 font-semibold text-link">Back to sign in</button>
        ) : mode === 'in' && usePassword ? (
          <>
            <button type="button" onClick={() => { setUsePassword(false); setError('') }} className="min-h-11 font-semibold text-link">Email me a code instead</button>
            <br />
            Forgot your password? <button type="button" onClick={() => setMode('reset')} className="min-h-11 font-semibold text-link">Reset it</button>
          </>
        ) : mode === 'in' ? (
          <>Made your account with a password? <button type="button" onClick={() => { setUsePassword(true); setError(''); setProblem('') }} className="min-h-11 font-semibold text-link">Use it</button></>
        ) : null}
      </p>
        </>
      )}
        </div>
      </main>
    </div>
  )
}
