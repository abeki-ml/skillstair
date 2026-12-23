import { Suspense, use, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { endDemo, hot, isDemo, setScreenLoader, signOut, useGet, useLoggedIn } from './api'
import Welcome from './screens/Welcome'

// Every other screen is loaded in its own piece, only when it is needed.
// The pieces are also fetched early (when the page is quiet, and when a link is hovered), so a click never waits for code.
// screenOf makes a screen from a loader. Once its code has arrived the screen shows at once. (React's own lazy() would still
// pause for a moment on the first show, which is the blank flash we do not want.)
function screenOf<P extends object = object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let Loaded: ComponentType<P> | null = null
  let loading: Promise<void> | null = null
  // Starts loading the code (only once). Marking the promise "fulfilled" lets React's use() carry on at once when the code is already here.
  function start() {
    if (!loading) {
      const request: Promise<void> = load().then(
        (module) => {
          Loaded = module.default
          Object.assign(request, { status: 'fulfilled' })
        },
        (error) => {
          loading = null // try again next time
          throw error
        },
      )
      loading = request
    }
    return loading
  }
  // The screen: shows the loaded code, or waits for it
  function Screen(props: P) {
    use(start())
    return Loaded ? <Loaded {...props} /> : null
  }
  return Object.assign(Screen, { start })
}
const SignUp = screenOf(() => import('./screens/SignUp'))
const ChooseTrack = screenOf(() => import('./screens/ChooseTrack'))
const Home = screenOf(() => import('./screens/Home'))
const Learn = screenOf(() => import('./screens/Learn'))
const Lesson = screenOf(() => import('./screens/Lesson'))
const Build = screenOf(() => import('./screens/Build'))
const Project = screenOf(() => import('./screens/Project'))
const Opportunities = screenOf(() => import('./screens/Opportunities'))
const OpportunityDetail = screenOf(() => import('./screens/OpportunityDetail'))
const Guide = screenOf(() => import('./screens/Guide'))
const GuidePanel = screenOf<{ onClose: () => void; lessonId: number | null }>(() => import('./screens/Guide').then((module) => ({ default: module.GuidePanel })))
const Certificate = screenOf(() => import('./screens/Certificate'))
const Portfolio = screenOf(() => import('./screens/Portfolio'))
const Admin = screenOf(() => import('./screens/Admin'))
const pieces = { signup: SignUp, track: ChooseTrack, home: Home, learn: Learn, lesson: Lesson, build: Build, project: Project, opportunities: Opportunities, opportunity: OpportunityDetail, guide: Guide, panel: GuidePanel, certificate: Certificate, portfolio: Portfolio, admin: Admin }

// Starts loading the code of the screen at this address
function loadPiece(to: string) {
  const part = to.split('/')
  const name = part[1] === 'verify' ? 'certificate' : part[1] === 'opportunities' && part[2] ? 'opportunity' : part[1]
  if (name in pieces) pieces[name as keyof typeof pieces].start().catch(() => undefined)
}
setScreenLoader(loadPiece)

// The five main places. "tab" is the short name shown on the phone.
const tabs = [
  { to: '/home', label: 'Home', tab: 'Home', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { to: '/learn', label: 'Learn', tab: 'Learn', icon: 'M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z' },
  { to: '/build', label: 'Build', tab: 'Build', icon: 'm12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5' },
  { to: '/opportunities', label: 'Opportunities', tab: 'Jobs', icon: 'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' },
  { to: '/guide', label: 'Guide', tab: 'Guide', icon: 'M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z' },
]

// Screens that have no sidebar and no tab bar
const bareScreens = ['/', '/signup', '/track', '/admin']

// Screens that scroll as a whole page (no sidebar or bars to keep still). Every other screen is a fixed frame
// (sidebar, top bar, tab bar) with one scrolling area marked data-scroll in the middle.
const pageScroll = (path: string) => ['/', '/signup', '/track'].includes(path) || path.startsWith('/portfolio/') || path.startsWith('/verify/')

// Screens where the Ask Skillstair button is not shown (the Guide screen is the same helper already)
const hideAsk = ['/', '/signup', '/track', '/admin', '/guide', '/portfolio', '/verify']

// Screens anyone can open without logging in
const isPublic = (path: string) => ['/', '/signup'].includes(path) || path.startsWith('/portfolio/') || path.startsWith('/verify/')

// Draws one line icon from an SVG path
function Icon({ d, size }: { d: string; size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

// The Skillstair logo: six blocks and the word
function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <svg viewBox="0 0 100 100" width="30" height="30" role="img" aria-label="Skillstair logo">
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
  )
}

// Sidebar (laptop) and tab bar (phone) around a screen
function Layout({ children, showTabs }: { children: React.ReactNode; showTabs: boolean }) {
  const navigate = useNavigate()
  const { data: me } = useGet('/api/me')
  const name: string = me?.full_name || ''

  // Signs out and goes to the first screen
  async function leave() {
    await signOut()
    navigate('/')
  }

  return (
    <div className="flex h-full print:block print:h-auto">
      <aside className="hidden w-65 shrink-0 flex-col gap-7 overflow-y-auto border-r border-line bg-white p-4 py-6 lg:flex print:hidden">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} {...hot(t.to)} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold ${isActive ? 'bg-pale text-brand' : 'text-muted hover:bg-pale'}`}>
              <Icon d={t.icon} size={20} />
              {t.label}
            </NavLink>
          ))}
          {me?.is_admin && <Link to="/admin" {...hot('/admin')} className="flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold text-muted hover:bg-pale">Admin</Link>}
        </nav>
        <div className="mt-auto flex flex-col gap-2 p-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-full bg-sky text-[13px] font-semibold text-brand">{name.slice(0, 2).toUpperCase()}</div>
            <p className="text-sm font-semibold">{name || 'Learner'}</p>
          </div>
          <button type="button" onClick={leave} className="link text-sm">{isDemo() ? 'Leave the demo' : 'Sign out'}</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col print:block">
        <main data-scroll className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-24 lg:px-12 lg:pt-10 lg:pb-20 print:overflow-visible">
          <div className="mx-auto flex min-h-full max-w-270 flex-col">{children}</div>
        </main>

        {showTabs && (
          <nav aria-label="Main" className="grid min-h-19 shrink-0 grid-cols-5 border-t border-line bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden print:hidden">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} {...hot(t.to)} className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
                <Icon d={t.icon} size={22} />
                {t.tab}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}

// The floating "Ask Skillstair" button and the chat panel it opens (on every screen where a learner is working)
function AskSkillstair({ pathname }: { pathname: string }) {
  // The panel is open only on the screen where it was opened, so going elsewhere closes it
  const [openOn, setOpenOn] = useState('')
  const open = openOn === pathname
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : '')
  const onLesson = pathname.startsWith('/lesson/')
  const lessonId = onLesson ? Number(pathname.split('/')[2]) || null : null

  return (
    <div className="print:hidden">
      {!open && (
        <button type="button" onClick={() => setOpen(true)} onPointerEnter={() => GuidePanel.start().catch(() => undefined)}
          className={`fixed right-4 z-30 flex min-h-12 items-center gap-2 rounded-full border-b-4 border-black/25 bg-accent px-5 font-semibold text-accent-ink shadow-lg hover:brightness-95 lg:right-6 ${onLesson ? 'bottom-[calc(9.5rem+env(safe-area-inset-bottom))] lg:bottom-32' : 'bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-6'}`}>
          <Icon d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" size={20} />
          Ask Skillstair
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <GuidePanel onClose={() => setOpen(false)} lessonId={lessonId} />
        </Suspense>
      )}
    </div>
  )
}

// Where each screen was scrolled to (by address), so going back to it puts you where you were
const scrolledTo = new Map<string, number>()

// Remembers the scroll place of the scrolling area (the element marked data-scroll) and puts it back when a screen opens again.
// Going Back always restores. A new screen starts at the top, except the five main tabs, which remember their place too.
function useKeepScroll(pathname: string) {
  const here = useRef(pathname)
  const kind = useNavigationType()

  // Writes down every scroll of a data-scroll area (scroll events do not bubble, so we listen while they travel down)
  useEffect(() => {
    function remember(e: Event) {
      if (e.target instanceof HTMLElement && e.target.hasAttribute('data-scroll')) scrolledTo.set(here.current, e.target.scrollTop)
    }
    document.addEventListener('scroll', remember, true)
    return () => document.removeEventListener('scroll', remember, true)
  }, [])

  // On every new address: scroll to the remembered place (or the top). The screen may still be loading, so try for a moment.
  useLayoutEffect(() => {
    here.current = pathname
    const target = kind === 'POP' || tabs.some((t) => t.to === pathname) ? (scrolledTo.get(pathname) ?? 0) : 0
    let tries = 0
    let frame = 0
    // Moves the scrolling area once it exists and is long enough
    function place() {
      const box = document.querySelector<HTMLElement>('[data-scroll]')
      if (box && (box.scrollHeight - box.clientHeight >= target || tries > 40)) {
        box.scrollTop = target
        return
      }
      tries += 1
      frame = requestAnimationFrame(place)
    }
    const box = document.querySelector<HTMLElement>('[data-scroll]')
    if (box && target === 0) box.scrollTop = 0
    else place()
    return () => cancelAnimationFrame(frame)
  }, [pathname, kind])
}

// Routes, and who may see what
export default function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const loggedIn = useLoggedIn()
  useKeepScroll(pathname)

  // When the page is quiet, fetch the code of every screen, so no click waits for it
  useEffect(() => {
    const timer = window.setTimeout(() => Object.values(pieces).forEach((piece) => piece.start().catch(() => undefined)), 300)
    return () => window.clearTimeout(timer)
  }, [])
  const pages = (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/track" element={<ChooseTrack />} />
      <Route path="/home" element={<Home />} />
      <Route path="/learn" element={<Learn />} />
      <Route path="/learn/quiz" element={<Learn />} />
      <Route path="/lesson/:id" element={<Lesson />} />
      <Route path="/build" element={<Build />} />
      <Route path="/project/:id" element={<Project />} />
      <Route path="/opportunities" element={<Opportunities />} />
      <Route path="/opportunities/:id" element={<OpportunityDetail />} />
      <Route path="/guide" element={<Guide />} />
      <Route path="/certificate" element={<Certificate />} />
      <Route path="/verify/:id" element={<Certificate />} />
      <Route path="/portfolio" element={<Portfolio />} />
      <Route path="/portfolio/:id" element={<Portfolio />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
    </Suspense>
  )

  if (loggedIn === null) return <p className="p-5 text-muted">Loading...</p>
  if (!loggedIn && !isDemo() && !isPublic(pathname)) return <Navigate to="/" replace />

  // Leaves demo mode and goes to the sign-up form
  function createAccount() {
    endDemo()
    navigate('/signup')
  }

  const bare = bareScreens.includes(pathname) || pathname.startsWith('/lesson/') || pathname.startsWith('/portfolio/') || pathname.startsWith('/verify/')
  const framed = !pageScroll(pathname)
  return (
    <div className={framed ? 'flex h-dvh flex-col pt-[env(safe-area-inset-top)] print:block print:h-auto print:pt-0' : ''}>
      {isDemo() && (
        <div className={`${framed ? 'shrink-0' : 'sticky top-0 z-10'} flex min-h-11 print:hidden items-center justify-between gap-3 bg-ink px-4 text-sm text-white`}>
          <span><b className="rounded bg-accent px-1.5 py-0.5 text-xs text-accent-ink">Demo</b> Sample data. Nothing is saved.</span>
          <button type="button" onClick={createAccount} className="min-h-11 font-semibold underline">Create account</button>
        </div>
      )}
      {(loggedIn || isDemo()) && !hideAsk.some((p) => pathname === p || pathname.startsWith(p + '/')) && <AskSkillstair pathname={pathname} />}
      <div className={framed ? 'min-h-0 flex-1 print:block' : 'contents'}>
        {bare ? pages : <Layout showTabs={tabs.some((t) => t.to === pathname)}>{pages}</Layout>}
      </div>
    </div>
  )
}
