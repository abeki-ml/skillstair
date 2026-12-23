import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { m } from 'motion/react'
import { endDemo, isDemo, signOut, useGet, useLoggedIn } from './api'
import Welcome from './screens/Welcome'
import SignUp from './screens/SignUp'
import ChooseTrack from './screens/ChooseTrack'
import Home from './screens/Home'
import Learn from './screens/Learn'
import Lesson from './screens/Lesson'
import Build from './screens/Build'
import Project from './screens/Project'
import Opportunities from './screens/Opportunities'
import OpportunityDetail from './screens/OpportunityDetail'
import Guide from './screens/Guide'
import Certificate from './screens/Certificate'
import Portfolio from './screens/Portfolio'
import Admin from './screens/Admin'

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
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-65 shrink-0 flex-col gap-7 border-r border-line bg-white p-4 py-6 lg:flex print:hidden">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold ${isActive ? 'bg-pale text-brand' : 'text-muted hover:bg-pale'}`}>
              <Icon d={t.icon} size={20} />
              {t.label}
            </NavLink>
          ))}
          {me?.is_admin && <Link to="/admin" className="flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold text-muted hover:bg-pale">Admin</Link>}
        </nav>
        <div className="mt-auto flex flex-col gap-2 p-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-full bg-sky text-[13px] font-semibold text-brand">{name.slice(0, 2).toUpperCase()}</div>
            <p className="text-sm font-semibold">{name || 'Learner'}</p>
          </div>
          <button type="button" onClick={leave} className="link text-sm">{isDemo() ? 'Leave the demo' : 'Sign out'}</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-6 pb-24 lg:px-12 lg:pt-10 lg:pb-10">
        <div className="mx-auto max-w-270">{children}</div>
      </main>

      {showTabs && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 grid h-19 grid-cols-5 border-t border-line bg-white pb-2 lg:hidden print:hidden">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
              <Icon d={t.icon} size={22} />
              {t.tab}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}

// Routes, and who may see what
export default function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const loggedIn = useLoggedIn()
  const pages = (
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
  )

  if (loggedIn === null) return <p className="p-5 text-muted">Loading...</p>
  if (!loggedIn && !isDemo() && !isPublic(pathname)) return <Navigate to="/" replace />

  // Leaves demo mode and goes to the sign-up form
  function createAccount() {
    endDemo()
    navigate('/signup')
  }

  // Each screen fades in quickly (opacity only, so fixed bars keep working)
  const screen = <m.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>{pages}</m.div>
  const bare = bareScreens.includes(pathname) || pathname.startsWith('/lesson/') || pathname.startsWith('/portfolio/') || pathname.startsWith('/verify/')
  return (
    <>
      {isDemo() && (
        <div className="sticky top-0 z-10 flex min-h-11 print:hidden items-center justify-between gap-3 bg-ink px-4 text-sm text-white">
          <span><b className="rounded bg-accent px-1.5 py-0.5 text-xs text-accent-ink">Demo</b> Sample data. Nothing is saved.</span>
          <button type="button" onClick={createAccount} className="min-h-11 font-semibold underline">Create account</button>
        </div>
      )}
      {bare ? screen : <Layout showTabs={tabs.some((t) => t.to === pathname)}>{screen}</Layout>}
    </>
  )
}
