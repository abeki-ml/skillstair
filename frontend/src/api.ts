import { createClient } from '@supabase/supabase-js'
import { useEffect, useState, useSyncExternalStore } from 'react'

// Server answers are plain objects, so we keep their type simple
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>

// Live site: /api is forwarded to the backend by vercel.json. Local work: VITE_API_URL.
const API = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL ?? 'http://localhost:8000')
const supabase = createClient(import.meta.env.VITE_SUPABASE_URL || 'http://localhost', import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing')

// XP rules: 10 XP for each finished lesson and a 50 XP bonus for each finished module. XP is worked out from real progress, never stored.
export const XP_PER_LESSON = 10
export const XP_PER_MODULE = 50
export const xpOf = (lessonsDone: number, modulesDone: number) => lessonsDone * XP_PER_LESSON + modulesDone * XP_PER_MODULE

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1220' : '#F8FAFF')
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

// ---------- Login (Supabase) ----------

// Turns Supabase error words into friendly sentences
function friendly(message: string) {
  if (message.includes('Invalid login')) return 'Wrong email or password. Please try again.'
  if (message.includes('already registered')) return 'This email already has an account. Try signing in.'
  if (message.includes('at least')) return 'Your password must have at least 8 characters.'
  if (message.includes('not confirmed')) return 'Please confirm your email first. Check your inbox.'
  if (message.includes('fetch')) return 'We could not reach the server. Check your internet and try again.'
  return 'Something went wrong. Please try again.'
}

// Runs a Supabase login action and turns its error into a friendly one
async function auth<R extends { error: { message: string } | null }>(action: Promise<R>) {
  const result = await action
  if (result.error) throw new Error(friendly(result.error.message))
  return result
}

// Creates an account. Returns true when the learner is signed in straight away.
export async function signUp(name: string, email: string, password: string) {
  clearCache()
  const { data } = await auth(supabase.auth.signUp({ email, password, options: { data: { full_name: name } } }))
  return Boolean(data.session)
}

export async function signIn(email: string, password: string) {
  clearCache()
  await auth(supabase.auth.signInWithPassword({ email, password }))
}

export async function signOut() {
  clearCache()
  localStorage.removeItem('lastUser')
  // If Supabase cannot be reached (no internet), still sign out on this device
  const { error } = await supabase.auth.signOut()
  if (error) await supabase.auth.signOut({ scope: 'local' })
}

// Sends the "reset your password" email
export async function resetPassword(email: string) {
  await auth(supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/signup` }))
}

// Saves a new password (after the learner opened the reset email)
export async function setNewPassword(password: string) {
  await auth(supabase.auth.updateUser({ password }))
}

// The login token is kept in a variable, so a request never has to wait for Supabase.
// It is filled once at the start, and updated whenever Supabase signs in, signs out or refreshes it.
let token = ''
let tokenUser = ''
const tokenReady = supabase.auth.getSession().then(({ data }) => {
  token = data.session?.access_token ?? ''
  tokenUser = data.session?.user.id ?? ''
  rememberUser(tokenUser)
  refreshDownloads().catch(() => undefined)
  syncWatched().catch(() => undefined)
})
supabase.auth.onAuthStateChange((_event, session) => {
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
const userNow = () => tokenUser || localStorage.getItem('lastUser') || ''

// true = signed in, false = signed out, null = still checking
export function useLoggedIn() {
  // With no internet and a known learner, the app opens at once (the login cannot be renewed offline, but the downloads still play)
  const [loggedIn, setLoggedIn] = useState<boolean | null>(() => (!navigator.onLine && localStorage.getItem('lastUser') ? true : null))
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLoggedIn((old) => (data.session || navigator.onLine ? Boolean(data.session) : old ?? false)))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setLoggedIn((old) => (session || navigator.onLine ? Boolean(session) : old ?? false)))
    return () => data.subscription.unsubscribe()
  }, [])
  return loggedIn
}

// ---------- Our backend ----------

const NETWORK_PROBLEM = 'We could not reach the server. Check your internet and try again.'
const OFFLINE_PROBLEM = "You're offline. Connect to the internet and try again."

// Is this error only about the internet being gone? (then the work can wait until we are back online)
export const isNetworkProblem = (error: unknown) => error instanceof Error && [NETWORK_PROBLEM, OFFLINE_PROBLEM].includes(error.message)

// "View as learner" (for admins): the profile menu switch keeps the choice on this device. While it is on, every request carries the header
// X-View-As, and the backend treats the admin like a normal learner (the lesson locks apply). It can only take power away, never add any.
export const viewingAsLearner = () => localStorage.getItem('viewAsLearner') === '1'
const viewHeaders = (): Record<string, string> => (viewingAsLearner() ? { 'X-View-As': 'learner' } : {})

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
    const problem = await response.json().catch(() => ({}))
    throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Something went wrong. Please try again.')
  }
  return response.json()
}

// Reads from the backend. send() also tells the memory that something changed.
export const get = (path: string) => call('GET', path)

// Sends a change to the backend (save, submit, mark done). When it worked, the main screens are refreshed quietly.
export async function send(method: string, path: string, body?: unknown) {
  const result = await call(method, path, body)
  changes += 1
  refreshQuietly()
  return result
}

// Asks the Guide (Ask Steppy) and shows the answer while it is being written: onText gets each new piece.
// Returns the cards of the opportunities the answer names (they come from our database).
export async function askGuide(message: string, lessonId: number | null, onText: (piece: string) => void, videoTime: number | null = null): Promise<{ reply: string; cards: Row[] }> {
  if (!navigator.onLine) throw new Error("You're offline. Connect to ask Steppy.")
  await tokenReady
  let response: Response
  try {
    response = await fetch(API + '/api/guide/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...viewHeaders() },
      body: JSON.stringify({ message, lesson_id: lessonId, video_time: videoTime }),
    })
  } catch {
    throw new Error('We could not reach the server. Check your internet and try again.')
  }
  if (!response.ok || !response.body) {
    const problem = await response.json().catch(() => ({}))
    throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Something went wrong. Please try again.')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let reply = ''
  let cards: Row[] = []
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
      if (event.done) cards = event.cards
    }
  }
  if (!reply.trim()) throw new Error('The Guide did not answer. Please try again.')
  return { reply: reply.trim(), cards }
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
const OUT_OF_SPACE = 'Your device is out of space. Delete a download or free some space, then try again.'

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
  if (!user) throw new Error('Please sign in to download lessons.')
  if (!box) throw new Error('This browser cannot keep lessons for offline use.')
  if (!navigator.onLine) throw new Error("You're offline. Connect to the internet to download.")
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
    throw new Error('We could not download the lesson. Check your internet and try again.')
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
  if (!video) throw new Error('This lesson is not saved on this device any more. Download it again.')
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

// Starts the service worker (public/sw.js) that keeps the app's own files, so the app opens with no internet.
// A little later it tells the worker which files this page used (including every screen's code), so it keeps them all.
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((worker) => {
        window.setTimeout(() => {
          const files = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((url) => new URL(url).origin !== location.origin || !new URL(url).pathname.startsWith('/api/'))
          worker.active?.postMessage({ type: 'keep', urls: [`${location.origin}/`, ...files] })
        }, 2500)
      })
      .catch(() => undefined)
  })
}

// ---------- The memory: every answer from the backend is kept here, so a screen you have seen opens at once ----------

type Saved = { data: Row; at: number }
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

// ---------- Getting ready before a click ----------

// The data each screen needs, by its address
function dataFor(to: string): string[] {
  const part = to.split('/')
  if (to === '/home') return ['/api/me', '/api/learn', '/api/projects', '/api/opportunities?limit=3']
  if (to === '/learn') return ['/api/learn']
  if (to === '/track') return ['/api/tracks']
  if (to === '/build') return ['/api/projects', '/api/me']
  if (to === '/guide') return ['/api/guide', '/api/me']
  if (to === '/opportunities') return ['/api/opportunities?search=&type=&remote=false&closing_soon=false']
  if (to === '/certificate') return ['/api/certificate']
  if (to === '/portfolio') return ['/api/portfolio']
  if (to === '/profile') return ['/api/me', '/api/tracks']
  if (part[1] === 'lesson' && part[2]) return [`/api/chapters/${part[2]}`]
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

// ---------- Screens ask for data here ----------

// Loads data when a screen opens. It shows what is in the memory at once and checks for news in the background.
// Pass null to wait. With keepPrevious, the last answer stays on screen while the next one loads (used when switching lessons).
export function useGet(path: string | null, keepPrevious = false) {
  const saved = useSyncExternalStore(subscribe, () => (path ? memory.get(path) : undefined))
  const [failure, setFailure] = useState({ path: '', message: '' })
  // The last answer we had, kept for keepPrevious (updating state while rendering is the allowed way to do this)
  const [last, setLast] = useState<Row | null>(null)
  if (saved && saved.data !== last) setLast(saved.data)

  useEffect(() => {
    if (!path) return
    load(path).catch((e) => setFailure({ path, message: e.message }))
  }, [path])

  const data = saved?.data ?? (keepPrevious ? last : null)
  // An error only matters when there is nothing to show (a failed quiet refresh keeps the old data on screen)
  const error = !saved && failure.path === path ? failure.message : ''
  return {
    data,
    error,
    switching: !saved && Boolean(path) && data !== null && !error,
    reload: () => (path ? load(path, true).catch(() => undefined) : Promise.resolve()),
  }
}

// ---------- Profile: saving details and the photo ----------

// Who is signed in: the user id and the sign-in email (they come from the login, not from our database)
export async function whoAmI() {
  const { data } = await supabase.auth.getSession()
  return { id: data.session?.user.id ?? '', email: data.session?.user.email ?? '' }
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
const PHOTO_FAILED = "We couldn't save your photo, so nothing was changed. Please try again."

// The file name of a stored photo, from its public address (the part after ".../avatars/")
const photoName = (url: string) => url.split(`/object/public/${PHOTOS}/`)[1] ?? ''

// Uploads a new profile photo (already small) to my own folder, saves its address in my profile, then deletes the old photo.
// If anything fails, the old photo stays and an error is thrown.
export async function savePhoto(photo: Blob, oldUrl: string) {
  const { id } = await whoAmI()
  if (!id) throw new Error('Please sign in again.')
  const name = `${id}/photo-${Date.now()}.${photo.type === 'image/webp' ? 'webp' : 'jpg'}`
  try {
    const { error } = await supabase.storage.from(PHOTOS).upload(name, photo, { contentType: photo.type, cacheControl: '31536000' })
    if (error) throw error
    const url = supabase.storage.from(PHOTOS).getPublicUrl(name).data.publicUrl
    try {
      await saveProfile({ avatar_url: url })
    } catch (err) {
      await supabase.storage.from(PHOTOS).remove([name])
      throw err
    }
  } catch {
    throw new Error(PHOTO_FAILED)
  }
  if (photoName(oldUrl)) await supabase.storage.from(PHOTOS).remove([photoName(oldUrl)]).catch(() => undefined)
}

// Goes back to initials: clears the address in my profile, then deletes the stored file
export async function removePhoto(oldUrl: string) {
  try {
    await saveProfile({ avatar_url: '' })
  } catch {
    throw new Error("We couldn't remove your photo. Please try again.")
  }
  if (photoName(oldUrl)) await supabase.storage.from(PHOTOS).remove([photoName(oldUrl)]).catch(() => undefined)
}

// ---------- Choices shared by sign-up, Settings and the Profile page ----------

// The goals a learner can tap. These exact words are saved in the profile, so the sign-up questions, Settings and the Profile page always agree.
export const goalChoices = ['Get a job', 'Get an internship', 'Freelance', 'Just learning']
// The study hours a learner can tap (10 means "10 or more")
export const hourChoices = [2, 5, 10]
// Which hours button matches a saved number (older saved numbers, like 4 or 15, land on the nearest button)
export const hoursButton = (hours: number | null) => (!hours ? null : hours <= 3 ? 2 : hours <= 7 ? 5 : 10)

// A short message that shows for a moment: "Saved ✓" for 2 seconds, or a "Couldn't save" message for 5.
// Use: const [toast, showToast] = useToast(), then showToast({ ok: true, text: 'Saved ✓' }) and <Toast toast={toast} />
export function useToast() {
  const [toast, show] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => show(null), toast.ok ? 2000 : 5000)
    return () => clearTimeout(timer)
  }, [toast])
  return [toast, show] as const
}
