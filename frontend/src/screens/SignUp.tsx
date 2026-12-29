import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronLeft, Eye, EyeOff } from 'lucide-react'
import { CODE_LENGTH, LEGAL_LINKS, MAX_CODES, PASSWORD_MIN, RESEND_SECONDS, checkCode, finishReturn, googleReturn, googleSignIn, hasLogin, recoveryLink, resendCode, resetPassword, returnProblem, send, setNewPassword, signIn, signUp, signedOutForSafety, suggestEmail, useLoggedIn, type AuthProblem } from '../api'
import { Steppy } from '../components/Steppy'
import { Logo } from './Welcome'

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

// The official-looking "Continue with Google" button: a white button, the four-colour Google "G", and Google's own words. Its colours are fixed on purpose
// (Google's branding rules: white fill, a grey 1px line, dark text, the G in its own colours), also in dark mode.
function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex h-13 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-4 text-[15px] font-semibold text-[#1F1F1F] hover:bg-[#F8FAFD] active:bg-[#E8EAED] disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5 shrink-0"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
      Continue with Google
    </button>
  )
}

// A password's strength in three steps, from what it contains (length, upper and lower case letters, numbers, symbols). It is only a hint: the rule is the length.
function strengthOf(password: string) {
  if (password.length < PASSWORD_MIN) return { steps: 0, label: `Use at least ${PASSWORD_MIN} characters` }
  let points = 1
  if (password.length >= 12) points++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++
  if (/\d/.test(password)) points++
  if (/[^A-Za-z0-9]/.test(password)) points++
  return points >= 4 ? { steps: 3, label: 'Strong password' } : points === 3 ? { steps: 2, label: 'Good password' } : { steps: 1, label: 'Weak: add numbers or more letters' }
}

// The staircase with Steppy hopping up it, cheering at the top and hopping back down (the movement is in index.css: .hop-rider).
// Five steps, the top one orange. scale makes the whole picture smaller (the phone header uses 0.4). It is only decoration, and it stops moving while the tab is hidden.
function HopStairs({ scale }: { scale: number }) {
  const [paused, setPaused] = useState(false)
  const heights = [40, 72, 104, 136, 168]

  // Pauses the hopping while the tab is hidden, and plays it again when the tab is back
  useEffect(() => {
    function check() {
      setPaused(document.hidden)
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  return (
    <div aria-hidden="true" data-paused={paused ? '1' : '0'} className="pointer-events-none relative shrink-0" style={{ width: 336 * scale, height: 264 * scale }}>
      <div className="absolute bottom-0 left-0 flex items-end gap-1 origin-bottom-left" style={{ width: 336, height: 264, transform: `scale(${scale})` }}>
        {heights.map((height, i) => (
          <div key={height} style={{ height }} className={`w-16 rounded-t-lg border-t-4 pt-1.5 text-center font-heading text-xs font-semibold ${i === 4 ? 'border-accent bg-accent text-accent-ink' : 'border-ink/20 bg-ink/15 text-muted'}`}>
            {i + 1}
          </div>
        ))}
        <div className="hop-rider absolute bottom-0 left-0 z-10 h-24 w-[87px]">
          <Steppy mood="climb" decorative still className="hop-climb absolute inset-0 h-full w-full" />
          <Steppy mood="celebrate" decorative still className="hop-cheer absolute inset-0 h-full w-full" />
        </div>
      </div>
    </div>
  )
}

// Sign up, sign in (email and password), Continue with Google, the 6-digit sign-up code, reset password, and "choose a new password" (after the reset email)
export default function SignUp() {
  const navigate = useNavigate()
  const location = useLocation()
  // When someone who is not signed in opens a private page, they arrive here with that page's address (so we can return them to it)
  const from = (location.state as { from?: string } | null)?.from
  const wantsSignIn = new URLSearchParams(location.search).get('mode') === 'in' // the landing page's "I have an account" button
  const loggedIn = useLoggedIn()
  const [mode, setMode] = useState<'up' | 'in' | 'reset' | 'new'>(recoveryLink ? 'new' : returnProblem === 'link' ? 'reset' : from || wantsSignIn ? 'in' : 'up')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(returnProblem === 'link' ? 'That link is old or was already used. Type your email and we will send a new one.' : '')
  const [problem, setProblem] = useState<AuthProblem['kind'] | ''>('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false) // stops a double tap from sending two requests (the state above changes a moment too late for that)
  const finishing = useRef(googleReturn) // true while we sign the learner in ourselves (so "already signed in" does not also send them away)
  const [signingIn] = useState(googleReturn && !returnProblem && hasLogin()) // the learner is coming back from Google, and the login worked
  const [card, setCard] = useState<'' | 'exists' | 'google'>(googleReturn && (returnProblem || !hasLogin()) ? 'google' : '') // Google said no, or the login did not arrive
  const [typoSeen, setTypoSeen] = useState(false) // the email box was left: now a typo hint may show
  const [safety] = useState(signedOutForSafety)
  // The code step: the six digits, when we sent the code, when a new one may be asked for, how many were asked for, and a nudge to put the cursor back in the first box
  const [asked, setAsked] = useState(false)
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [sentAt, setSentAt] = useState(0)
  const [canResendAt, setCanResendAt] = useState(0)
  const [codesSent, setCodesSent] = useState(0)
  const [focusKey, setFocusKey] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  // Which field gets the cursor next (after a card closes)
  const [focusField, setFocusField] = useState<{ id: string; n: number } | null>(null)
  const titles = { up: 'Create your account', in: 'Welcome back', reset: 'Reset your password', new: 'Choose a new password' }
  const waitSeconds = Math.max(0, Math.ceil((canResendAt - now) / 1000))
  const typed = email.trim().toLowerCase()
  const suggestion = typoSeen ? suggestEmail(typed) : ''
  const strength = strengthOf(password)
  const cancelled = returnProblem === 'cancelled'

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

  // Already signed in and opened this page: go on to Home (or the page they wanted). Not while we are signing someone in ourselves, and not for "choose a new password".
  useEffect(() => {
    if (loggedIn && !finishing.current && !recoveryLink) navigate(from ?? '/home', { replace: true })
  }, [loggedIn, from, navigate])

  // Where to go after signing in: a new account (just confirmed with the code) goes to Choose a track, the start of onboarding. An account that already existed goes back to
  // the page they wanted, or Home with "Welcome back". Someone who never chose a track also goes to Choose a track.
  async function arrive(fresh = false) {
    finishing.current = true
    let me: { track_id?: string } | null = null
    try {
      me = await send('GET', '/api/me')
    } catch {
      me = null
    }
    const onboarding = fresh || Boolean(me && !me.track_id)
    navigate(onboarding ? '/track' : from ?? '/home', { replace: true, state: onboarding || from ? null : { welcomeBack: true } })
  }

  // Coming back from Google: forget the "we sent you to Google" note, clean the address, and finish signing in (or show what went wrong)
  useEffect(() => {
    if (!googleReturn) return
    finishReturn()
    if (signingIn) arrive()
    // runs once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Opens the code step (the first time, after "Resend code", or after a code expired)
  function openCodeStep(note = '') {
    const time = Date.now()
    setNow(time)
    setSentAt(time)
    setCanResendAt(time + RESEND_SECONDS * 1000)
    setCodesSent((count) => count + 1)
    setDigits(Array(CODE_LENGTH).fill(''))
    setFocusKey((key) => key + 1)
    setAsked(true)
    setError('')
    setProblem('')
    setInfo(note)
  }

  // Shows a problem in words
  function showProblem(err: unknown) {
    const found = err as AuthProblem
    setError(found.message)
    setProblem(found.kind ?? 'other')
    if (found.kind === 'wait') setCanResendAt(Date.now() + found.seconds * 1000)
  }

  // Runs one request at a time: a second tap while the first is working does nothing
  async function once(task: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    setProblem('')
    setInfo('')
    try {
      await task()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  // Sign up: name + email + password go to Supabase, which emails the 6-digit code
  async function doSignUp() {
    if (password.length < PASSWORD_MIN) {
      setError(`Your password needs at least ${PASSWORD_MIN} characters.`)
      setProblem('weak')
      return
    }
    setEmail(typed)
    try {
      const result = await signUp(name.trim(), typed, password)
      if (result === 'exists') setCard('exists')
      else if (result === 'signedin') await arrive(true)
      else openCodeStep()
    } catch (err) {
      showProblem(err)
    }
  }

  // Sign in with the password. A sign-up that was never confirmed gets a new code instead.
  async function doSignIn() {
    setEmail(typed)
    finishing.current = true
    try {
      await signIn(typed, password)
      await arrive()
    } catch (err) {
      finishing.current = false
      const found = err as AuthProblem
      if (found.kind !== 'unconfirmed') return showProblem(err)
      try {
        await resendCode(typed)
        setMode('up')
        openCodeStep(found.message)
      } catch (again) {
        showProblem(again)
      }
    }
  }

  // Sends the form
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    once(async () => {
      if (mode === 'up') return doSignUp()
      if (mode === 'in') return doSignIn()
      if (mode === 'reset') {
        try {
          await resetPassword(typed)
          setInfo("We've sent you an email with a link to reset your password. It can take a minute. Look in your spam folder too.")
        } catch (err) {
          showProblem(err)
        }
        return
      }
      if (password.length < PASSWORD_MIN) {
        setError(`Your password needs at least ${PASSWORD_MIN} characters.`)
        return
      }
      try {
        await setNewPassword(password)
        navigate('/home', { replace: true })
      } catch (err) {
        showProblem(err)
      }
    })
  }

  // Checks the six digits (called by itself when the sixth digit is typed or pasted)
  function confirm(code: string) {
    once(async () => {
      finishing.current = true
      try {
        await checkCode(typed, code, sentAt)
        await arrive(true)
      } catch (err) {
        finishing.current = false
        const found = err as AuthProblem
        if (found.kind === 'expired') {
          try {
            await resendCode(typed)
            openCodeStep(found.message)
          } catch (again) {
            showProblem(again)
          }
          return
        }
        showProblem(err)
        setDigits(Array(CODE_LENGTH).fill(''))
        setFocusKey((key) => key + 1)
      }
    })
  }

  // "Resend code": a new code by email (the 60 second wait and the limit of five are in the buttons below)
  function resend() {
    once(async () => {
      try {
        await resendCode(typed)
        openCodeStep('We sent you a new code.')
      } catch (err) {
        showProblem(err)
      }
    })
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
    setFocusField({ id: 'email', n: Date.now() })
  }

  // Switches between the tabs (and keeps the email, which is the same person)
  function pick(next: 'up' | 'in' | 'reset') {
    setMode(next)
    setError('')
    setProblem('')
    setInfo('')
    setCard('')
  }

  // Sends the learner to Google
  function toGoogle() {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    googleSignIn()
  }

  const legal = (words: string, link: string) => (link ? <Link to={link} className="link font-semibold">{words}</Link> : <b className="font-semibold text-ink">{words}</b>)

  return (
    <div className="min-h-screen bg-page lg:grid lg:grid-cols-2 lg:p-4">
      {/* Laptop: a rounded warm panel (cream to peach, soft orange glow): logo, headline, two small floating cards, and the staircase with Steppy hopping up it.
          Everything sits inside the panel (it is cut off at its edge), so nothing can reach the form. */}
      <div className="warm hidden lg:flex lg:min-h-[calc(100vh-2rem)] lg:flex-col lg:rounded-3xl lg:p-12">
        <Link to="/" aria-label="Skillstair home" className="flex min-h-11 w-fit items-center"><Logo /></Link>
        <div className="mt-14 flex max-w-md flex-col gap-3">
          <h2 className="font-heading text-[40px] leading-[1.1] font-semibold tracking-tight">Every expert started on step one.</h2>
          <p className="text-lg leading-snug text-muted">One skill. Three real projects. One small step at a time.</p>
        </div>
        {/* The bottom row: two small cards (they drift up and down very slowly, not at all with "reduce motion") and the staircase */}
        <div className="mt-auto flex items-end justify-between gap-6 pt-10">
          <div aria-hidden="true" className="hidden w-60 shrink-0 flex-col gap-4 pb-2 xl:flex">
            <div className="float-y rounded-2xl bg-card p-4 text-ink shadow-pop">
              <p className="text-xs font-bold tracking-widest text-link uppercase">Module 1 · Foundations</p>
              <p className="mt-1 text-[15px] font-semibold">3 of 7 lessons</p>
              <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-soft"><div className="h-full w-3/7 rounded-full bg-accent" /></div>
            </div>
            <div className="float-y ml-6 flex items-center gap-3 rounded-2xl bg-card p-4 text-ink shadow-pop" style={{ animationDelay: '-3s' }}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-tint text-accent-text"><Check size={22} /></span>
              <p className="text-[15px] leading-snug font-semibold">Step complete! Lesson 4 is now open</p>
            </div>
          </div>
          <div className="ml-auto"><HopStairs scale={1} /></div>
        </div>
      </div>

      {/* Phone and tablet: a short warm header (logo, headline, the little staircase with Steppy); the form sheet overlaps it by 24px */}
      <div className="warm lg:hidden">
        <div className="flex items-center justify-between gap-2 px-3 pt-[max(0.25rem,env(safe-area-inset-top))]">
          <Link to="/" className="flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-ink hover:underline">
            <ChevronLeft size={20} aria-hidden="true" />
            Back
          </Link>
        </div>
        <div className="flex items-end justify-between gap-3 px-5 pb-10">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Logo />
            <p className="max-w-[11rem] font-heading text-xl leading-tight font-semibold tracking-tight">Every expert started on step one.</p>
          </div>
          <HopStairs scale={0.4} />
        </div>
      </div>

      <main className="relative -mt-6 flex flex-col rounded-t-3xl bg-page lg:mt-0 lg:justify-center lg:rounded-none">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 py-6 sm:px-0 lg:py-6">
          <div className="hidden items-center justify-between lg:flex">
            <Link to="/" className="-ml-2.5 flex min-h-11 items-center gap-1 px-2.5 text-sm font-semibold text-muted hover:text-link">
              <ChevronLeft size={20} aria-hidden="true" />
              Back
            </Link>
          </div>

      {signingIn ? (
        <div role="status" className="flex flex-col items-center gap-4 py-16 text-center">
          <span aria-hidden="true" className="size-10 animate-spin rounded-full border-4 border-pale border-t-brand motion-reduce:animate-none" />
          <p className="font-heading text-xl font-semibold">Signing you in...</p>
        </div>
      ) : card === 'google' ? (
        <div className="flex flex-col gap-5">
          <div role="alert" className="flex flex-col gap-4 rounded-3xl border border-line bg-sky p-5">
            <div>
              <h1 className="h2">{cancelled ? 'Google sign-in was cancelled' : "We couldn't sign you in with Google"}</h1>
              <p className="mt-2 text-base leading-normal text-muted">{cancelled ? 'No problem. You can try again, or use your email instead.' : 'Something went wrong on the way back from Google. Try again, or use your email instead.'}</p>
            </div>
            <GoogleButton onClick={toGoogle} disabled={busy} />
            <button type="button" onClick={() => pick('in')} className="min-h-11 font-semibold text-link">Use my email instead</button>
          </div>
        </div>
      ) : card === 'exists' ? (
        <div className="flex flex-col gap-5">
          <div role="status" className="flex flex-col gap-4 rounded-3xl border border-line bg-sky p-5">
            <div>
              <h1 className="h2">You may already have an account</h1>
              <p className="mt-2 text-base leading-normal text-muted">
                Try signing in or resetting your password.
                <b className="mt-2 block break-all text-ink">{typed}</b>
              </p>
            </div>
            <button type="button" onClick={() => { pick('in'); setFocusField({ id: 'password', n: Date.now() }) }} className="btn-main h-13">Sign in</button>
            <button type="button" onClick={() => pick('reset')} className="btn-outline h-13">Reset password</button>
            <button type="button" onClick={() => { setCard(''); setFocusField({ id: 'email', n: Date.now() }) }} className="min-h-11 font-semibold text-link">Use a different email</button>
          </div>
        </div>
      ) : asked ? (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="h1">Check your email</h1>
            <p className="mt-1.5 text-base leading-normal text-muted">We sent a {CODE_LENGTH}-digit code to <b className="block break-all text-ink">{typed}</b>It works for 1 hour.</p>
          </div>
          <CodeBoxes digits={digits} onChange={changeDigits} disabled={busy} invalid={Boolean(error) && problem === 'wrong'} focusKey={focusKey} />
          {busy && <p role="status" className="text-center text-sm font-semibold text-muted">One moment...</p>}
          {error && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{error}</p>}
          {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">{info}</p>}
          <div className="flex flex-col items-center gap-1 text-center text-sm text-muted">
            {codesSent >= MAX_CODES ? (
              <p>You have asked for a few codes already. Please wait a while and try again.</p>
            ) : (
              <button type="button" onClick={resend} disabled={busy || waitSeconds > 0} className="min-h-11 px-3 font-semibold text-link disabled:text-muted">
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
        <p className="mt-1.5 text-[15px] leading-normal text-muted">
          {mode === 'up' ? 'Start learning free. It only takes a minute.' : mode === 'in' ? (from ? 'Sign in first, then we can open that page for you.' : 'Your lessons, projects and certificate are saved here.') : mode === 'reset' ? "Type your email and we'll send you a link to choose a new one." : 'Pick a password you have not used before.'}
        </p>
      </div>

      {(mode === 'up' || mode === 'in') && (
        <div className="grid grid-cols-2 rounded-2xl bg-soft p-1">
          {(['up', 'in'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => pick(m)} className={`h-11 rounded-[10px] text-[15px] font-semibold ${mode === m ? 'bg-card shadow-sm' : 'text-muted'}`}>
              {m === 'up' ? 'Sign up' : 'Sign in'}
            </button>
          ))}
        </div>
      )}

      {safety && mode === 'in' && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">You've been signed out for safety. Sign in again.</p>}

      {(mode === 'up' || mode === 'in') && (
        <>
          <GoogleButton onClick={toGoogle} disabled={busy} />
          <div role="separator" className="flex items-center gap-3 text-sm font-semibold text-muted"><span className="h-px flex-1 bg-line-dark" />or<span className="h-px flex-1 bg-line-dark" /></div>
        </>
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
            <input id="email" name="email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setTypoSeen(false) }} onBlur={() => setTypoSeen(true)} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required className="input" />
            {suggestion && (
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                Did you mean <b className="break-all text-ink">{suggestion}</b>?
                <button type="button" onClick={() => { setEmail(suggestion); setTypoSeen(false) }} className="min-h-11 font-semibold text-link underline">Yes, fix it</button>
              </p>
            )}
          </div>
        )}
        {mode !== 'reset' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-semibold">{mode === 'new' ? 'New password' : 'Password'}</label>
            <div className="relative">
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={mode === 'in' ? undefined : PASSWORD_MIN} required aria-describedby={mode === 'in' ? undefined : 'hint'} className="input pr-14" />
              {/* Show or hide the password (a real button, 44px wide and tall) */}
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-pale hover:text-link">
                {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            </div>
            {mode !== 'in' && (
              <div id="hint" className="flex items-center gap-3">
                <span aria-hidden="true" className="flex flex-1 gap-1">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${strength.steps >= n ? 'bg-accent' : 'bg-line-dark'}`} />)}</span>
                <span className="text-[13px] text-muted">{password ? strength.label : `At least ${PASSWORD_MIN} characters`}</span>
              </div>
            )}
            {mode === 'in' && <button type="button" onClick={() => pick('reset')} className="min-h-11 self-end font-semibold text-link">Forgot your password?</button>}
          </div>
        )}
        {error && (
          <div role="alert" className="flex flex-col items-start gap-1 rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">
            <p>{error}</p>
            {/* The next sensible step for the most common mistake */}
            {mode === 'in' && problem === 'wrong' && <button type="button" onClick={() => pick('reset')} className="min-h-11 underline">Reset your password</button>}
          </div>
        )}
        {info && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">{info}</p>}
        <button type="submit" disabled={busy} className="btn-main h-13">
          {busy ? 'One moment...' : { up: 'Create account', in: 'Sign in', reset: 'Send reset link', new: 'Save new password' }[mode]}
        </button>
      </form>

      {mode === 'up' && <p className="text-center text-[13px] leading-normal text-muted">By signing up, you agree to our {legal('Terms', LEGAL_LINKS.terms)} and {legal('Privacy Policy', LEGAL_LINKS.privacy)}.</p>}
      {mode === 'reset' && <p className="text-center text-sm"><button type="button" onClick={() => pick('in')} className="min-h-11 font-semibold text-link">Back to sign in</button></p>}
        </>
      )}
        </div>
      </main>
    </div>
  )
}
