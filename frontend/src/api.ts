import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { demoData } from './sampleData'

// Server answers are plain objects, so we keep their type simple
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>

// Live site: /api is forwarded to the backend by vercel.json. Local work: VITE_API_URL.
const API = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL ?? 'http://localhost:8000')
const supabase = createClient(import.meta.env.VITE_SUPABASE_URL || 'http://localhost', import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing')

// ---------- Demo mode (sample data, nothing is saved) ----------

export const isDemo = () => sessionStorage.getItem('demo') === '1'
export const startDemo = () => sessionStorage.setItem('demo', '1')
export const endDemo = () => sessionStorage.removeItem('demo')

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
  endDemo()
  const { data } = await auth(supabase.auth.signUp({ email, password, options: { data: { full_name: name } } }))
  return Boolean(data.session)
}

export async function signIn(email: string, password: string) {
  endDemo()
  await auth(supabase.auth.signInWithPassword({ email, password }))
}

export async function signOut() {
  endDemo()
  await supabase.auth.signOut()
}

// Sends the "reset your password" email
export async function resetPassword(email: string) {
  await auth(supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/signup` }))
}

// Saves a new password (after the learner opened the reset email)
export async function setNewPassword(password: string) {
  await auth(supabase.auth.updateUser({ password }))
}

// true = signed in, false = signed out, null = still checking
export function useLoggedIn() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLoggedIn(Boolean(data.session)))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setLoggedIn(Boolean(session)))
    return () => data.subscription.unsubscribe()
  }, [])
  return loggedIn
}

// ---------- Our backend ----------

// Calls the backend with the login token. In demo mode it only reads sample data.
async function call(method: string, path: string, body?: unknown) {
  if (isDemo()) {
    if (method !== 'GET') throw new Error('This is a demo, so nothing is saved. Create an account to save your work.')
    return demoData(path)
  }
  const token = (await supabase.auth.getSession()).data.session?.access_token
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  const raw = body instanceof File
  if (body && !raw) headers['Content-Type'] = 'application/json'
  if (raw) headers['Content-Type'] = body.type
  let response: Response
  try {
    response = await fetch(API + path, { method, headers, body: raw ? body : body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('We could not reach the server. Check your internet and try again.')
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}))
    throw new Error(typeof problem.detail === 'string' ? problem.detail : 'Something went wrong. Please try again.')
  }
  return response.json()
}

export const get = (path: string) => call('GET', path)
export const send = (method: string, path: string, body?: unknown) => call(method, path, body)

// Loads data from the backend when a screen opens. Pass null to wait.
export function useGet(path: string | null) {
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!path) return
    let stale = false
    get(path)
      .then((result) => !stale && (setData(result), setError('')))
      .catch((e) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [path, count])
  return { data, error, reload: () => setCount(count + 1) }
}
