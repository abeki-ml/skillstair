import { useEffect, useState, useSyncExternalStore } from 'react'

// Server answers are plain objects, so we keep their type simple
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>

// The backend address: VITE_API_URL if it is set (an empty one means "the same address as the website"). Without it, a live build uses https://api.skillstair.app
// and local work uses http://localhost:8000. A slash at the end is removed.
const API = (import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? 'https://api.skillstair.app' : 'http://localhost:8000')).replace(/\/+$/, '')

// XP rules: 10 XP for each finished lesson and a 50 XP bonus for each finished module. XP is worked out from real progress, never stored.
export const XP_PER_LESSON = 10
export const XP_PER_MODULE = 50
export const xpOf = (lessonsDone: number, modulesDone: number) => lessonsDone * XP_PER_LESSON + modulesDone * XP_PER_MODULE

// What the staircase needs to know about the modules of a track: how many lessons are done, out of how many. Works with the modules of the path
// (/api/learn: "chapters") and with the lesson page's outline ("lessons"). The first unfinished module is the current one.
export function stairsOf(modules: Row[]): Stair[] {
  const counts = modules.map((mod) => ({ done: mod.done as number, total: (mod.chapters ?? mod.lessons).length as number }))
  const current = counts.findIndex((mod) => mod.done < mod.total)
  return counts.map((mod, i) => ({ ...mod, status: mod.done === mod.total ? 'done' : i === current ? 'current' : 'next' }))
}
export type Stair = { done: number; total: number; status: 'done' | 'current' | 'next' }

// ---------- Look: light or dark (kept on this device) ----------

export type Theme = 'system' | 'light' | 'dark'

// The saved choice: "light", "dark", or "system" (follow the phone's own setting, the default until the learner picks one)
export function getTheme(): Theme {
  const saved = localStorage.getItem('theme')
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

// Is the page dark right now? (the class "dark" on the page says so)
export const isDark = () => document.documentElement.classList.contains('dark')

// Everything that shows the look (the switch, the menu, the settings card) hears about a change here
const themeListeners = new Set<() => void>()
function themeChanged() {
  themeListeners.forEach((listen) => listen())
}

// Puts the class "dark" on the page when the choice (or the phone's setting, for "system") says dark.
// It also tells the browser, so scrollbars and form fields match. With fade, the page cross-fades (only where the browser can, and never with "reduce motion").
function applyTheme(fade = false) {
  const dark = getTheme() === 'dark' || (getTheme() === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  // Makes the change itself
  function change() {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B1220' : '#FAFAF8')
    themeChanged()
  }
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (fade && !calm && dark !== isDark() && 'startViewTransition' in document) document.startViewTransition(change)
  else change()
}

// Saves a new choice on this device and shows it at once. Only "system" (chosen in the Settings card or the profile menu) goes back to following the phone.
export function setTheme(theme: Theme) {
  if (theme === 'system') localStorage.removeItem('theme')
  else localStorage.setItem('theme', theme)
  applyTheme(true)
}

// Lets a screen hear about a change of look
function subscribeToTheme(listen: () => void) {
  themeListeners.add(listen)
  return () => void themeListeners.delete(listen)
}

// True while at least `amount` of the element is on screen (margin makes the screen "bigger", to know a little early). The demos on the first page play only while you can see them.
export function useInView(ref: React.RefObject<Element | null>, amount = 0.35, margin = '0px') {
  const [seen, setSeen] = useState(() => !('IntersectionObserver' in window))
  useEffect(() => {
    const element = ref.current
    if (!element || !('IntersectionObserver' in window)) return
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: amount, rootMargin: margin })
    watcher.observe(element)
    return () => watcher.disconnect()
  }, [ref, amount, margin])
  return seen
}

// For menus and boxes that close with a short fade: keeps the last value for 160 ms after it is switched off, so there is still something to draw.
// Gives back [the value to draw, true while it is closing]. With "reduce motion" on it closes at once. The fade itself is ".closing" in index.css.
export function useLinger<T>(value: T): [T, boolean] {
  const [last, setLast] = useState(value)
  if (value && value !== last) setLast(value)
  const closing = !value && Boolean(last)
  useEffect(() => {
    if (!closing) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setLast(value), still ? 0 : 160)
    return () => window.clearTimeout(timer)
  }, [closing, value])
  return [value || last, closing]
}

// Lets a screen show the current choice and whether the page is dark now, and update when either changes
export function useTheme() {
  const subscribe = subscribeToTheme
  return { theme: useSyncExternalStore(subscribe, getTheme), dark: useSyncExternalStore(subscribe, isDark) }
}

// If the phone switches between light and dark while the app is open, follow it, but only when the choice is "system".
// A choice of light or dark is never changed by the phone.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())
// A change made in another tab of the app shows here too
window.addEventListener('storage', (e) => e.key === 'theme' && applyTheme())

// ---------- Login (Supabase Auth) ----------

// We talk to Supabase's login service directly with fetch. The big supabase-js library is not used: it was about a third of all our
// JavaScript, and we only need these few calls (sign up, sign in, sign out, reset password, keep the login fresh, upload a photo).
// The login is kept in localStorage under the same name and in the same shape supabase-js used, so people who are signed in stay signed in.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'http://localhost'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing'
const SESSION_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`

type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email?: string } }
type SessionListener = (session: Session | null) => void
const sessionListeners = new Set<SessionListener>()
let refreshTimer = 0

// The links in the emails ("confirm your email", "reset your password") bring the login in the address after the "#"
const linkParams = new URLSearchParams(window.location.hash.slice(1))
export const recoveryLink = linkParams.get('type') === 'recovery'

// Keeps words that belong together on one line ("Lesson 3", "6 min", "Steppy says", "3 of 41") by swapping their space for a non-breaking space
export function glue(text: string) {
  return text
    .replace(/\b(Lesson|Module|Chapter|Step|Project|Steppy) (\d+|says)\b/g, '$1\u00a0$2')
    .replace(/(\d) (min|minutes|hours|hour|days|weeks|XP|KB|MB|GB|chapters|lessons|of)\b/g, '$1\u00a0$2')
    .replace(/\bof (\d)/g, 'of\u00a0$1')
}

// Asks Supabase's login service. A problem comes back as an Error with the answer's words and its status (0 = could not reach it).
async function authCall(method: string, path: string, body?: unknown, bearer = ''): Promise<Row> {
  let response: Response
  try {
    response = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw Object.assign(new Error('fetch failed'), { status: 0 })
  }
  const answer = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(answer.msg || answer.message || answer.error_description || answer.error || ''), { status: response.status, code: String(answer.error_code ?? answer.code ?? '') })
  return answer
}

// The login saved on this device (null when nobody is signed in)
function readSession(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')
    return saved?.access_token && saved?.refresh_token ? saved : null
  } catch {
    return null
  }
}

// True when a login is saved on this device
export const hasLogin = () => readSession() !== null

// Saves a new login (or forgets it with null), plans the renewal a little before it runs out, and tells whoever is listening
function keepSession(session: Session | null) {
  if (session) sessionStorage.removeItem('signedOutForSafety')
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  else localStorage.removeItem(SESSION_KEY)
  window.clearTimeout(refreshTimer)
  if (session) refreshTimer = window.setTimeout(() => getSession().catch(() => undefined), Math.max(Math.min((session.expires_at - 90) * 1000 - Date.now(), 2_000_000_000), 5000))
  sessionListeners.forEach((listen) => listen(session))
}

// Builds a login from Supabase's answer
function sessionFrom(answer: Row): Session {
  return { access_token: answer.access_token, refresh_token: answer.refresh_token, expires_at: answer.expires_at ?? Math.floor(Date.now() / 1000) + (answer.expires_in ?? 3600), user: answer.user }
}

let renewing: Promise<Session | null> | null = null

// The login of this device. When it is about to run out, it is renewed first. With no internet the old one is kept (it still opens the downloads).
export function getSession(): Promise<Session | null> {
  const session = readSession()
  if (!session || session.expires_at - Date.now() / 1000 > 60) return Promise.resolve(session)
  renewing ??= authCall('POST', '/token?grant_type=refresh_token', { refresh_token: session.refresh_token })
    .then(
      (answer) => {
        const fresh = sessionFrom(answer)
        keepSession(fresh)
        return fresh
      },
      (error) => {
        // Supabase said no (the login is over): sign out here. If we just could not reach it, keep the old login.
        if (error.status >= 400 && error.status < 500) {
          sessionStorage.setItem('signedOutForSafety', '1')
          keepSession(null)
          return null
        }
        return session
      },
    )
    .finally(() => {
      renewing = null
    })
  return renewing
}

// Lets the app hear about a sign in, a sign out or a renewed login (returns a function that stops listening)
function onSession(listen: SessionListener) {
  sessionListeners.add(listen)
  return () => void sessionListeners.delete(listen)
}

// When the learner opens the link from the email, the login is in the address: take it, then clean the address
async function sessionFromLink() {
  const access = linkParams.get('access_token')
  const refresh = linkParams.get('refresh_token')
  if (!access || !refresh) return
  try {
    const user = await authCall('GET', '/user', undefined, access)
    const expires = Number(linkParams.get('expires_at')) || Math.floor(Date.now() / 1000) + (Number(linkParams.get('expires_in')) || 3600)
    keepSession({ access_token: access, refresh_token: refresh, expires_at: expires, user: user as Session['user'] })
  } catch {
    // The link is old or broken: the learner can ask for a new one on the sign in page
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

// A sign in or sign out in another tab of the app shows here too, and a phone that was asleep renews its login when it wakes up
window.addEventListener('storage', (e) => e.key === SESSION_KEY && sessionListeners.forEach((listen) => listen(readSession())))
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && getSession().catch(() => undefined))

// ---------- Sign up, sign in, Google and reset password (Supabase Auth) ----------

// How many digits the sign-up code has. In Supabase: Authentication > Providers > Email > "Email OTP Length" must be 6 (see docs/email-templates/README.md).
export const CODE_LENGTH = 6
// How long a code works. In Supabase, "Email OTP Expiration" is set to the same time (3600 seconds = 1 hour). Supabase answers "expired" and "wrong"
// with the same words, so we know a code is "expired" only because this much time passed since we sent it.
export const CODE_MINUTES = 60
// The learner may ask for a new code after this many seconds, and for at most this many codes in one visit
export const RESEND_SECONDS = 60
export const MAX_CODES = 5
// The passwords are at least this long (Supabase: Authentication > Sign In / Providers > Email > "Minimum password length" is set to the same number)
export const PASSWORD_MIN = 8

// The addresses of the Terms and Privacy pages (the pages themselves are LegalPage in Welcome.tsx)
export const LEGAL_LINKS = { terms: '/terms', privacy: '/privacy' }

// What went wrong, in words the learner can act on. `kind` tells the screen what to do next.
export type AuthProblem = Error & { kind: 'wrong' | 'expired' | 'wait' | 'unconfirmed' | 'weak' | 'offline' | 'other'; seconds: number }

// Makes an AuthProblem
function authProblem(kind: AuthProblem['kind'], message: string, seconds = 0) {
  return Object.assign(new Error(message), { kind, seconds }) as AuthProblem
}

// Turns a failed Supabase call into an AuthProblem. The same friendly words are used for every call, so they never differ from screen to screen.
function problemFrom(error: Error & { status?: number; code?: string }, doing: string) {
  const said = error.message.toLowerCase()
  if (error.status === 0) return authProblem('offline', 'Hmm, your internet dropped. Check your connection and try again.')
  if (error.status === 429 || error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') {
    const seconds = Number(said.match(/(\d+) seconds?/)?.[1]) || 60
    return authProblem('wait', 'Too many tries. Please wait a minute, then try again.', seconds)
  }
  if (error.code === 'weak_password' || said.includes('at least') || said.includes('password should')) return authProblem('weak', `Your password needs at least ${PASSWORD_MIN} characters.`)
  if (said.includes('valid email') || said.includes('invalid format')) return authProblem('other', 'That email does not look right. Check it and try again.')
  return authProblem('other', `Hmm, we couldn't ${doing}. Try again in a moment.`)
}

// Common typos in the end of an email address, and what the person most likely meant
const EMAIL_FIXES: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.om': 'gmail.com', 'gmail.comm': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yhoo.com': 'yahoo.com', 'yahoo.cm': 'yahoo.com',
  'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'icloud.con': 'icloud.com', 'icoud.com': 'icloud.com',
}

// An email with an obvious typo in its ending gives the fixed email back ("ada@gmial.com" -> "ada@gmail.com"). Empty text when it looks fine.
export function suggestEmail(email: string) {
  const clean = email.trim().toLowerCase()
  const at = clean.lastIndexOf('@')
  if (at < 1) return ''
  const fixed = EMAIL_FIXES[clean.slice(at + 1)]
  return fixed ? `${clean.slice(0, at)}@${fixed}` : ''
}

// Sign up with a name, an email and a password. Supabase emails a 6-digit code ("Confirm signup" template).
// Answers: "code" (the code was sent), "exists" (Supabase gave a pretend user with no identities: this email already has an account, so no email was sent)
// or "signedin" (only when Supabase's "Confirm email" is switched off).
export async function signUp(name: string, email: string, password: string): Promise<'code' | 'exists' | 'signedin'> {
  try {
    const answer = await authCall('POST', '/signup', { email, password, data: { full_name: name } })
    if (answer.access_token) {
      keepSession(sessionFrom(answer))
      return 'signedin'
    }
    const identities = answer.identities ?? answer.user?.identities
    return Array.isArray(identities) && identities.length === 0 ? 'exists' : 'code'
  } catch (err) {
    const error = err as Error & { status?: number }
    if (error.message.toLowerCase().includes('already registered')) return 'exists'
    throw problemFrom(error, 'create your account')
  }
}

// Sends the sign-up code again
export async function resendCode(email: string) {
  try {
    await authCall('POST', '/resend', { type: 'signup', email })
  } catch (err) {
    throw problemFrom(err as Error & { status?: number }, 'send the code')
  }
}

// Checks the code the learner typed. When it is right, the learner is signed in. `sentAt` is when we sent it (to tell "wrong" from "expired").
export async function checkCode(email: string, code: string, sentAt: number) {
  clearCache()
  try {
    keepSession(sessionFrom(await authCall('POST', '/verify', { type: 'signup', email, token: code })))
  } catch (err) {
    const status = (err as { status?: number }).status
    if (status === 0 || status === 429) throw problemFrom(err as Error & { status?: number }, 'check the code')
    if (Date.now() - sentAt > CODE_MINUTES * 60_000) throw authProblem('expired', "This code has expired. We've sent you a new one.")
    throw authProblem('wrong', "That code isn't right. Try again?")
  }
}

// Sign in with an email and a password. Supabase never says which of the two is wrong, and neither do we.
// An account whose email was never confirmed (right password, no code used) gets the kind "unconfirmed": the screen then sends a new code.
export async function signIn(email: string, password: string) {
  clearCache()
  try {
    keepSession(sessionFrom(await authCall('POST', '/token?grant_type=password', { email, password })))
  } catch (err) {
    const error = err as Error & { status?: number; code?: string }
    if (error.code === 'email_not_confirmed' || error.message.toLowerCase().includes('not confirmed')) throw authProblem('unconfirmed', "Looks like you didn't finish signing up. We've sent you a new code.")
    if (error.status === 400 || error.status === 401 || error.status === 422) throw authProblem('wrong', "That email and password don't match. Try again or reset your password.")
    throw problemFrom(error, 'sign you in')
  }
}

// ---- Continue with Google ----

// The way back from Google: Supabase sends the learner to /signup with the login after the "#" (or an error in the "#" or after the "?").
// We write down that we sent them to Google, so we only treat the way back as a Google return when we really did.
const queryParams = new URLSearchParams(window.location.search)
const returnedError = linkParams.get('error') || queryParams.get('error') || ''
export const googleReturn = sessionStorage.getItem('googlePending') === '1' && Boolean(linkParams.get('access_token') || returnedError)
// A problem in the address: the person said no at Google ("cancelled"), something else went wrong ("failed"), or an email link is old ("link")
export const returnProblem: '' | 'cancelled' | 'failed' | 'link' = !returnedError ? '' : !googleReturn ? 'link' : returnedError === 'access_denied' ? 'cancelled' : 'failed'

// Forgets that we sent the learner to Google, and cleans the error out of the address
export function finishReturn() {
  sessionStorage.removeItem('googlePending')
  if (returnedError) window.history.replaceState(null, '', window.location.pathname)
}

// Sends the whole page to Google (through Supabase). Google brings the learner back to /signup.
export function googleSignIn() {
  sessionStorage.setItem('googlePending', '1')
  window.location.assign(`${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(`${window.location.origin}/signup`)}`)
}

// True when the learner was signed out because the login ran out (not when they pressed "Sign out"). The note goes away at the next sign in.
export function signedOutForSafety() {
  return sessionStorage.getItem('signedOutForSafety') === '1'
}

export async function signOut() {
  clearCache()
  localStorage.removeItem('lastUser')
  // Portfolio drafts can hold a phone number and email, so they do not stay on a shared device
  Object.keys(localStorage).filter((key) => key.startsWith(DRAFT_KEY)).forEach((key) => localStorage.removeItem(key))
  // If Supabase cannot be reached (no internet), still sign out on this device
  const session = readSession()
  if (session) await authCall('POST', '/logout', undefined, session.access_token).catch(() => undefined)
  keepSession(null)
}

// Sends the "reset your password" email (a link that opens "Choose a new password")
export async function resetPassword(email: string) {
  try {
    await authCall('POST', `/recover?redirect_to=${encodeURIComponent(`${window.location.origin}/signup`)}`, { email })
  } catch (err) {
    throw problemFrom(err as Error & { status?: number }, 'send the email')
  }
}

// Saves a new password (after the learner opened the reset email)
export async function setNewPassword(password: string) {
  const session = await getSession()
  try {
    await authCall('PUT', '/user', { password }, session?.access_token ?? '')
  } catch (err) {
    throw problemFrom(err as Error & { status?: number }, 'save your new password')
  }
}

// The login token is kept in a variable, so a request never has to wait for Supabase.
// It is filled once at the start, and updated whenever the learner signs in, signs out or the login is renewed.
let token = ''
let tokenUser = ''
const tokenReady = sessionFromLink()
  .then(getSession)
  .then((session) => {
    token = session?.access_token ?? ''
    tokenUser = session?.user.id ?? ''
    rememberUser(tokenUser)
    refreshDownloads().catch(() => undefined)
    syncWatched().catch(() => undefined)
  })
onSession((session) => {
  token = session?.access_token ?? ''
  const user = session?.user.id ?? ''
  // A different person (or nobody) is signed in now: forget what the last person saw.
  // The first time we learn who is signed in is not a change.
  if (user !== tokenUser && tokenUser !== '') clearCache()
  if (user !== tokenUser) setTimeout(() => refreshDownloads().catch(() => undefined), 0)
  tokenUser = user
  rememberUser(user)
})

// The signed-in user is also written down on this device, so the app still knows who you are with no internet (downloads belong to this id).
// signOut() forgets it again.
function rememberUser(id: string) {
  if (id) localStorage.setItem('lastUser', id)
}

// Who is signed in right now, with no waiting (the id of the login, or the one written down on this device)
export const userNow = () => tokenUser || localStorage.getItem('lastUser') || ''

// true = signed in, false = signed out, null = still checking
export function useLoggedIn() {
  // With no internet and a known learner, the app opens at once (the login cannot be renewed offline, but the downloads still play)
  // A login saved on this device means "signed in" right away (no "Loading..." screen); it is checked and renewed in the background below
  const [loggedIn, setLoggedIn] = useState<boolean | null>(() => (linkParams.get('access_token') ? null : readSession() !== null || (!navigator.onLine && Boolean(localStorage.getItem('lastUser')))))
  useEffect(() => {
    getSession().then((session) => setLoggedIn((old) => (session || navigator.onLine ? Boolean(session) : old ?? false)))
    return onSession((session) => setLoggedIn((old) => (session || navigator.onLine ? Boolean(session) : old ?? false)))
  }, [])
  return loggedIn
}

// ---------- Our backend ----------

const NETWORK_PROBLEM = 'Hmm, your internet dropped. Check your connection and try again.'
const OFFLINE_PROBLEM = "You're offline right now. Connect to the internet and try again."

// Is this error only about the internet being gone? (then the work can wait until we are back online)
export const isNetworkProblem = (error: unknown) => error instanceof Error && [NETWORK_PROBLEM, OFFLINE_PROBLEM].includes(error.message)

// "View as learner" (for admins): the profile menu switch keeps the choice on this device. While it is on, every request carries the header
// X-View-As, and the backend treats the admin like a normal learner (the lesson locks apply). It can only take power away, never add any.
export const viewingAsLearner = () => localStorage.getItem('viewAsLearner') === '1'
// "Test mode" (for admins): kept on this device and sent as the header X-Test-Mode. The backend only listens to it for an admin,
// and saves no progress while it is on. '' = off, 'on' = lessons open without watching, 'complete' = everything SHOWS as finished.
export type TestMode = '' | 'on' | 'complete'
export const testMode = () => (localStorage.getItem('testMode') ?? '') as TestMode
const viewHeaders = (): Record<string, string> => ({
  ...(viewingAsLearner() ? { 'X-View-As': 'learner' } : {}),
  ...(testMode() ? { 'X-Test-Mode': testMode() } : {}),
})

// Changes Test mode. The page reloads so every screen starts fresh.
export function setTestMode(mode: TestMode) {
  if (mode) localStorage.setItem('testMode', mode)
  else localStorage.removeItem('testMode')
  window.location.reload()
}

// Turns "View as learner" on or off. The page reloads so every screen starts fresh with the new view.
export function setViewAsLearner(on: boolean) {
  if (on) localStorage.setItem('viewAsLearner', '1')
  else localStorage.removeItem('viewAsLearner')
  window.location.reload()
}

// Calls the backend with the login token.
async function call(method: string, path: string, body?: unknown) {
  await tokenReady
  const headers: Record<string, string> = { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...viewHeaders() }
  const raw = body instanceof File
  if (body && !raw) headers['Content-Type'] = 'application/json'
  if (raw) headers['Content-Type'] = body.type
  let response: Response
  try {
    response = await fetch(API + path, { method, headers, body: raw ? body : body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error(navigator.onLine ? NETWORK_PROBLEM : OFFLINE_PROBLEM)
  }
  if (!response.ok) {
    // Our backend says the login is not good any more (it ran out): sign out here, and the app sends the learner to sign in, then back to this page
    if (response.status === 401 && token) {
      sessionStorage.setItem('signedOutForSafety', '1')
      keepSession(null)
    }
    const problem = await response.json().catch(() => ({}))
    throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Hmm, something went wrong. Try again in a moment.')
  }
  return response.json()
}

// Reads from the backend. send() also tells the memory that something changed.
export const get = (path: string) => call('GET', path)

// ---------- Somebody's public portfolio (/p/name and /portfolio/ID) ----------

// Asks for a public portfolio. Anyone may see it, so it does not wait for the login, and with no login token in it the browser can ask at once
// (a request with a token needs a second "may I?" request first).
async function askShared(path: string): Promise<Row> {
  let response: Response
  try {
    response = await fetch(API + path)
  } catch {
    throw new Error(navigator.onLine ? NETWORK_PROBLEM : OFFLINE_PROBLEM)
  }
  const answer = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof answer.detail === 'string' ? answer.detail : 'Hmm, something went wrong. Try again in a moment.')
  return answer
}

// When the page was opened on a portfolio, it is asked for right now, while the code of the screen is still on its way
const openedOn = /^\/(p|portfolio)\/([^/]+)/.exec(window.location.pathname)
const openedPath = openedOn && openedOn[2] !== 'edit' ? `/api/${openedOn[1]}/${openedOn[2]}` : ''
let early = openedPath ? askShared(openedPath) : null
early?.catch(() => undefined) // the screen shows the problem

// A public portfolio for its screen: the early answer the first time, and a fresh one after that
export function getShared(path: string) {
  const first = path === openedPath ? early : null
  early = null
  return first ?? askShared(path)
}

// Sends a change to the backend (save, submit, mark done). When it worked, the main screens are refreshed quietly.
export async function send(method: string, path: string, body?: unknown) {
  const result = await call(method, path, body)
  changes += 1
  refreshQuietly()
  return result
}

// ---------- Portfolio details (PortfolioForm.tsx) ----------

// Saves the draft. It changes nothing public, so the other screens are not refreshed (that would use the learner's data on every pause in typing).
export const savePortfolioDraft = (draft: Row): Promise<Row> => call('PUT', '/api/my-portfolio', draft)

// Uploads one picture (already made small). Gives back where it is stored and a link that shows it for an hour.
export const uploadPortfolioPicture = (picture: Blob): Promise<Row> => call('POST', '/api/my-portfolio/images', new File([picture], 'picture.jpg', { type: 'image/jpeg' }))

// The form is also kept on this device, so a dropped network or a closed tab loses nothing
const DRAFT_KEY = 'portfolioDraft:'
export function readDraft(user: string): Row | null {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY + user) ?? 'null')
  } catch {
    return null
  }
}
export function keepDraft(user: string, kept: Row) {
  try {
    localStorage.setItem(DRAFT_KEY + user, JSON.stringify(kept))
  } catch {
    // The device storage is full: the server copy is still saved
  }
}

// Checks the CV as it is now (with an optional job advert). It saves nothing, so it does not count as a change.
export const reviewCv = (cv: Row, advert: string): Promise<Row> => call('POST', '/api/cv/review', { cv, advert })

// Asks the Guide (Ask Steppy) and shows the answer while it is being written: onText gets each new piece.
// Returns the cards of the opportunities the answer names (they come from our database).
export async function askGuide(message: string, lessonId: number | null, onText: (piece: string) => void, videoTime: number | null = null): Promise<{ reply: string; cards: Row[] }> {
  if (!navigator.onLine) throw new Error("You're offline right now. Connect to the internet to ask Steppy.")
  const { reply, cards } = await readStream('/api/guide/stream', { message, lesson_id: lessonId, video_time: videoTime }, onText)
  if (!reply.trim()) throw new Error("Steppy didn't get an answer. Try asking again.")
  return { reply: reply.trim(), cards }
}

// Sends a voice note to our backend and gets back the words in it. The key for the speech service stays on the backend.
export async function transcribeVoice(audio: Blob): Promise<string> {
  if (!navigator.onLine) throw new Error("You're offline right now. Connect to send your voice note, or type later.")
  const result = await call('POST', '/api/guide/transcribe', new File([audio], 'voice-note', { type: audio.type }))
  return result.text
}

// Asks the Project Coach and shows the answer while it is being written. An answer that did not arrive whole is an error.
export async function askCoach(projectId: string, message: string, onText: (piece: string) => void) {
  if (!navigator.onLine) throw new Error("You're offline right now. Connect to the internet to ask the coach.")
  const { reply, finished } = await readStream(`/api/projects/${projectId}/coach/stream`, { message }, onText)
  if (!finished) throw new Error(NETWORK_PROBLEM)
  changes += 1
  refreshQuietly()
  return reply
}

// Sends a question and reads the answer piece by piece. "finished" is true when the backend said the answer is complete.
async function readStream(path: string, body: unknown, onText: (piece: string) => void) {
  await tokenReady
  let response: Response
  try {
    response = await fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...viewHeaders() },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error(NETWORK_PROBLEM)
  }
  if (!response.ok || !response.body) {
    const problem = await response.json().catch(() => ({}))
    throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Hmm, something went wrong. Try again in a moment.')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let reply = ''
  let cards: Row[] = []
  let finished = false
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({ done: true, value: undefined }))
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() ?? ''
    for (const line of events) {
      if (!line.startsWith('data: ')) continue
      const event = JSON.parse(line.slice(6))
      if (event.error) throw new Error(event.error)
      if (event.t) {
        reply += event.t
        onText(event.t)
      }
      if (event.done) {
        finished = true
        cards = event.cards ?? []
      }
    }
  }
  return { reply, cards, finished }
}

// ---------- Ask Steppy about a moment of the video ----------

// The lesson page and the Ask Steppy panel live far apart, so they talk with two small page events:
// "ask" (the learner pressed the button next to the video) and "jump" (the learner pressed "Jump to 3:20" in an answer).
const ASK_EVENT = 'skillstair-ask-moment'
const JUMP_EVENT = 'skillstair-jump-video'

// A time in seconds as "3:20"
export const clockOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

// The seconds in a question that starts like "About 3:20: " (null when it does not)
export function momentOf(question: string) {
  const found = /^About (\d{1,3}):(\d{2})\b/.exec(question.trim())
  return found ? Number(found[1]) * 60 + Number(found[2]) : null
}

// The lesson page asks Steppy about the moment the video is at: the panel opens with "About 3:20: " in the box
export function askAboutMoment(seconds: number) {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { text: `About ${clockOf(seconds)}: ` } }))
}

// Steppy's panel hears the button (returns a function that stops listening)
export function onAskMoment(listen: (text: string) => void) {
  const handler = (e: Event) => listen((e as CustomEvent).detail.text)
  window.addEventListener(ASK_EVENT, handler)
  return () => window.removeEventListener(ASK_EVENT, handler)
}

// An answer from Steppy asks the video to go to a time
export function jumpVideoTo(seconds: number) {
  window.dispatchEvent(new CustomEvent(JUMP_EVENT, { detail: { seconds } }))
}

// The lesson page hears the jump
export function onJumpVideo(listen: (seconds: number) => void) {
  const handler = (e: Event) => listen((e as CustomEvent).detail.seconds)
  window.addEventListener(JUMP_EVENT, handler)
  return () => window.removeEventListener(JUMP_EVENT, handler)
}

// ---------- Downloads for offline viewing ----------

// A downloaded lesson lives in the browser's own Cache Storage (NO file goes to the phone's Downloads folder).
// Each lesson has up to 3 entries under made-up addresses that hold the user id: /offline/<user>/<lesson>/video, /captions and /meta.
// The meta (title, size, date, practice task) is saved last, so a half-finished download never shows in the list.
const DOWNLOADS = 'skillstair-downloads-v1'
const OUT_OF_SPACE = 'Your phone is full. Delete a download or free some space, then try again.'

export type Download = { lessonId: number; title: string; module: string; position: number; quality: 'normal' | 'low'; bytes: number; savedAt: string; practiceTask: string; hasQuiz: boolean; hasCaptions: boolean; minutes: number | null }
type DownloadState = { items: Download[]; active: Map<number, number | null>; loaded: boolean } // active: lesson id -> percent (null = size unknown)

let downloadState: DownloadState = { items: [], active: new Map(), loaded: false }
const downloadControls = new Map<number, AbortController>() // lets Cancel stop a download
const downloadListeners = new Set<() => void>()

// Replaces the downloads state (a new object each time, so screens notice) and tells the screens
function setDownloadState(change: Partial<DownloadState>) {
  downloadState = { ...downloadState, ...change }
  downloadListeners.forEach((listen) => listen())
}

// The list of downloads and the ones in progress. A screen using it updates by itself.
export function useDownloads() {
  const state = useSyncExternalStore(
    (listen) => {
      downloadListeners.add(listen)
      return () => void downloadListeners.delete(listen)
    },
    () => downloadState,
  )
  useEffect(() => {
    refreshDownloads().catch(() => undefined)
  }, [])
  return state
}

// Opens the downloads box (null when this browser cannot keep downloads)
async function downloadBox() {
  return 'caches' in window ? caches.open(DOWNLOADS) : null
}

// The made-up address of one part of a downloaded lesson
const partKey = (user: string, lessonId: number, part: 'video' | 'captions' | 'meta') => `/offline/${user}/${lessonId}/${part}`

// Reads the details of every lesson downloaded by the signed-in learner on this device
export async function refreshDownloads() {
  const box = await downloadBox().catch(() => null)
  const user = userNow()
  const items: Download[] = []
  if (box && user) {
    for (const request of await box.keys()) {
      const path = new URL(request.url).pathname
      if (!path.startsWith(`/offline/${user}/`) || !path.endsWith('/meta')) continue
      const saved = await box.match(request)
      if (saved) items.push(await saved.json().catch(() => null))
    }
  }
  setDownloadState({ items: items.filter(Boolean).sort((a, b) => b.savedAt.localeCompare(a.savedAt)), loaded: true })
}

// Updates the progress of one download (the screens only hear about a whole-percent change)
function setProgress(lessonId: number, percent: number | null) {
  if (downloadState.active.get(lessonId) === percent && downloadState.active.has(lessonId)) return
  setDownloadState({ active: new Map(downloadState.active).set(lessonId, percent) })
}

// Downloads a lesson (its video in the chosen quality, its captions and its practice task) into this browser. Gives "done" or "cancelled".
// Throws a friendly message when it fails. The video is read piece by piece, so the progress circle can move.
export async function downloadLesson(lesson: Row, videoUrl: string, quality: 'normal' | 'low') {
  const id = lesson.id as number
  const user = userNow()
  const box = await downloadBox().catch(() => null)
  if (!user) throw new Error('Sign in first, then you can download lessons.')
  if (!box) throw new Error("This browser can't save lessons for offline. Try another browser.")
  if (!navigator.onLine) throw new Error("You're offline right now. Connect to the internet to download.")
  if (downloadControls.has(id)) return 'cancelled'
  const control = new AbortController()
  downloadControls.set(id, control)
  setProgress(id, 0)
  // Ask the browser to keep the downloads (so they are not cleared when space runs low). A "no" changes nothing.
  Promise.resolve(navigator.storage?.persist?.()).catch(() => undefined)
  try {
    const response = await fetch(videoUrl, { signal: control.signal })
    if (!response.ok || !response.body) throw new Error('bad answer')
    const total = Number(response.headers.get('content-length')) || 0
    const reader = response.body.getReader()
    const pieces: BlobPart[] = []
    let got = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      pieces.push(value as BlobPart)
      got += value.length
      setProgress(id, total ? Math.min(99, Math.floor((got * 100) / total)) : null)
    }
    const video = new Blob(pieces, { type: 'video/mp4' })
    // The captions come too (a problem with them never stops the video from being saved)
    let captions = ''
    if (lesson.captions_url) {
      try {
        const reply = await fetch(lesson.captions_url, { signal: control.signal })
        if (reply.ok) captions = await reply.text()
      } catch {
        if (control.signal.aborted) throw new Error('cancelled')
      }
    }
    await box.put(partKey(user, id, 'video'), new Response(video, { headers: { 'Content-Type': 'video/mp4' } }))
    if (captions) await box.put(partKey(user, id, 'captions'), new Response(captions, { headers: { 'Content-Type': 'text/vtt' } }))
    const meta: Download = {
      lessonId: id, title: lesson.title, module: lesson.module, position: lesson.position, quality, bytes: video.size + new Blob([captions]).size,
      savedAt: new Date().toISOString(), practiceTask: lesson.practice_task ?? '', hasQuiz: (lesson.questions ?? []).length > 0, hasCaptions: Boolean(captions), minutes: lesson.duration_min ?? null,
    }
    await box.put(partKey(user, id, 'meta'), new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }))
    return 'done'
  } catch (err) {
    // Take away anything half-saved
    await Promise.all((['video', 'captions', 'meta'] as const).map((part) => box.delete(partKey(user, id, part)))).catch(() => undefined)
    if (control.signal.aborted) return 'cancelled'
    if (err instanceof DOMException && err.name === 'QuotaExceededError') throw new Error(OUT_OF_SPACE)
    throw new Error("Hmm, that download didn't finish. Check your connection and try again.")
  } finally {
    downloadControls.delete(id)
    const active = new Map(downloadState.active)
    active.delete(id)
    setDownloadState({ active })
    await refreshDownloads()
  }
}

// Stops a download that is in progress
export function cancelDownload(lessonId: number) {
  downloadControls.get(lessonId)?.abort()
}

// Deletes one downloaded lesson from this device
export async function deleteDownload(lessonId: number) {
  const box = await downloadBox()
  const user = userNow()
  await Promise.all((['video', 'captions', 'meta'] as const).map((part) => box?.delete(partKey(user, lessonId, part))))
  await refreshDownloads()
}

// Deletes every download of this learner from this device (all lessons, or just those of one user id)
export async function deleteAllDownloads(user = userNow()) {
  const box = await downloadBox()
  if (box && user) for (const request of await box.keys()) if (new URL(request.url).pathname.startsWith(`/offline/${user}/`)) await box.delete(request)
  await refreshDownloads()
}

// Gets a downloaded lesson ready to play: the video (and captions) as temporary addresses inside this page. Call close() when done.
export async function openDownload(lessonId: number) {
  const box = await downloadBox()
  const user = userNow()
  const video = await box?.match(partKey(user, lessonId, 'video'))
  if (!video) throw new Error("This lesson isn't saved on your device any more. Download it again.")
  const captions = await box?.match(partKey(user, lessonId, 'captions'))
  const videoUrl = URL.createObjectURL(await video.blob())
  const captionsUrl = captions ? URL.createObjectURL(new Blob([await captions.text()], { type: 'text/vtt' })) : ''
  return { videoUrl, captionsUrl, close: () => [videoUrl, captionsUrl].forEach((url) => url && URL.revokeObjectURL(url)) }
}

// How much space the browser says is used and free (null when it does not say), and whether it promised to keep the downloads
export async function storageInfo() {
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined)
  const kept = await navigator.storage?.persisted?.().catch(() => undefined)
  return { used: estimate?.usage ?? null, free: estimate?.quota != null && estimate.usage != null ? estimate.quota - estimate.usage : null, kept: kept ?? null }
}

// A size in words: "24.3 MB"
export const sizeInWords = (bytes: number) =>
  bytes >= 1_000_000_000 ? `${(bytes / 1_000_000_000).toFixed(1)} GB` : bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`

// Lessons watched to the end in the offline player: id -> "pending" (a lesson with no quick check: its progress still has to be sent) or "kept".
// It is kept on this device, so the quick check of a lesson you watched offline opens as soon as you are back online.
function readWatched(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(`watched-${userNow()}`) ?? '{}')
  } catch {
    return {}
  }
}
export const wasWatched = (lessonId: number) => String(lessonId) in readWatched()

// Writes down that a lesson was watched to the end, and sends the progress when there is internet
export function markWatched(lessonId: number, hasQuiz: boolean) {
  const watched = readWatched()
  if (!(String(lessonId) in watched)) localStorage.setItem(`watched-${userNow()}`, JSON.stringify({ ...watched, [lessonId]: hasQuiz ? 'kept' : 'pending' }))
  syncWatched().catch(() => undefined)
}

// Sends the progress of lessons watched offline (only lessons with no quick check can be finished by watching). Runs when the app opens and when the internet comes back.
export async function syncWatched() {
  const watched = readWatched()
  const waiting = Object.keys(watched).filter((id) => watched[id] === 'pending')
  if (!waiting.length || !navigator.onLine || !userNow()) return
  await tokenReady
  for (const id of waiting) {
    try {
      await send('POST', `/api/chapters/${id}/done`)
    } catch (err) {
      if (isNetworkProblem(err)) return // still no internet: try again later
    }
    // Sent, or the server said it cannot be counted (for example the lesson is still locked): either way it is not "waiting" any more
    localStorage.setItem(`watched-${userNow()}`, JSON.stringify({ ...readWatched(), [id]: 'kept' }))
  }
}
window.addEventListener('online', () => syncWatched().catch(() => undefined))

// true while the device has internet (the page updates when it changes)
export function useOnline() {
  return useSyncExternalStore(
    (listen) => {
      window.addEventListener('online', listen)
      window.addEventListener('offline', listen)
      return () => {
        window.removeEventListener('online', listen)
        window.removeEventListener('offline', listen)
      }
    },
    () => navigator.onLine,
  )
}

// A new release of the app takes over by itself (see public/sw.js). Pages already open keep working; this remembers that one is ready, so the screen can say
// "New version ready. Refresh". The next time the page is opened (or reloaded) it is the new release anyway.
let releaseReady = false
const updateListeners = new Set<() => void>()

// Remembers that a new release is ready and tells the screen
function updateReady() {
  releaseReady = true
  updateListeners.forEach((listen) => listen())
}

// true when a new release of the app is ready ("New version ready. Refresh")
export function useUpdateAvailable() {
  return useSyncExternalStore(
    (listen) => {
      updateListeners.add(listen)
      return () => void updateListeners.delete(listen)
    },
    () => releaseReady,
  )
}

// Asks the internet for the newest page and compares its main code file with the one this page runs on. Only a different one means "a new release is ready"
// (a page that was opened after the release is already the new one and says nothing).
async function checkRelease() {
  const reply = await fetch('/', { cache: 'no-cache' })
  const mine = document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src')
  if (reply.ok && mine && !(await reply.text()).includes(mine)) updateReady()
}

// The "Refresh" button: the new release is already working, so reloading the page is all it takes
export function applyUpdate() {
  window.location.reload()
}

// Starts the service worker (public/sw.js) that keeps the app's own files, so the app opens at once and with no internet.
// A little later it tells the worker which files this page used (including every screen's code), so it keeps them all.
// A new release of the worker takes over by itself; when that happens while the app is open, the learner is told (see useUpdateAvailable).
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // A worker that takes over a page that already had one means a new release (a first-ever install has no worker before it, so it says nothing)
  let hadWorker = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadWorker) checkRelease().catch(() => undefined)
    hadWorker = true
  })
  window.addEventListener('load', () => {
    navigator.serviceWorker
      // updateViaCache none: the browser never uses its own copy of sw.js when it looks for a new release
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        // A long-open app looks for a new release when it is opened again
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && registration.update().catch(() => undefined))
        return navigator.serviceWorker.ready
      })
      .then((worker) => {
        window.setTimeout(() => {
          const files = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((url) => new URL(url).origin === location.origin && !new URL(url).pathname.startsWith('/api/'))
          worker.active?.postMessage({ type: 'keep', urls: [`${location.origin}/`, ...files] })
        }, 2500)
      })
      .catch(() => undefined)
  })
}

// On a phone the keyboard covers the lower part of the screen. When a field gets the focus, wait for the keyboard to open, and if the field is now hidden
// (or too close to the bottom edge) scroll it to the middle of what is still visible, so the field and the button under it can always be reached.
export function keepFieldInView() {
  document.addEventListener('focusin', (event) => {
    const field = event.target
    if (!(field instanceof HTMLElement) || !field.matches('input, textarea, select')) return
    window.setTimeout(() => {
      const visibleHeight = window.visualViewport?.height ?? window.innerHeight
      const box = field.getBoundingClientRect()
      if (box.bottom < visibleHeight - 80 && box.top >= 0) return
      field.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }, 350)
  })
}

// ---------- The memory: every answer from the backend is kept here, so a screen you have seen opens at once ----------

type Saved = { data: Row; at: number; early?: boolean } // early: built from the public course file, not yet from the backend
const memory = new Map<string, Saved>() // path -> the last answer and when it came
const running = new Map<string, Promise<Row>>() // paths being loaded right now (so two screens share one request)
const listeners = new Set<() => void>()
let changes = 0 // goes up when something was saved, so an older answer still on its way is thrown away
const FRESH_MS = 5000 // an answer younger than this is used as it is, with no new request

// Tells every screen that is watching the memory that something changed
function tell() {
  listeners.forEach((listener) => listener())
}

// Lets a screen watch the memory (used by useGet)
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Puts an answer into the memory
function put(path: string, data: Row) {
  memory.set(path, { data, at: Date.now() })
  tell()
}

// Forgets everything (used when another person signs in or out)
export function clearCache() {
  memory.clear()
  running.clear()
  changes += 1
  tell()
}

// Loads a path into the memory. Returns the answer. A fresh answer is not asked for again, and two calls at once share one request.
export function load(path: string, force = false): Promise<Row> {
  const already = running.get(path)
  if (already) return already
  const saved = memory.get(path)
  if (saved && !force && Date.now() - saved.at < FRESH_MS) return Promise.resolve(saved.data)
  const startedAt = changes
  const request: Promise<Row> = get(path).then(
    (data) => {
      running.delete(path)
      // Something was saved while we waited, so this answer may be old: ask again
      if (changes !== startedAt) return load(path, true)
      put(path, data)
      return data
    },
    (error) => {
      running.delete(path)
      throw error
    },
  )
  running.set(path, request)
  return request
}

// Loads a path in the background, before the learner needs it. Errors are ignored here: the screen shows them if it still fails.
export function prefetch(path: string) {
  load(path).catch(() => undefined)
}

// Changes every remembered answer whose path starts with `start` (for example all the lessons)
export function changeAll(start: string, edit: (data: Row) => Row) {
  for (const [path, saved] of memory) if (path.startsWith(start)) memory.set(path, { data: edit(saved.data), at: saved.at })
  tell()
}

// Takes a copy of the memory, so an instant update can be undone if the server says no
export function snapshot() {
  changes += 1
  return new Map(memory)
}

// Puts a copy of the memory back (the undo)
export function restore(copy: Map<string, Saved>) {
  memory.clear()
  copy.forEach((saved, path) => memory.set(path, saved))
  changes += 1
  tell()
}

// The screens whose numbers change when the learner saves something
const mainPaths = ['/api/me', '/api/learn', '/api/projects', '/api/certificate', '/api/portfolio', '/api/opportunities?limit=3']

// After something was saved: refresh the main screens quietly, and mark every other remembered answer as old
// (it is shown at once next time, then checked again in the background)
function refreshQuietly() {
  for (const [path, saved] of memory) {
    saved.at = 0
    if (mainPaths.includes(path)) load(path, true).catch(() => undefined)
  }
}

// ---------- The public course file (/course.json) ----------

// The lessons, video links, practice tasks and quiz questions (without the right answers) are the same for everybody, so they live in ONE file that the
// website's own CDN serves (fast, close to the learner, no backend needed). The backend only answers personal things (progress, locks, quiz results).
// seed.py writes the file. If it is missing or broken, nothing breaks: screens just wait for the backend as before.
let courseFile: Row | null = null

// Loads /course.json once (the service worker keeps a copy, so it is there at once on the next visit)
function loadCourse() {
  if (courseFile) return
  fetch('/course.json')
    .then((reply) => (reply.ok && (reply.headers.get('content-type') ?? '').includes('json') ? reply.json() : null))
    .then((file) => {
      if (file?.tracks) {
        courseFile = file
        tell()
      }
    })
    .catch(() => undefined)
}
// Everyone's lessons are loaded as soon as we know somebody is signed in
tokenReady.then(() => userNow() && loadCourse()).catch(() => undefined)

// Sounds are OFF until the learner turns them on in Settings (the choice is kept on this device, localStorage key "sound")
export function soundIsOn() {
  return localStorage.getItem('sound') === '1'
}

// Plays a soft two-note chime when sounds are on (never with "reduce motion"). The notes are made by the browser itself (Web Audio), so there are no sound files.
// A bigger chime (three notes going up) is used for finishing a whole module.
export function playChime(big = false) {
  if (!soundIsOn() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  try {
    const context = new AudioContext()
    const notes = big ? [523, 659, 784] : [659, 880]
    notes.forEach((pitch, i) => {
      const tone = context.createOscillator()
      const volume = context.createGain()
      const start = context.currentTime + i * 0.14
      tone.type = 'sine'
      tone.frequency.value = pitch
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(0.12, start + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.45)
      tone.connect(volume).connect(context.destination)
      tone.start(start)
      tone.stop(start + 0.5)
    })
    window.setTimeout(() => context.close(), 1200)
  } catch {
    // A browser that cannot play sound simply stays quiet
  }
}

// A new random number that decides the order of a quiz. Every device picks its own, and picks a new one for every try.
export function newSeed() {
  return 1 + Math.floor(Math.random() * 2147483645)
}

// Mixes the questions of a quiz, and the options inside each question. The same seed always gives the same order, so nothing moves while the learner is answering.
// The options themselves stay where they are: `order` says which one to show first, second, third... (for example [2, 0, 1]).
// So the learner's answer is still the option's ORIGINAL number, which is what the backend marks.
export function shuffleQuiz(questions: Row[], seed: number): Row[] {
  let dice = seed
  // Goes from the last place to the first and swaps each one with a random place before it (or itself)
  function mix<T>(list: T[]): T[] {
    const mixed = [...list]
    for (let last = mixed.length - 1; last > 0; last--) {
      dice = (dice * 16807) % 2147483647 // the next "random" number made from the one before
      const other = dice % (last + 1)
      const kept = mixed[last]
      mixed[last] = mixed[other]
      mixed[other] = kept
    }
    return mixed
  }
  return mix(questions).map((q) => ({ ...q, order: mix(q.options.map((_: string, i: number) => i)) }))
}

// A quick check shows this many questions (the same number as QUICK_CHECK_SIZE in the backend). A lesson may have more.
export const QUICK_CHECK_SIZE = 3

// Keeps only the answers to the questions on the screen (the list can change while the page is open, for example when new questions were added)
export function answersTo(questions: Row[], answers: Record<number, number>): Record<number, number> {
  return Object.fromEntries(questions.filter((q) => q.id in answers).map((q) => [q.id, answers[q.id]]))
}

// The public course file for the first page (no login needed): lessons, quiz questions (without answers), practice tasks and project titles. Null until it has loaded (or if it cannot).
export function usePublicCourse() {
  return useCourse().file
}

// The same file, for a screen that also needs to know when it could not be loaded (failed) and to try again (retry)
export function useCourse() {
  const [file, setFile] = useState<Row | null>(courseFile)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (courseFile) return
    fetch('/course.json')
      .then((reply) => (reply.ok && (reply.headers.get('content-type') ?? '').includes('json') ? reply.json() : null))
      .then((loaded) => (loaded?.tracks ? setFile(loaded) : setFailed(true)))
      .catch(() => setFailed(true))
  }, [tries])
  // Asks for the file once more
  function retry() {
    setFailed(false)
    setTries(tries + 1)
  }
  return { file, failed, retry }
}

const placeholders = new Map<string, { learn: Row; course: Row; value: Saved | null }>() // path -> the last placeholder (so the same object comes back until something changes)

// A lesson page the learner may open, built from the course file + the learning path in the memory, so it shows while the backend is still answering.
// It is flagged pending: the personal parts (quiz results, saving) wait for the real answer. Null when we are not sure (a locked or finished lesson, or no course file).
function placeholderFor(path: string): Saved | null {
  const found = /^\/api\/chapters\/(\d+)$/.exec(path)
  const learn = memory.get('/api/learn')?.data
  if (!found || !courseFile || !learn?.steps) return null
  const old = placeholders.get(path)
  if (old && old.learn === learn && old.course === courseFile) return old.value
  const id = Number(found[1])
  const lessons: Row[] = courseFile.tracks.find((t: Row) => t.id === learn.track?.id)?.lessons ?? []
  const index = lessons.findIndex((l) => l.id === id)
  const quizSize = Math.min(QUICK_CHECK_SIZE, lessons[index]?.questions.length ?? 0)
  const modules: Row[] = learn.steps.filter((step: Row) => step.kind === 'module')
  const mine = modules.flatMap((step) => step.chapters).find((c: Row) => c.id === id)
  let value: Saved | null = null
  if (index >= 0 && mine?.open && !mine.done) {
    const lesson = lessons[index]
    const stateOf = (c: Row) => (c.done ? 'done' : c.open ? 'open' : 'locked')
    const data = {
      id, code: lesson.code, title: lesson.title, module_number: mine.module_number, lesson_number: mine.lesson_number, course: learn.track.title, module: lesson.module, position: lesson.position, total: learn.total,
      video_url: lesson.video_url, video_url_low: lesson.video_url_low, captions_url: lesson.captions_url, hls_url: lesson.hls_url ?? '', chapters: lesson.chapters ?? [], duration_min: lesson.duration_min, practice_task: lesson.practice_task,
      done: false, pending: true,
      questions: lesson.questions.map((q: Row) => ({ ...q, chosen: null, correct_index: null, explanation: null })),
      quiz: { need: Math.ceil((quizSize * 2) / 3), right: null, total: quizSize },
      next_id: lessons[index + 1]?.id ?? null, previous_id: lessons[index - 1]?.id ?? null,
      outline: {
        done: learn.done, total: learn.total, percent: learn.percent,
        modules: modules.map((step) => ({
          title: step.title, done: step.done, complete: step.done === step.total,
          lessons: step.chapters.map((c: Row) => ({ id: c.id, title: c.title, position: c.position, module_number: c.module_number, lesson_number: c.lesson_number, minutes: c.duration_min, ready: c.ready, has_quiz: (lessons.find((l) => l.id === c.id)?.questions.length ?? 0) > 0, state: stateOf(c) })),
        })),
      },
    }
    value = { data, at: 0, early: true }
  }
  placeholders.set(path, { learn, course: courseFile, value })
  return value
}

// ---------- Getting ready before a click ----------

// The data each screen needs, by its address
function dataFor(to: string): string[] {
  const part = to.split('/')
  if (to === '/home') return ['/api/me', '/api/learn', '/api/projects', '/api/opportunities?limit=3']
  if (to === '/learn') return ['/api/learn']
  if (to === '/track') return ['/api/tracks', '/api/me', '/api/learn']
  if (to === '/build') return ['/api/projects', '/api/me']
  if (to === '/guide') return ['/api/guide', '/api/me']
  if (to === '/opportunities') return ['/api/opportunities?search=&type=&remote=false&closing_soon=false']
  if (to === '/certificate') return ['/api/certificate']
  if (to === '/portfolio') return ['/api/portfolio']
  if (to === '/profile') return ['/api/me', '/api/tracks']
  if (part[1] === 'lesson' && part[2]) return [`/api/chapters/${part[2]}`, '/api/learn', '/api/me']
  if (part[1] === 'project' && part[2]) return [`/api/projects/${part[2]}`]
  if (part[1] === 'opportunities' && part[2]) return [`/api/opportunities/${part[2]}`, '/api/tracks']
  return []
}

// The code of each screen is loaded in pieces. App.tsx tells us here how to load the piece for an address.
let loadScreen: (to: string) => void = () => undefined
export function setScreenLoader(loader: (to: string) => void) {
  loadScreen = loader
}

// Gets a screen ready (its code and its data) when a link is hovered, touched or focused, before it is clicked
export function warm(to: string) {
  loadScreen(to)
  dataFor(to).forEach(prefetch)
}

// Props for a link: get the screen ready as soon as the pointer, a finger or the keyboard reaches it (before the click)
export function hot(to: string) {
  const ready = () => warm(to)
  return { onPointerEnter: ready, onFocus: ready, onTouchStart: ready }
}

// The four answers the Home screen needs
const homePaths = ['/api/me', '/api/learn', '/api/projects', '/api/opportunities?limit=3']

// When Home opens: ONE request brings the four Home answers (and the next lesson) into the memory.
// It must run before the screen asks for its own data, so the screens share this one request.
export function warmUp() {
  const needed = homePaths.filter((path) => !memory.has(path) && !running.has(path))
  if (needed.length < 2) return
  const startedAt = changes
  const request = get('/api/bootstrap')
  for (const path of needed) {
    running.set(
      path,
      request.then(
        (answers) => {
          running.delete(path)
          if (changes !== startedAt) return load(path, true)
          put(path, answers[path])
          return answers[path]
        },
        // The big request failed: ask for this one on its own
        () => {
          running.delete(path)
          return load(path, true)
        },
      ),
    )
  }
  // The next lesson comes in the same answer, so opening it is instant
  request.then((answers) => {
    if (changes !== startedAt) return
    for (const path of Object.keys(answers)) if (!homePaths.includes(path) && !memory.has(path)) put(path, answers[path])
  }, () => undefined)
}

// The first page: as soon as we know the learner is signed in, start asking for the data of the address that was opened, while its code is still arriving
// (the code is started in App.tsx). So the code and the data travel at the same time instead of one after the other.
tokenReady
  .then(() => {
    if (!userNow()) return
    if (window.location.pathname === '/home') warmUp()
    else dataFor(window.location.pathname).forEach(prefetch)
  })
  .catch(() => undefined)

// ---------- The name on the browser tab ----------

// Shows "Name · Skillstair" on the browser tab while a screen is open (an empty name changes nothing)
export function useTitle(name: string) {
  useEffect(() => {
    if (name) document.title = `${name} · Skillstair`
  }, [name])
}

// ---------- Screens ask for data here ----------

// Loads data when a screen opens. It shows what is in the memory at once and checks for news in the background.
// Pass null to wait. With keepPrevious, the last answer stays on screen while the next one loads (used when switching lessons).
export function useGet(path: string | null, keepPrevious = false) {
  // What is remembered for this path, or (for a lesson not seen yet) a lesson built from the public course file
  const found = useSyncExternalStore(subscribe, () => (path ? (memory.get(path) ?? placeholderFor(path) ?? undefined) : undefined))
  const early = Boolean(found?.early)
  const saved = early ? undefined : found
  const [failure, setFailure] = useState({ path: '', message: '' })
  // The last answer we had, kept for keepPrevious (updating state while rendering is the allowed way to do this)
  const [last, setLast] = useState<Row | null>(null)
  if (saved && saved.data !== last) setLast(saved.data)

  useEffect(() => {
    if (!path) return
    load(path).catch((e) => setFailure({ path, message: e.message }))
  }, [path])

  const data = saved?.data ?? found?.data ?? (keepPrevious ? last : null)
  // An error only matters when there is nothing to show (a failed quiet refresh keeps the old data on screen)
  const error = !saved && failure.path === path ? failure.message : ''
  return {
    data,
    error,
    switching: !found && Boolean(path) && data !== null && !error,
    reload: () => (path ? load(path, true).catch(() => undefined) : Promise.resolve()),
  }
}

// ---------- Profile: saving details and the photo ----------

// Who is signed in: the user id and the sign-in email (they come from the login, not from our database)
export async function whoAmI() {
  const session = await getSession()
  return { id: session?.user.id ?? '', email: session?.user.email ?? '' }
}

// Saves a change to my profile. The screen shows it at once; if the server says no, the old values come back and the error is thrown.
export async function saveProfile(change: Row) {
  const mine: Row = memory.get('/api/me')?.data ?? {}
  const before = Object.fromEntries(Object.keys(change).map((key) => [key, mine[key]]))
  changeAll('/api/me', (data) => ({ ...data, ...change }))
  try {
    await send('PUT', '/api/me', change)
  } catch (err) {
    changeAll('/api/me', (data) => ({ ...data, ...before }))
    throw err
  }
}

const PHOTOS = 'avatars' // the Supabase Storage bucket for profile photos
const PHOTO_FAILED = "We couldn't save your photo, so nothing changed. Try again?"

// Photos are kept in Supabase Storage. These two calls do what supabase-js did: upload one file (as a form, with a one year cache time), delete files by name.
async function storageCall(method: 'POST' | 'DELETE', path: string, body: FormData | string) {
  const session = await getSession()
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, Authorization: `Bearer ${session?.access_token ?? SUPABASE_KEY}` }
  if (method === 'POST') headers['x-upsert'] = 'false'
  else headers['Content-Type'] = 'application/json'
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${path}`, { method, headers, body })
  if (!response.ok) throw new Error('storage problem')
}
const uploadPhoto = (name: string, photo: Blob) => {
  const form = new FormData()
  form.append('cacheControl', '31536000')
  form.append('', photo)
  return storageCall('POST', `${PHOTOS}/${name}`, form)
}
const deletePhoto = (name: string) => storageCall('DELETE', PHOTOS, JSON.stringify({ prefixes: [name] }))
// The public address of a stored photo
const photoAddress = (name: string) => `${SUPABASE_URL}/storage/v1/object/public/${PHOTOS}/${name}`

// The file name of a stored photo, from its public address (the part after ".../avatars/")
const photoName = (url: string) => url.split(`/object/public/${PHOTOS}/`)[1] ?? ''

// Uploads a new profile photo (already small) to my own folder, saves its address in my profile, then deletes the old photo.
// If anything fails, the old photo stays and an error is thrown.
export async function savePhoto(photo: Blob, oldUrl: string) {
  const { id } = await whoAmI()
  if (!id) throw new Error('Your sign-in ran out. Please sign in again.')
  const name = `${id}/photo-${Date.now()}.${photo.type === 'image/webp' ? 'webp' : 'jpg'}`
  try {
    await uploadPhoto(name, photo)
    try {
      await saveProfile({ avatar_url: photoAddress(name) })
    } catch (err) {
      await deletePhoto(name)
      throw err
    }
  } catch {
    throw new Error(PHOTO_FAILED)
  }
  if (photoName(oldUrl)) await deletePhoto(photoName(oldUrl)).catch(() => undefined)
}

// Goes back to initials: clears the address in my profile, then deletes the stored file
export async function removePhoto(oldUrl: string) {
  try {
    await saveProfile({ avatar_url: '' })
  } catch {
    throw new Error("We couldn't remove your photo. Try again?")
  }
  if (photoName(oldUrl)) await deletePhoto(photoName(oldUrl)).catch(() => undefined)
}

// ---------- Choices shared by sign-up, Settings and the Profile page ----------

// The goals a learner can tap. These exact words are saved in the profile, so the sign-up questions, Settings and the Profile page always agree.
export const goalChoices = ['Get a job', 'Get an internship', 'Freelance', 'Just learning']
// The study hours a learner can tap (10 means "10 or more")
export const hourChoices = [2, 5, 10]
// Which hours button matches a saved number (older saved numbers, like 4 or 15, land on the nearest button)
export const hoursButton = (hours: number | null) => (!hours ? null : hours <= 3 ? 2 : hours <= 7 ? 5 : 10)

// A short message that shows for a moment: "Saved" for 2 seconds, or a "Couldn't save" message for 5.
// Use: const [toast, showToast] = useToast(), then showToast({ ok: true, text: 'Saved' }) and <Toast toast={toast} />
export function useToast() {
  const [toast, show] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => show(null), toast.ok ? 2000 : 5000)
    return () => clearTimeout(timer)
  }, [toast])
  return [toast, show] as const
}

// ---------- Web Vitals (how fast the app felt to real learners) ----------

// PostHog and Sentry are not set up, so nothing is sent anywhere. While you work on your computer (npm run dev), the three numbers that matter are written in
// the browser console, one line for each screen you leave: LCP (how soon the main content showed, aim for under 2.5 s), INP (how fast it reacted to taps, under 200 ms)
// and CLS (how much the page jumped, under 0.1). No personal data is ever in them, only the screen address (/lesson/3 is written as /lesson/:id).
// Later, when PostHog or Sentry is set up, send the same line from sendVitals() below.
const vitals = { lcp: 0, inp: 0, cls: 0 }
let vitalsScreen = ''

// Writes one line for the screen being left, then the numbers start again for the next screen
function sendVitals() {
  const name = vitalsScreen.replace(/\/\d+/g, '/:id')
  console.info(`[web-vitals] ${name}  LCP ${Math.round(vitals.lcp)} ms  INP ${Math.round(vitals.inp)} ms  CLS ${vitals.cls.toFixed(3)}`)
  vitals.inp = 0
  vitals.cls = 0
}

// App.tsx tells us when the learner moves to another screen
export function screenChanged(path: string) {
  if (!import.meta.env.DEV) return
  if (vitalsScreen && path !== vitalsScreen) sendVitals()
  vitalsScreen = path
}

export function watchWebVitals() {
  if (!import.meta.env.DEV || typeof PerformanceObserver === 'undefined') return
  // Starts one kind of measurement (a browser that does not know it is simply skipped)
  function watch(type: string, use: (entry: PerformanceEntry & Row) => void, extra: Row = {}) {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach((entry) => use(entry as PerformanceEntry & Row))).observe({ type, buffered: true, ...extra })
    } catch {
      // This browser cannot measure it
    }
  }
  watch('largest-contentful-paint', (entry) => (vitals.lcp = entry.startTime))
  watch('layout-shift', (entry) => !entry.hadRecentInput && (vitals.cls += entry.value))
  watch('event', (entry) => (vitals.inp = Math.max(vitals.inp, entry.duration)), { durationThreshold: 40 })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && sendVitals())
}
