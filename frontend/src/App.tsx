import { Suspense, use, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactElement } from 'react'
import { BookOpen, Briefcase, Check, ChevronUp, Download, Eye, FlaskConical, House, Layers, LogOut, MessageCircle, Moon, Shield, Smartphone, Sun, WifiOff, type LucideIcon } from 'lucide-react'
import { Link, NavLink, Navigate, Route, Routes, matchPath, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useLinger, applyUpdate, deleteAllDownloads, hot, screenChanged, onAskMoment, setScreenLoader, setTheme, setViewAsLearner, setTestMode, signOut, testMode, useDownloads, viewingAsLearner, useGet, useLoggedIn, useOnline, useTheme, useTitle, useUpdateAvailable, type Theme } from './api'
import Welcome, { Avatar, LegalPage, PosterPage } from './screens/Welcome'
import { Steppy } from './components/Steppy'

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
const GuidePanel = screenOf<{ onClose: () => void; lessonId: number | null; prefill?: { text: string; n: number } }>(() => import('./screens/Guide').then((module) => ({ default: module.GuidePanel })))
const Certificate = screenOf(() => import('./screens/Certificate'))
const Portfolio = screenOf(() => import('./screens/Portfolio'))
const PortfolioForm = screenOf(() => import('./screens/PortfolioForm'))
const CV = screenOf(() => import('./screens/CV'))
const Profile = screenOf(() => import('./screens/Profile'))
const Downloads = screenOf(() => import('./screens/Downloads'))
const Admin = screenOf(() => import('./screens/Admin'))
const pieces = { signup: SignUp, track: ChooseTrack, home: Home, learn: Learn, lesson: Lesson, build: Build, project: Project, opportunities: Opportunities, opportunity: OpportunityDetail, guide: Guide, panel: GuidePanel, certificate: Certificate, portfolio: Portfolio, details: PortfolioForm, cv: CV, profile: Profile, downloads: Downloads, admin: Admin }

// Starts loading the code of the screen at this address
function loadPiece(to: string) {
  const part = to.split('/')
  const name = to.startsWith('/portfolio/edit') ? 'details' : part[1] === 'p' ? 'portfolio' : part[1] === 'verify' ? 'certificate' : part[1] === 'opportunities' && part[2] ? 'opportunity' : part[1]
  if (name in pieces) pieces[name as keyof typeof pieces].start().catch(() => undefined)
}
setScreenLoader(loadPiece)
// Right away, before anything is drawn: start loading the code of the screen at the address that was opened
loadPiece(window.location.pathname)

// The five main places. "tab" is the short name shown on the phone.
const tabs = [
  { to: '/home', label: 'Home', tab: 'Home', icon: House },
  { to: '/learn', label: 'Learn', tab: 'Learn', icon: BookOpen },
  { to: '/build', label: 'Build', tab: 'Build', icon: Layers },
  { to: '/opportunities', label: 'Opportunities', tab: 'Opportunities', icon: Briefcase },
  { to: '/guide', label: 'Ask Steppy', tab: 'Steppy', icon: MessageCircle },
]

// Screens that have no sidebar and no tab bar
const bareScreens = ['/', '/terms', '/privacy', '/signup', '/track', '/admin']

// A portfolio somebody else can open: /p/their-name, or the older /portfolio/ID. (/portfolio/edit is the learner's own private form.)
const isSharedPortfolio = (path: string) => path.startsWith('/p/') || (path.startsWith('/portfolio/') && path !== '/portfolio/edit')

// Screens that scroll as a whole page (no sidebar or bars to keep still). Every other screen is a fixed frame
// (sidebar, top bar, tab bar) with one scrolling area marked data-scroll in the middle.
const pageScroll = (path: string) => ['/', '/terms', '/privacy', '/signup', '/track'].includes(path) || isSharedPortfolio(path) || path.startsWith('/verify/')

// Screens where the Ask Steppy button is not shown (the Guide screen is the same helper already)
const hideAsk = ['/p', '/', '/terms', '/privacy', '/signup', '/track', '/admin', '/guide', '/portfolio', '/cv', '/verify', '/downloads']

// Screens anyone can open without logging in
const isPublic = (path: string) => ['/', '/terms', '/privacy', '/signup'].includes(path) || isSharedPortfolio(path) || path.startsWith('/verify/')

// The Skillstair logo: six blocks and the word
function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <svg viewBox="0 0 100 100" width="30" height="30" className="text-link" role="img" aria-label="Skillstair logo">
        <g fill="currentColor">
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className="font-logo text-[24px] font-semibold tracking-tighter">skillstair</span>
    </div>
  )
}

// The three looks, for the menu
const looks: { value: Theme; name: string; icon: LucideIcon }[] = [
  { value: 'system', name: 'System', icon: Smartphone },
  { value: 'light', name: 'Light', icon: Sun },
  { value: 'dark', name: 'Dark', icon: Moon },
]

// The profile button and its menu: "My profile", "Appearance" (System, Light or Dark) and Sign out.
// On a laptop (placement "up") it sits at the bottom of the sidebar and shows the name; on a phone it is a round button in the top bar.
function ProfileMenu({ name, photo, onLeave, placement, adminAccount }: { name: string; photo: string; onLeave: () => void; placement: 'up' | 'down'; adminAccount: boolean }) {
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const [shown, closing] = useLinger(open)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  // While the menu is open: the first choice is focused, Escape or a tap outside closes it
  useEffect(() => {
    if (!open) return
    wrap.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  // Up and Down arrows move between the choices
  function arrows(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(wrap.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const row = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-base font-semibold hover:bg-pale focus-visible:bg-pale'
  return (
    <div ref={wrap} className="relative min-w-0 lg:flex-1">
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={`Profile menu${name ? `, ${name}` : ''}`} className="flex min-h-11 items-center gap-2.5 rounded-full pr-1 hover:bg-pale lg:w-full lg:rounded-xl lg:pr-2">
        <Avatar name={name} url={photo} size={40} decorative />
        <span className="hidden min-w-0 flex-1 text-left text-sm leading-tight font-semibold [overflow-wrap:anywhere] lg:block">{name || 'Learner'}</span>
        <ChevronUp size={16} aria-hidden="true" className={`hidden text-muted transition-transform lg:block ${open ? '' : 'rotate-180'}`} />
      </button>
      {shown && (
        <div className={closing ? 'closing contents' : 'contents'} inert={closing}>
        {placement === 'down' && <div aria-hidden="true" onClick={() => setOpen(false)} className="menu-scrim fixed inset-0 z-30 bg-night/50" />}
        <div role="menu" aria-label="Profile" onKeyDown={arrows} className={`z-40 border border-line-dark bg-card p-2 shadow-pop ${placement === 'up' ? 'popover absolute bottom-full left-0 mb-2 w-58 rounded-2xl' : 'sheet-up fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-b-0 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'}`}>
          {placement === 'down' && <div aria-hidden="true" className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line-dark" />}
          <Link to="/profile" {...hot('/profile')} role="menuitem" onClick={() => setOpen(false)} className={`${row} py-2`}>
            <Avatar name={name} url={photo} size={32} decorative />
            <span className="flex min-w-0 flex-col leading-tight"><span className="[overflow-wrap:anywhere]">{name || 'My profile'}</span><span className="text-xs font-normal text-muted">View your profile</span></span>
          </Link>
          <Link to="/downloads" {...hot('/downloads')} role="menuitem" onClick={() => setOpen(false)} className={row}>
            <Download size={18} aria-hidden="true" />
            Downloads
          </Link>
          {adminAccount && !viewingAsLearner() && placement === 'down' && (
            <Link to="/admin" {...hot('/admin')} role="menuitem" onClick={() => setOpen(false)} className={row}>
              <Shield size={18} aria-hidden="true" />
              Admin
            </Link>
          )}
          {adminAccount && (
            <button type="button" role="menuitemcheckbox" aria-checked={viewingAsLearner()} onClick={() => setViewAsLearner(!viewingAsLearner())} className={row}>
              <Eye size={18} aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col leading-tight"><span>View as learner</span><span className="text-xs font-normal text-muted">{viewingAsLearner() ? 'On: lessons open in order, like for a learner' : 'See the app like a learner does'}</span></span>
              <span aria-hidden="true" className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 ${viewingAsLearner() ? 'bg-brand' : 'bg-line-dark'}`}><span className={`size-5 rounded-full bg-white shadow transition-transform ${viewingAsLearner() ? 'translate-x-4' : ''}`} /></span>
            </button>
          )}
          {adminAccount && !viewingAsLearner() && (
            <button type="button" role="menuitemcheckbox" aria-checked={testMode() !== ''} onClick={() => setTestMode(testMode() ? '' : 'on')} className={row}>
              <FlaskConical size={18} aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col leading-tight"><span>Test mode</span><span className="text-xs font-normal text-muted">{testMode() ? 'On: no progress is saved' : 'Open quick checks without watching'}</span></span>
              <span aria-hidden="true" className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 ${testMode() ? 'bg-brand' : 'bg-line-dark'}`}><span className={`size-5 rounded-full bg-white shadow transition-transform ${testMode() ? 'translate-x-4' : ''}`} /></span>
            </button>
          )}
          <div className="my-1.5 h-px bg-line" role="separator" />
          <p className="px-3 pt-1 pb-1 text-xs font-semibold text-muted">Appearance</p>
          {looks.map(({ value, name: label, icon: Glyph }) => (
            <button key={value} type="button" role="menuitemradio" aria-checked={theme === value} onClick={() => { setTheme(value); setOpen(false) }} className={row}>
              <Glyph size={18} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {theme === value && <Check size={18} aria-hidden="true" className="text-link" />}
            </button>
          ))}
          <div className="my-1.5 h-px bg-line" role="separator" />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onLeave() }} className={row}>
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </button>
        </div>
        </div>
      )}
    </div>
  )
}

// Sidebar (laptop) and tab bar (phone) around a screen
function Layout({ children, showTabs }: { children: React.ReactNode; showTabs: boolean }) {
  const navigate = useNavigate()
  const { data: me } = useGet('/api/me')
  const name: string = me?.full_name || ''
  const photo: string = me?.avatar_url || ''

  // Signing out: when lessons are downloaded on this device, first ask what to do with them
  const { items: downloads } = useDownloads()
  const [asking, setAsking] = useState(false)
  const [askingShown, askingClosing] = useLinger(asking)
  function leave() {
    if (downloads.length > 0) setAsking(true)
    else finishLeaving(false)
  }

  // Signs out (and takes the downloads away first when the learner chose that) and goes to the first screen
  async function finishLeaving(removeDownloads: boolean) {
    if (removeDownloads) await deleteAllDownloads()
    await signOut()
    navigate('/')
  }

  return (
    <div className="flex h-full print:block print:h-auto">
      <aside className="hidden w-65 shrink-0 flex-col gap-8 overflow-y-auto border-r border-line bg-card p-4 py-6 lg:flex print:hidden">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} {...hot(t.to)} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-2xl px-4 text-base font-semibold ${isActive ? 'bg-pale text-ink [&>svg]:text-link' : 'text-muted hover:bg-pale hover:text-ink'}`}>
              <t.icon size={20} aria-hidden="true" />
              {t.label}
            </NavLink>
          ))}
          {me?.is_admin && <Link to="/admin" {...hot('/admin')} className="flex min-h-12 items-center gap-3 rounded-2xl px-4 text-base font-semibold text-muted hover:bg-pale hover:text-ink"><Shield size={20} aria-hidden="true" />Admin</Link>}
        </nav>
        <div className="mt-auto flex flex-col gap-2 p-2">
          <ProfileMenu name={name} photo={photo} onLeave={leave} placement="up" adminAccount={Boolean(me?.admin_account)} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col print:block">
        <header className="flex shrink-0 items-center justify-between border-b border-line bg-card px-4 py-1 lg:hidden print:hidden">
          <Link to="/home" {...hot('/home')} aria-label="Skillstair home" className="flex min-h-11 items-center"><Logo /></Link>
          <ProfileMenu name={name} photo={photo} onLeave={leave} placement="down" adminAccount={Boolean(me?.admin_account)} />
        </header>
        <main data-scroll className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-24 lg:px-12 lg:pt-10 lg:pb-32 print:overflow-visible">
          <div className="mx-auto flex min-h-full max-w-270 flex-col">{children}</div>
        </main>
        {askingShown && (
          <div inert={askingClosing} className={`${askingClosing ? 'closing' : ''} menu-scrim fixed inset-0 z-50 flex items-end justify-center bg-night/60 p-4 sm:items-center`}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="leave-title" className="rise flex w-full max-w-md flex-col gap-3 rounded-3xl bg-card p-6 shadow-pop">
              <h2 id="leave-title" className="h2">Remove your downloads from this device?</h2>
              <p className="text-base text-muted">You have {downloads.length} downloaded {downloads.length === 1 ? 'lesson' : 'lessons'}. If you keep them, they are here when you sign in again.</p>
              <button type="button" onClick={() => finishLeaving(true)} className="btn-main">Remove them and sign out</button>
              <button type="button" onClick={() => finishLeaving(false)} className="btn-outline">Keep them and sign out</button>
              <button type="button" onClick={() => setAsking(false)} autoFocus className="link justify-center text-sm">Cancel</button>
            </div>
          </div>
        )}

        {showTabs && (
          <nav aria-label="Main" className="grid min-h-19 shrink-0 grid-cols-[1fr_1fr_1fr_auto_1fr] border-t border-line bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden print:hidden">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} {...hot(t.to)} className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-link' : 'text-muted'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'bg-pale' : ''}`}><t.icon size={22} aria-hidden="true" /></span>
                    {t.tab}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}

// The floating "Ask Steppy" button (outlined, so the screen's own main button stays the only filled one) and the chat panel it opens (on every screen where a learner is working)
function AskSteppy({ pathname }: { pathname: string }) {
  // The panel is open only on the screen where it was opened, so going elsewhere closes it
  const [openOn, setOpenOn] = useState('')
  const open = openOn === pathname
  const [shown, closing] = useLinger(open)
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : '')
  const onLesson = pathname.startsWith('/lesson/')
  const lessonId = onLesson ? Number(pathname.split('/')[2]) || null : null
  // "Ask Steppy about this moment" (the button next to the video): open the panel with the question started
  const [prefill, setPrefill] = useState<{ text: string; n: number } | undefined>()
  useEffect(() => {
    return onAskMoment((text) => {
      setPrefill((old) => ({ text, n: (old?.n ?? 0) + 1 }))
      setOpenOn(pathname)
    })
  }, [pathname])

  return (
    <div className="print:hidden">
      {!open && !onLesson && (
        <button type="button" onClick={() => setOpen(true)} onPointerEnter={() => GuidePanel.start().catch(() => undefined)} aria-label="Ask Steppy"
          className="fixed right-8 bottom-8 z-30 hidden h-13 items-center justify-center gap-2.5 rounded-2xl border border-line-dark bg-card pr-5 pl-3 font-semibold text-ink shadow-pop transition-colors hover:border-muted hover:bg-pale lg:flex">
          <Steppy mood="avatar" size={32} decorative still />
          Ask Steppy
        </button>
      )}
      {shown && (
        <div className={closing ? 'closing contents' : 'contents'} inert={closing}>
          <Suspense fallback={null}>
            <GuidePanel onClose={() => setOpen(false)} lessonId={lessonId} prefill={prefill} />
          </Suspense>
        </div>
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

// Every address of the app and its screen. An address that is not in this list shows "Page not found".
const routes: { path: string; screen: ReactElement }[] = [
  { path: '/', screen: <Welcome /> },
  { path: '/signup', screen: <SignUp /> },
  { path: '/terms', screen: <LegalPage kind="terms" /> },
  { path: '/privacy', screen: <LegalPage kind="privacy" /> },
  { path: '/track', screen: <ChooseTrack /> },
  { path: '/home', screen: <Home /> },
  { path: '/learn', screen: <Learn /> },
  { path: '/learn/quiz', screen: <Learn /> },
  { path: '/lesson/:id', screen: <Lesson /> },
  { path: '/build', screen: <Build /> },
  { path: '/project/:id', screen: <Project /> },
  { path: '/opportunities', screen: <Opportunities /> },
  { path: '/opportunities/:id', screen: <OpportunityDetail /> },
  { path: '/guide', screen: <Guide /> },
  { path: '/certificate', screen: <Certificate /> },
  { path: '/verify/:id', screen: <Certificate /> },
  { path: '/profile', screen: <Profile /> },
  { path: '/downloads', screen: <Downloads /> },
  { path: '/portfolio', screen: <Portfolio /> },
  { path: '/portfolio/:id/*', screen: <Portfolio /> },
  { path: '/portfolio/edit', screen: <PortfolioForm /> },
  { path: '/p/:slug/*', screen: <Portfolio /> },
  { path: '/cv', screen: <CV /> },
  { path: '/admin', screen: <Admin /> },
]

// The name on the browser tab. Screens that are about one thing (a lesson, a project, an opportunity, a certificate) write their own name,
// and a public portfolio shows its owner's name.
const titles: Record<string, string> = {
  '/signup': 'Sign in or sign up',
  '/terms': 'Terms of use',
  '/privacy': 'Privacy Policy',
  '/track': 'Choose your track',
  '/home': 'Home',
  '/learn': 'Learn',
  '/learn/quiz': 'Final quiz',
  '/build': 'Build',
  '/opportunities': 'Opportunities',
  '/guide': 'Ask Steppy',
  '/profile': 'Your profile',
  '/downloads': 'Downloads',
  '/portfolio': 'Your portfolio',
  '/portfolio/edit': 'Edit your portfolio',
  '/cv': 'Your CV',
  '/admin': 'Admin',
}
const FIRST_PAGE_TITLE = 'Skillstair: learn machine learning step by step'

// "Page not found": for an address we do not have
function NotFound({ loggedIn }: { loggedIn: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 p-5 text-center">
      <Steppy mood="think" size={120} decorative />
      <h1 className="h1">Page not found</h1>
      <p className="text-muted">We don't have a page at this address. Check the link, or go back to Home.</p>
      <Link to={loggedIn ? '/home' : '/'} className="btn-main sm:w-auto sm:px-10">Go to Home</Link>
    </main>
  )
}

// Routes, and who may see what
export default function App() {
  const { pathname } = useLocation()
  const loggedIn = useLoggedIn()
  const online = useOnline()
  const newRelease = useUpdateAvailable()
  useKeepScroll(pathname)
  useEffect(() => screenChanged(pathname), [pathname])
  const known = routes.some(({ path }) => matchPath(path, pathname))
  useTitle(known ? titles[pathname] ?? '' : 'Page not found')
  useEffect(() => {
    if (pathname === '/') document.title = FIRST_PAGE_TITLE
  }, [pathname])
  // The server says whether Test mode really is on (it is only ever on for an admin)
  const { data: profile } = useGet(loggedIn ? '/api/me' : null)

  // When the page is quiet, fetch the code of every screen, so no click waits for it
  // Not on somebody's public portfolio: a visitor on mobile data should only fetch that page.
  useEffect(() => {
    if (isSharedPortfolio(window.location.pathname)) return
    const timer = window.setTimeout(() => Object.values(pieces).forEach((piece) => piece.start().catch(() => undefined)), 300)
    return () => window.clearTimeout(timer)
  }, [])
  const pages = (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
    <Routes>
      {routes.map(({ path, screen }) => <Route key={path} path={path} element={screen} />)}
    </Routes>
    </Suspense>
  )

  // The page tools/make_posters.py photographs: one lesson's thumbnail and nothing else (open to everyone, it only shows what the first page shows)
  if (pathname.startsWith('/poster/')) return <PosterPage code={decodeURIComponent(pathname.slice('/poster/'.length))} />
  // (a public portfolio does not wait for the login: anyone may see it)
  if (loggedIn === null && !isSharedPortfolio(pathname)) return <div role="status" aria-label="Getting things ready..." className="flex min-h-dvh items-center justify-center"><Logo /></div>
  if (!known) return <NotFound loggedIn={Boolean(loggedIn)} />
  // Anyone not signed in who opens a private page is asked to sign in first (and is brought back to the page afterwards)
  if (!loggedIn && !isPublic(pathname)) return <Navigate to="/signup" state={{ from: pathname }} replace />

  const bare = bareScreens.includes(pathname) || pathname.startsWith('/lesson/') || isSharedPortfolio(pathname) || pathname.startsWith('/verify/')
  const framed = !pageScroll(pathname)
  return (
    <div className={framed ? 'flex h-dvh flex-col pt-[env(safe-area-inset-top)] print:block print:h-auto print:pt-0' : ''}>
      {loggedIn && !online && framed && (
        <div role="status" className="flex shrink-0 flex-wrap items-center justify-center gap-x-2 bg-sky px-4 py-1 text-sm font-semibold text-accent-text print:hidden">
          <WifiOff size={16} aria-hidden="true" />
          You're offline.
          {pathname !== '/downloads' && <Link to="/downloads" {...hot('/downloads')} className="flex min-h-11 items-center underline">Open your downloads</Link>}
        </div>
      )}
      {newRelease && !isSharedPortfolio(pathname) && (
        <div role="status" className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 bg-pale px-4 py-1 text-sm font-semibold text-link print:hidden">
          New version ready.
          <button type="button" onClick={applyUpdate} className="flex min-h-11 items-center underline">Refresh</button>
        </div>
      )}
      {loggedIn && viewingAsLearner() && !isSharedPortfolio(pathname) && (
        <div role="status" className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 bg-brand px-4 py-1 text-sm font-semibold text-white print:hidden">
          <span className="flex items-center gap-2"><Eye size={16} aria-hidden="true" />You're viewing Skillstair as a learner. Lessons open in order and admin tools are hidden.</span>
          <button type="button" onClick={() => setViewAsLearner(false)} className="flex min-h-11 items-center underline">Back to admin view</button>
        </div>
      )}
      {loggedIn && profile?.test_mode && !isSharedPortfolio(pathname) && (
        <div role="status" className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 bg-brand px-4 py-1 text-sm font-semibold text-white print:hidden">
          <span className="flex items-center gap-2"><FlaskConical size={16} aria-hidden="true" />{profile.test_mode === 'complete' ? 'Test mode: showing everything as finished.' : 'Test mode: no progress is saved.'}</span>
          <button type="button" onClick={() => setTestMode('complete')} disabled={profile.test_mode === 'complete'} className="flex min-h-11 items-center underline disabled:no-underline disabled:opacity-70">Complete everything</button>
          <button type="button" onClick={() => setTestMode('on')} className="flex min-h-11 items-center underline">Reset my test progress</button>
          <button type="button" onClick={() => setTestMode('')} className="flex min-h-11 items-center underline">Turn off</button>
        </div>
      )}
      {loggedIn && !hideAsk.some((p) => pathname === p || pathname.startsWith(p + '/')) && <AskSteppy pathname={pathname} />}
      <div className={framed ? 'min-h-0 flex-1 print:block' : 'contents'}>
        {bare ? pages : <Layout showTabs={tabs.some((t) => t.to === pathname)}>{pages}</Layout>}
      </div>
    </div>
  )
}
