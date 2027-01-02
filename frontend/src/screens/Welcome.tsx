import { Link } from 'react-router-dom'
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Award, Menu, X, ChevronDown, ChevronLeft, ChevronRight, Mic, BookOpen, Briefcase, CalendarDays, Check, ClipboardCheck, Clock, Download, GraduationCap, House, Layers, Lock, LockOpen, Maximize, MessageCircle, MousePointer2, Pause, Play, Plus, RotateCcw, RotateCw, Search, Send, Share2, SquareCheckBig, Volume2, type LucideIcon } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { LEGAL_LINKS, QUICK_CHECK_SIZE, glue, useGet, useInView, useLoggedIn, usePublicCourse, type Row } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'

// Questions people ask before they start. Only true answers.
const faqs = [
  { q: "I've never coded before. Can I do this?", a: 'Yes. We start from the very beginning and go one small step at a time.' },
  { q: 'Can I learn on my phone?', a: 'Yes. Skillstair works on any phone, and you can download lessons to watch offline.' },
  { q: 'What if I fail a quick check?', a: 'No stress. Retake it as many times as you like. Get 2 out of 3 right to move on.' },
  { q: 'Do I get a certificate?', a: 'Yes, when you finish at least 80% of the lessons, score 60% or more in the final quiz, get all 3 projects approved and score 70% or more on the last one, the capstone.' },
]

// "Talk to a mentor": a quiet link to WhatsApp, with the reply hours. Shows nothing until the backend says a mentor number is set.
export function MentorLink({ lessonId, className = '' }: { lessonId: number | null; className?: string }) {
  const { data } = useGet(lessonId ? `/api/mentor?lesson_id=${lessonId}` : '/api/mentor')
  if (!data?.url) return null
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-3">
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center gap-2">
          <MessageCircle size={18} aria-hidden="true" />Talk to a mentor<span className="sr-only"> on WhatsApp (opens in a new tab)</span>
        </a>
        {data.hours && <span className="text-sm text-muted">Replies: {data.hours}</span>}
      </div>
      <p className="text-sm text-muted">Under 18? Ask a parent or guardian to join the chat.</p>
    </div>
  )
}

// A screen that could not load: the reason in plain words and a button that asks again
export function LoadError({ text, retry }: { text: string; retry: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-start gap-3">
      <p className="text-danger-text">{text}</p>
      <button type="button" onClick={retry} className="btn-outline w-auto px-5">Try again</button>
    </div>
  )
}

// The little Steppy who stands on a step of a staircase (every staircase uses it: Home, Learn, the level-up screen and the first page)
export function StairMascot({ className = 'h-10 lg:h-14', mood = 'wave' }: { className?: string; mood?: 'wave' | 'celebrate' }) {
  return <Steppy mood={mood} className={className} decorative />
}

// Slides up and fades in when scrolled into view; a bigger number waits a little longer (cards rise one after another)
const reveal = (i = 0) => ({ initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.45, delay: Math.min(i, 5) * 0.08 } })

// The Skillstair logo: six blocks and the word
export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" width="32" height="32" className="text-ink" role="img" aria-label="Skillstair logo">
        <g fill={light ? '#FFFFFF' : 'currentColor'}>
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className={`font-heading text-[20px] font-semibold tracking-tighter sm:text-[24px] ${light ? 'text-white' : 'text-ink'}`}>skillstair</span>
    </div>
  )
}

// One section of the page: a small label, a title, then the content
function Section({ id, label, title, intro, tint, children }: { id: string; label: string; title: string; intro?: string; tint?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 py-12 lg:py-16 ${tint ? 'bg-wash' : 'bg-card'}`}>
      <div className="wrap flex flex-col gap-6 lg:gap-10">
        <m.div {...reveal()} className="flex max-w-2xl flex-col gap-2">
          <p className="eyebrow">{label}</p>
          <h2 className="h1">{title}</h2>
          {intro && <p className="lead">{intro}</p>}
        </m.div>
        {children}
      </div>
    </section>
  )
}

// ---------- Lesson thumbnails: ONE design for every lesson video, drawn by code ----------
// Cream picture with a soft orange glow and our own flowing navy ribbons (the tip of one is orange). The ribbons change a little from module to module (so modules look different but belong together).
// Everything written on it ("Module 2 · Lesson 3", the title, the length) comes from the lesson's data. The same drawing is used on the lesson page, the first page, Home and
// the lesson list (small), and tools/make_posters.py photographs it (the /poster/<lesson id> page) to make the poster picture of each lesson.

type Curve = [number, number, number, number, number, number, number, number] // a curved line: start, two bending points, end (x and y of each)
type RibbonColours = { light: string; mid: string; dark: string }
const BLUE_RIBBON: RibbonColours = { light: '#8493C8', mid: '#2A3B7A', dark: '#0B1533' } // the light navy ribbon (the old name stayed)
const DEEP_RIBBON: RibbonColours = { light: '#5A6DAE', mid: '#1B2B5C', dark: '#080F26' } // the deep navy ribbon
const ORANGE_TIP: RibbonColours = { light: '#FDBA74', mid: '#F97316', dark: '#C2410C' }

// Mixes two #rrggbb colours (amount 0 gives the first colour, 1 the second)
function mixColours(a: string, b: string, amount: number) {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16)
  return '#' + [1, 3, 5].map((at) => Math.round(part(a, at) + (part(b, at) - part(a, at)) * amount).toString(16).padStart(2, '0')).join('')
}

// Small steady "random" numbers from a seed (the same module always gets the same ribbons)
function seededNumbers(seed: number) {
  let state = seed * 2654435761 + 12345
  return () => {
    state = (state ^ (state << 13)) >>> 0
    state = (state ^ (state >>> 17)) >>> 0
    state = (state ^ (state << 5)) >>> 0
    return state / 4294967296
  }
}

// One ribbon as many thin slices. Along its length the ribbon turns like a twisted strip: where it faces us it is wide and light, where it turns edge-on it is thin,
// and where we see its back it is dark. Each slice has its own shade: that is what makes it look 3D. `tip` paints the last slices orange.
function ribbonSlices(curve: Curve, width: number, twist: number, phase: number, steps: number, colours: RibbonColours, tip = false) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = curve
  const at = (t: number) => {
    const u = 1 - t
    return {
      x: u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      y: u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      dx: 3 * u * u * (x1 - x0) + 6 * u * t * (x2 - x1) + 3 * t * t * (x3 - x2),
      dy: 3 * u * u * (y1 - y0) + 6 * u * t * (y2 - y1) + 3 * t * t * (y3 - y2),
    }
  }
  // The two edges of the ribbon at the point t, and how much it faces us there (1 = flat to us, 0 = edge-on, -1 = its back)
  const edges = (t: number) => {
    const p = at(t)
    const length = Math.hypot(p.dx, p.dy) || 1
    const facing = Math.cos(phase + twist * Math.PI * t)
    // The ribbon with a tip gets pointed in its last part
    const point = tip && t > 0.9 ? 1 - 0.85 * Math.pow((t - 0.9) / 0.1, 2) : 1
    const half = (width / 2) * (0.24 + 0.76 * Math.abs(facing)) * point
    return { facing, ax: p.x - (p.dy / length) * half, ay: p.y + (p.dx / length) * half, bx: p.x + (p.dy / length) * half, by: p.y - (p.dx / length) * half }
  }
  const slices: { d: string; fill: string }[] = []
  let before = edges(0)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const now = edges(t)
    const facing = (before.facing + now.facing) / 2
    const palette = tip && t > 0.94 ? ORANGE_TIP : colours
    // The orange tip stays a strong orange (never washes out to pale peach)
    const shown = palette === ORANGE_TIP ? Math.min(facing, 0.3) : facing
    const fill = shown >= 0 ? mixColours(palette.mid, palette.light, shown) : mixColours(palette.mid, palette.dark, -shown)
    const f = (n: number) => n.toFixed(1)
    slices.push({ d: `M${f(before.ax)} ${f(before.ay)}L${f(now.ax)} ${f(now.ay)}L${f(now.bx)} ${f(now.by)}L${f(before.bx)} ${f(before.by)}Z`, fill })
    before = now
  }
  return slices
}

// The ribbons of one module: a long one along the left, a long one along the right (its tip is orange) and a thin one behind. The numbers move a little for each module.
const ribbonCache = new Map<string, { d: string; fill: string }[]>()
function ribbonsOf(moduleNumber: number, steps: number) {
  const key = `${moduleNumber}-${steps}`
  const found = ribbonCache.get(key)
  if (found) return found
  const random = seededNumbers(moduleNumber || 1)
  const shift = (amount: number) => (random() - 0.5) * 2 * amount
  // The long left ribbon (with a thin companion beside it) and the long right ribbon (its pointed tip is orange)
  const left: Curve = [-260, 780 + shift(20), -30 + shift(50), 560 + shift(40), -40 + shift(50), 260 + shift(50), 330 + shift(40), -120]
  const companion = left.map((n, i) => n + (i % 2 === 0 ? 85 : -15)) as Curve
  const all = [
    ...ribbonSlices(companion, 64, 1.2 + random() * 0.6, random() * 3, steps, BLUE_RIBBON),
    ...ribbonSlices(left, 170, 1.2 + random() * 0.6, random() * 3, steps, DEEP_RIBBON),
    ...ribbonSlices([1420, -80 + shift(30), 1130 + shift(60), 130 + shift(50), 1270 + shift(60), 470 + shift(60), 950 + shift(40), 625 + shift(25)], 150, 1.3 + random() * 0.6, random() * 3, steps, BLUE_RIBBON, true),
  ]
  ribbonCache.set(key, all)
  return all
}

// The drawing behind everything: soft orange glow and the ribbons
function ThumbArt({ moduleNumber, steps }: { moduleNumber: number; steps: number }) {
  const id = useId()
  return (
    <svg aria-hidden="true" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <defs>
        <radialGradient id={`${id}a`} cx="6%" cy="96%" r="62%"><stop offset="0" stopColor="#F97316" stopOpacity=".2" /><stop offset="1" stopColor="#F97316" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}b`} cx="96%" cy="4%" r="58%"><stop offset="0" stopColor="#FDBA74" stopOpacity=".34" /><stop offset="1" stopColor="#FDBA74" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}c`} cx="50%" cy="52%" r="46%"><stop offset="0" stopColor="#FFEDD5" stopOpacity=".8" /><stop offset="1" stopColor="#FFEDD5" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1280" height="720" fill="#FAFAF8" />
      <rect width="1280" height="720" fill={`url(#${id}c)`} />
      <rect width="1280" height="720" fill={`url(#${id}a)`} />
      <rect width="1280" height="720" fill={`url(#${id}b)`} />
      {ribbonsOf(moduleNumber, steps).map((slice, i) => <path key={i} d={slice.d} fill={slice.fill} stroke={slice.fill} strokeWidth="1.2" strokeLinejoin="round" />)}
    </svg>
  )
}

// "Module 2 · Lesson 3" (just "Lesson 3" when the numbers are not known, for example in a copy saved for offline)
const thumbKicker = (moduleNumber?: number, lessonNumber?: number) => (moduleNumber && lessonNumber ? `Module ${moduleNumber} · Lesson ${lessonNumber}` : lessonNumber ? `Lesson ${lessonNumber}` : 'Lesson')

// The small Skillstair mark and word at the bottom of a thumbnail
function ThumbLogo() {
  return (
    <span className="flex items-center gap-[0.6em] font-heading font-semibold tracking-tighter text-[#0B1533]">
      <svg aria-hidden="true" viewBox="0 0 100 100" className="size-[1.5em]"><g fill="#0B1533"><rect x="16" y="64" width="20" height="20" rx="5" /><rect x="40" y="64" width="20" height="20" rx="5" /><rect x="64" y="64" width="20" height="20" rx="5" /><rect x="40" y="40" width="20" height="20" rx="5" /><rect x="64" y="40" width="20" height="20" rx="5" /></g><rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" /></svg>
      skillstair
    </span>
  )
}

// The lesson's thumbnail. size "big": the full design. size "small": for lists (just the ribbons and a small play button).
// With onPlay it is one big button ("Play Module 2 · Lesson 3: title"); `loading` shows a spinner while the video starts; `poster` is the same picture with no play button, for a lesson with no video.
export function LessonThumb({ title, moduleNumber, lessonNumber, minutes, size = 'big', onPlay, loading = false, poster = false, className = '' }: { title: string; moduleNumber?: number; lessonNumber?: number; minutes?: number | null; size?: 'big' | 'small'; onPlay?: () => void; loading?: boolean; poster?: boolean; className?: string }) {
  const kicker = thumbKicker(moduleNumber, lessonNumber)
  const label = `${loading ? 'Starting' : 'Play'} ${kicker}: ${title}${minutes ? `, ${minutes} minutes` : ''}`
  // Long titles get a little smaller so they always fit (never cut off)
  const letters = title.length
  const titleSize = letters <= 26 ? 6.4 : letters <= 44 ? 5.6 : letters <= 62 ? 4.8 : 4.2
  const playSize = size === 'small' ? '1.4rem' : 'clamp(64px, 11cqw, 112px)'
  const disc = (
    <span className="grid shrink-0 place-items-center rounded-full bg-night text-white shadow-[0_10px_26px_rgb(11_21_51/0.38),0_2px_6px_rgb(11_21_51/0.3)] transition-transform duration-200 group-hover:scale-110 group-focus-visible:scale-110 group-active:scale-95" style={{ width: playSize, height: playSize }}>
      {loading ? <span className="size-[42%] animate-spin rounded-full border-[3px] border-white/35 border-t-white" /> : <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-[7%] w-[40%]"><path d="M6 3.5v17L21 12z" fill="#fff" /></svg>}
    </span>
  )
  const inner =
    size === 'small' ? (
      <>
        <ThumbArt moduleNumber={moduleNumber ?? 1} steps={14} />
        <span className="absolute inset-0 grid place-items-center">{disc}</span>
      </>
    ) : (
      <>
        <ThumbArt moduleNumber={moduleNumber ?? 1} steps={80} />
        <span className="relative flex size-full flex-col items-center px-[5cqw] pt-[3.4cqw] pb-[2.6cqw] text-center">
          <span className="thumb-kicker text-[length:max(13px,1.9cqw)] font-bold tracking-[0.14em] text-[#C2410C] uppercase">{kicker}</span>
          <span className="flex min-h-0 flex-1 items-center justify-center py-[0.8cqw]">
            <span className="max-w-[64cqw] font-heading leading-[1.12] font-bold tracking-tight text-balance text-[#0B1533]" style={{ fontSize: `max(14px, ${titleSize}cqw)` }}>{glue(title)}</span>
          </span>
          {!poster && disc}
          <span className="thumb-foot mt-[1.8cqw] flex w-full items-center justify-between text-[length:max(13px,1.9cqw)] font-semibold">
            <span className="flex items-center gap-[0.45em] text-[#475467]">{minutes ? <><Clock aria-hidden="true" className="size-[1.2em]" />{minutes}&nbsp;min</> : null}</span>
            <ThumbLogo />
          </span>
        </span>
      </>
    )
  const frame = `thumb group @container relative block aspect-video w-full overflow-hidden bg-[#FAFAF8] text-left text-[#0B1533] ring-1 ring-[#CBD2E0] ${size === 'small' ? 'rounded-lg' : 'rounded-3xl'} ${className}`
  if (onPlay) {
    return <button type="button" onClick={onPlay} disabled={loading} aria-busy={loading} aria-label={label} className={`${frame} cursor-pointer`}>{inner}</button>
  }
  return <span aria-hidden={size === 'small' ? 'true' : undefined} role={size === 'small' ? undefined : 'img'} aria-label={size === 'small' ? undefined : `${kicker}: ${title}`} className={frame}>{inner}</span>
}

// The page tools/make_posters.py photographs: /poster/<lesson id> shows ONE lesson's thumbnail at 1280 x 720, nothing else. It reads the public course file.
export function PosterPage({ code }: { code: string }) {
  const course = usePublicCourse()
  // Only the lesson's own track: two tracks can have a module with the same name
  const lessons: Row[] = (course?.tracks ?? []).find((t: Row) => t.status === 'active' && t.lessons.some((l: Row) => l.code === code))?.lessons ?? []
  const lesson = lessons.find((l) => l.code === code)
  if (!lesson) return <p className="p-6" data-poster-ready={course ? 'missing' : undefined}>{course ? "We can't find that lesson." : 'Loading...'}</p>
  const modules = [...new Set(lessons.map((l) => l.module))]
  const moduleNumber = modules.indexOf(lesson.module) + 1
  const lessonNumber = lessons.filter((l) => l.module === lesson.module).findIndex((l) => l.code === code) + 1
  return (
    <div data-poster-ready="yes" className="fixed top-0 left-0 w-[1280px] bg-[#FAFAF8]">
      <LessonThumb title={lesson.title} moduleNumber={moduleNumber} lessonNumber={lessonNumber} minutes={lesson.duration_min} className="rounded-none! shadow-none! ring-0!" />
    </div>
  )
}


// A panel with the soft flowing gradient behind it (the picture is in public/illustrations, the slow drift is in index.css).
// "shape" picks the picture: wide (default), tall or card. The panel is deep navy with an orange glow in light and dark mode. The drift runs only while the panel is on screen.
function Fluid({ shape = 'wide', className = '', children }: { shape?: 'wide' | 'tall' | 'card'; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, 0.01)
  return <div ref={box} data-live={seen ? '1' : '0'} className={`fluid ${shape === 'wide' ? '' : 'fluid-' + shape} ${className}`}>{children}</div>
}

// The hero picture: the real Home screen as a new learner first sees it, inside an app window. Every name, title and number comes from the course file. Decoration only.
function HomeMock() {
  const facts = useFacts()
  // The same greeting rule as the real Home (by the hour in Lagos)
  const [hour] = useState(() => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' }).format(new Date())))
  if (!facts) return <div className="h-120 rounded-t-2xl bg-white/10" />
  const lesson = facts.lessons[0]
  const modules = [...new Set<string>(facts.lessons.map((l) => l.module))]
  const project = facts.projects[0]
  const minutes: number = facts.lessons.reduce((sum, l) => sum + (l.duration_min ?? 0), 0)
  const heights = modules.map((_, i) => 24 + (i * 52) / Math.max(modules.length - 1, 1))
  return (
    <div aria-hidden="true" inert className="mock mx-auto flex w-full max-w-4xl overflow-hidden rounded-t-2xl border border-b-0 border-white/40 bg-page text-left text-ink shadow-pop">
      <div className="hidden w-48 shrink-0 border-r border-line bg-card p-4 md:block">
        <Logo />
        <div className="mt-6 flex flex-col gap-1">
          {appTabs.map(([Icon, name], i) => <span key={name} className={`flex min-h-11 items-center gap-2.5 rounded-2xl px-3 text-sm font-semibold ${i === 0 ? 'bg-pale text-link' : 'text-muted'}`}><Icon size={18} />{name}</span>)}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6">
        <div>
          <p className="h1">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, there</p>
          <p className="mt-1 text-sm text-muted">0-day streak · 0 XP</p>
        </div>
        <div className="card grid gap-4 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-center lg:p-5">
          <div className="sm:order-last"><LessonThumb title={lesson.title} moduleNumber={1} lessonNumber={1} minutes={lesson.duration_min} /></div>
          <div className="flex flex-col gap-3">
            <div>
              <p className="eyebrow">{facts.track} · {lesson.module}</p>
              <p className="h2 mt-1">{lesson.title}</p>
            </div>
            <div>
              <div className="h-2 rounded-full bg-soft" />
              <p className="mt-2 text-sm text-muted">{glue(`0 of ${facts.total} lessons`)} · {Math.floor(minutes / 60)} h {minutes % 60} min of video left</p>
            </div>
            <span className="btn-main whitespace-nowrap sm:w-auto sm:self-start sm:px-5">Start lesson 1</span>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <div className="card flex flex-col gap-3 lg:p-4">
            <div className="flex items-center justify-between gap-2"><p className="h3">Step 1 of {modules.length}</p><span className="text-sm font-semibold text-link">See the path</span></div>
            <div className="relative flex h-24 items-end gap-1">
              {heights.map((h, i) => <div key={i} style={{ height: h }} className={`flex-1 rounded-t-md ${i === 0 ? 'bg-pale ring-2 ring-brand' : 'bg-soft'}`} />)}
              <div className="absolute left-0" style={{ width: `${100 / modules.length}%`, bottom: heights[0] - 2 }}><Steppy mood="wave" decorative still className="mx-auto h-10" /></div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <p className="text-sm text-muted">0 of 5 study days this week</p>
              <div className="flex gap-1">{['M', 'T', 'W', 'T', 'F'].map((d, i) => <span key={i} className="flex size-7 items-center justify-center rounded-full bg-soft text-xs font-bold text-muted">{d}</span>)}</div>
            </div>
          </div>
          <div className="card hidden divide-y divide-line p-0! sm:block">
            {project && (
              <div className="px-4 py-3">
                <p className="eyebrow">Next project · 0 of {facts.projects.length} done</p>
                <p className="font-semibold">{project.title}</p>
                {project.unlockAt && <p className="text-sm text-muted">Finish Lesson&nbsp;{project.unlockAt} first, then this opens.</p>}
              </div>
            )}
            <p className="flex items-center justify-between gap-3 px-4 py-4 font-semibold text-link">All opportunities<ArrowRight size={18} /></p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- The demos on this page ----------
// Every demo is a small copy of a real Skillstair screen: the same classes, the same words, real lesson and project titles, a real quick-check question and real
// practice steps (read from /course.json and the public sample question; no private data and no AI), inside a device frame (a browser window on a laptop, a phone on a phone).
// Each demo runs on its own clock t (seconds since it started). It lasts 9 to 10 seconds, rests on its finished picture for about two seconds, then fades and starts again.
// The clock runs only while the demo is on screen. With "reduce motion" the demo just shows its finished picture.

const clamp = (n: number, low = 0, high = 1) => Math.min(Math.max(n, low), high)
// Slow start, slow end (0 to 1)
const smooth = (p: number) => p * p * (3 - 2 * p)
// How far along we are (0 to 1, smoothly) between two moments of the clock
const ramp = (t: number, from: number, to: number) => smooth(clamp((t - from) / (to - from)))
// true while the clock is between two moments
const between = (t: number, from: number, to: number) => t >= from && t < to

// Seconds since the demo started, looping at "length". It stands still while "running" is false.
function useClock(running: boolean, length: number) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!running) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.1)
      last = now
      setT((old) => (old + step >= length ? 0 : old + step))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, length])
  return t
}

// Places on the screen that the pointer visits (measured from elements marked data-spot="name")
type Spots = Record<string, { x: number; y: number }>
// "Be at this place (plus a little shift) at this moment"
type Stop = { t: number; at: string; dx?: number; dy?: number }

// The "You" pointer: it glides between places along a smooth curve, slowing down at each one, and shrinks a little when it clicks
function Pointer({ t, spots, stops, clicks }: { t: number; spots: Spots; stops: Stop[]; clicks: number[] }) {
  const points = stops.map((s) => ({ t: s.t, x: (spots[s.at]?.x ?? NaN) + (s.dx ?? 0), y: (spots[s.at]?.y ?? NaN) + (s.dy ?? 0) }))
  if (points.some((p) => Number.isNaN(p.x) || Number.isNaN(p.y))) return null
  let { x, y } = points[0]
  for (let i = 0; i + 1 < points.length; i++) {
    const from = points[i]
    const to = points[i + 1]
    if (t >= to.t) {
      x = to.x
      y = to.y
    } else {
      if (t >= from.t) {
        const p = smooth((t - from.t) / (to.t - from.t))
        const dx = to.x - from.x
        const dy = to.y - from.y
        const bend = Math.sin(Math.PI * p) * Math.hypot(dx, dy) * 0.16
        const length = Math.hypot(dx, dy) || 1
        x = from.x + dx * p - (dy / length) * bend
        y = from.y + dy * p + (dx / length) * bend
      }
      break
    }
  }
  const press = clicks.reduce((most, at) => Math.max(most, 1 - clamp(Math.abs(t - at - 0.05) / 0.12)), 0)
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-20 block h-0" style={{ containerType: 'inline-size' }}>
    <span className="absolute top-0 left-0 flex items-start" style={{ opacity: ramp(t, points[0].t - 0.4, points[0].t), transform: `translate(${x}px, ${y}px) scale(${1 - 0.18 * press})`, transformOrigin: '3px 3px' }}>
      <MousePointer2 size={26} className="fill-ink text-card" />
      {/* Near the right edge the name tag moves to the left, so it is never cut off */}
      <span className="mt-5 -ml-1 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white shadow-sm" style={{ transform: `translateX(min(0px, calc(100cqw - ${x + 76}px)))` }}>You</span>
    </span>
    </span>
  )
}

// Which part of the app a demo sits in: the app's own bars go around it (the same top bar, tab bar and sidebar as the real app).
// "lesson" = the lesson page's own bars; "none" = no bars (the Ask Steppy panel); otherwise the name of the tab that is lit ('' = none lit).
type App = { kind: 'lesson'; label: string; percent: number; passed?: boolean } | { kind: 'none' } | { kind: 'tab'; tab: string }
const appTabs: [LucideIcon, string, string][] = [[House, 'Home', 'Home'], [BookOpen, 'Learn', 'Learn'], [Layers, 'Build', 'Build'], [Briefcase, 'Opportunities', 'Opportunities'], [MessageCircle, 'Ask Steppy', 'Steppy']]

// The device around a demo: a phone on a phone, a browser window from the "sm" size up. When the window is narrow it shows the phone layout of the app
// (top bar and tab bar); when it is wide enough, the laptop layout (sidebar), exactly as the real app switches.
function Frame({ title, app, children }: { title: string; app: App; children: React.ReactNode }) {
  const tab = app.kind === 'tab' ? app.tab : ''
  return (
    <div className="mock">
    <div className="@container mx-auto w-full max-w-88 overflow-hidden rounded-4xl border-[6px] border-night bg-page shadow-pop ring-1 ring-white/25 sm:max-w-xl sm:rounded-2xl sm:border sm:border-line-dark sm:ring-0">
      <div className="hidden h-9 items-center gap-2 border-b border-line bg-wash px-3 sm:flex">
        <span className="size-2.5 rounded-full bg-line-dark" /><span className="size-2.5 rounded-full bg-line-dark" /><span className="size-2.5 rounded-full bg-line-dark" />
        <span className="mx-auto w-2/3 max-w-72 truncate rounded-md bg-card px-3 py-0.5 text-center text-xs text-muted">Skillstair · {title}</span>
      </div>
      <div className="mx-auto mt-1.5 -mb-1 h-4 w-20 rounded-full bg-night sm:hidden" />
      <div className="flex">
        {app.kind === 'tab' && (
          <aside className="hidden w-40 shrink-0 flex-col gap-6 border-r border-line bg-card p-3 pt-4 @lg:flex">
            <Logo />
            <div className="flex flex-col gap-1">
              {appTabs.map(([Icon, name, key]) => (
                <span key={name} className={`relative flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold ${key === tab ? 'bg-pale text-link' : 'text-muted'}`}><Icon size={16} aria-hidden="true" />{name}</span>
              ))}
            </div>
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {app.kind === 'tab' && (
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-card px-4 py-1 shadow-card @lg:hidden">
              <Logo />
              <Avatar name="YN" size={36} decorative />
            </div>
          )}
          {app.kind === 'lesson' && (
            <div className="flex shrink-0 items-center gap-1 border-b border-line bg-card px-2 py-1 @lg:hidden">
              <span className="flex size-11 items-center justify-center"><ChevronLeft size={22} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-muted">{app.label}</span>
              <span className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line-dark bg-card px-3.5 text-base font-bold text-link">
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="1" y="12" width="5" height="7" rx="1.5" className="fill-link" /><rect x="7.5" y="7" width="5" height="12" rx="1.5" className="fill-link" /><rect x="14" y="1" width="5" height="18" rx="1.5" fill="#F97316" /></svg>
                {app.percent}%
              </span>
            </div>
          )}
          {children}
          {app.kind === 'lesson' && (
            <div className="shrink-0 border-t border-line bg-card px-4 pt-3 pb-4">
              {!app.passed && <p className="mb-2 text-center text-sm text-muted">Pass the quick check (2 of 3 right) to continue.</p>}
              <div className="flex gap-3"><span className={`btn-outline h-13 w-2/5 sm:w-40 ${app.passed ? '' : 'opacity-50'}`}>Previous</span><span className={`btn-main h-13 flex-1 ${app.passed ? '' : 'border-transparent bg-soft text-muted'}`}>Continue</span></div>
            </div>
          )}
          {app.kind === 'tab' && (
            <div className="flex min-h-19 shrink-0 justify-around border-t border-line bg-card shadow-pop @lg:hidden">
              {appTabs.map(([Icon, , key]) => (
                <span key={key} className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${key === tab ? 'text-link' : 'text-muted'}`}>
                  <span className={`flex h-8 w-12 items-center justify-center rounded-full ${key === tab ? 'bg-pale' : ''}`}><Icon size={22} aria-hidden="true" /></span>
                  {key}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  )
}

// One demo: the frame, the screen inside it, the clock, and the places for the pointer.
// children(t, spots, size) draws the page; layer(t) draws something that sits on top of the whole screen (it does not scroll); scroll(t, size) says how far the page has scrolled.
type DemoProps = { label: string; title: string; app: App; length: number; rest: number; screen: string; scroll?: (t: number, size: { screen: number; content: number }) => number; layer?: (t: number) => React.ReactNode; children: (t: number, spots: Spots, size: { screen: number; content: number }) => React.ReactNode }
function DemoBody({ live, title, app, length, rest, screen: screenClass, scroll, layer, children }: DemoProps & { live: boolean }) {
  const calm = useReducedMotion() ?? false
  const running = useClock(live && !calm, length)
  const t = calm ? rest : running
  const screen = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const [spots, setSpots] = useState<Spots>({})
  const [size, setSize] = useState({ screen: 0, content: 0 })

  // Finds where the marked places are (and how tall the page is), now and whenever the size changes
  useLayoutEffect(() => {
    const measure = () => {
      const root = page.current
      const view = screen.current
      if (!root || !view) return
      const base = root.getBoundingClientRect()
      const scale = base.width / root.offsetWidth || 1 // below 1 when the preview is zoomed out on a wide screen
      const found: Spots = {}
      root.querySelectorAll<HTMLElement>('[data-spot]').forEach((el) => {
        const box = el.getBoundingClientRect()
        found[el.dataset.spot ?? ''] = { x: (box.left - base.left + box.width / 2) / scale, y: (box.top - base.top + box.height / 2) / scale }
      })
      setSpots(found)
      setSize({ screen: view.clientHeight, content: root.offsetHeight })
    }
    measure()
    const watcher = new ResizeObserver(measure)
    if (page.current) watcher.observe(page.current)
    if (screen.current) watcher.observe(screen.current)
    document.fonts?.ready.then(measure)
    return () => watcher.disconnect()
  }, [])

  const fade = calm ? 1 : Math.min(ramp(t, 0, 0.4), 1 - ramp(t, length - 0.5, length))
  return (
    <Frame title={title} app={app}>
      <div ref={screen} className={`relative overflow-hidden ${screenClass}`}>
        <div className="size-full" style={{ opacity: fade }}>
          <div ref={page} className="relative" style={{ transform: `translateY(${-(scroll?.(t, size) ?? 0)}px)` }}>{children(t, spots, size)}</div>
          {layer?.(t)}
        </div>
      </div>
    </Frame>
  )
}

// Builds a demo only when it is about to be scrolled to (so a phone does not draw six demos it cannot see yet); it runs while you can see it. Screen readers get the words, not the picture.
function Demo(props: DemoProps) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, 0.35)
  const near = useInView(box, 0, '400px')
  const [built, setBuilt] = useState(false)
  if (near && !built) setBuilt(true)
  return (
    <div ref={box} role="img" aria-label={props.label} className="w-full">
      {built ? <div aria-hidden="true" inert><DemoBody live={seen} {...props} /></div> : <div className={`mx-auto w-full max-w-88 sm:max-w-xl ${props.screen}`} />}
    </div>
  )
}

// The last sentence of a project lesson's practice task (written in content.json). The lesson page shows the project section in its place.
const BUILD_SENTENCE = 'Now build your own version with real data in the Build tab.'

// The real facts the demos use, from /course.json. Each project gets `unlockAt`: the number of the lesson that opens it.
type Facts = { lessons: Row[]; total: number; projects: Row[]; track: string }
function useFacts(): Facts | null {
  const course = usePublicCourse()
  // The first page is about Machine Learning (the backend's LANDING_TRACK is the same); another open track only if that one is closed
  const open: Row[] = (course?.tracks ?? []).filter((t: Row) => t.status === 'active' && t.lessons?.length)
  const track: Row | undefined = open.find((t) => t.id === 'machine-learning') ?? open[0]
  if (!track) return null
  const projectLessons: Row[] = track.lessons.filter((l: Row) => l.practice_task?.includes(BUILD_SENTENCE))
  return { lessons: track.lessons, total: track.lessons.length, track: track.title, projects: (track.projects ?? []).map((p: Row, i: number) => ({ ...p, unlockAt: projectLessons[i]?.position })) }
}

// Splits a practice task like "Do this: 1) first 2) second" into the opening words and the steps (the same rule as the real lesson page)
function practiceSteps(text: string): { intro: string; steps: string[] } {
  const starts: { at: number; length: number }[] = []
  for (const match of text.matchAll(/(^|\s)(\d{1,2})\)\s+/g)) {
    if (Number(match[2]) === starts.length + 1) starts.push({ at: match.index ?? 0, length: match[0].length })
  }
  if (starts.length < 2) return { intro: text, steps: [] }
  const steps = starts.map((start, i) => text.slice(start.at + start.length, i + 1 < starts.length ? starts[i + 1].at : text.length).trim())
  return { intro: text.slice(0, starts[0].at).trim(), steps }
}

// The bars of the lesson page for lesson number n of the course
function lessonApp(facts: Facts, lesson: Row, passed = false): App {
  return { kind: 'lesson', label: `Lesson ${lesson.position} of ${facts.total}`, percent: Math.round(((lesson.position - 1) / facts.total) * 100), passed }
}

// The page padding of a real screen
const pad = 'flex flex-col gap-4 p-4 sm:p-5'

// Demo 1: the lesson page. The pointer presses the thumbnail and the video starts.
function WatchDemo({ facts }: { facts: Facts }) {
  const lesson = facts.lessons[0]
  const tools: [typeof Play, string][] = [[RotateCcw, 'Back 10s'], [RotateCw, 'Forward 10s'], [MessageCircle, 'Ask Steppy'], [Download, 'Download'], [Share2, 'Share']]
  // The same thumbnail as the real lesson page. It is drawn once, not on every tick of the demo's clock.
  const thumb = useMemo(() => <LessonThumb title={lesson.title} moduleNumber={1} lessonNumber={1} minutes={lesson.duration_min} />, [lesson])
  return (
    <Demo label="Demo: the Skillstair lesson page. A pointer presses play, the video starts and its progress bar moves." title={`Lesson ${lesson.position}`} app={lessonApp(facts, lesson)} length={9} rest={6.5} screen="h-136 min-[380px]:h-120 sm:h-140 lg:h-132">
      {(t, spots) => {
        const started = ramp(t, 3.05, 3.4)
        return (
          <div className={pad}>
            <header className="flex flex-col gap-2">
              <p className="eyebrow">{lesson.module} · Lesson {lesson.position} of {facts.total}</p>
              <p className="h1">{lesson.title}</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                <span className="flex items-center gap-1.5"><Clock size={16} />{lesson.duration_min} min</span>
                {lesson.questions.length > 0 && <span className="flex items-center gap-1.5"><SquareCheckBig size={16} />Quick check</span>}
              </p>
            </header>
            <div data-spot="play" className="relative">
              {thumb}
              <div className="absolute inset-0 overflow-hidden rounded-3xl bg-black text-white" style={{ opacity: started }}>
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 py-3">
                  <Pause size={20} fill="currentColor" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/30"><div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${0.02 + ramp(t, 3.4, 6.5) * 0.4})` }} /></div>
                  <Volume2 size={20} /><Maximize size={20} />
                </div>
              </div>
            </div>
            <div className="-mt-1 flex flex-wrap gap-2">
              {tools.map(([Glyph, label]) => <span key={label} className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold"><Glyph size={18} />{label}</span>)}
            </div>
            <Pointer t={t} spots={spots} stops={[{ t: 0.6, at: 'play', dx: 170, dy: 150 }, { t: 2.5, at: 'play', dx: 8, dy: 26 }]} clicks={[2.9]} />
          </div>
        )
      }}
    </Demo>
  )
}

// A tiny copy of the lesson outline's staircase: one step for each lesson. Orange = climbed, paler = the next step, a dark dot stands on the newest step.
function MiniStairs({ done, total, standing }: { done: number; total: number; standing: number }) {
  const height = 56
  const bar = (i: number) => (height * (25 + (75 * (i + 1)) / total)) / 100
  return (
    <div className="relative" style={{ height: height + 12 }}>
      <div className="absolute inset-x-0 bottom-0 flex items-end" style={{ height }}>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="px-px" style={{ width: `${100 / total}%`, height: bar(i) }}><div className={`h-full rounded-t-sm ${i < done ? 'bg-accent' : i === done ? 'bg-accent/45' : 'bg-soft'}`} /></div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 flex justify-center" style={{ width: `${100 / total}%`, transform: `translateX(${standing * 100}%)` }}>
        <span className="block size-3.5 rounded-full border-2 border-white bg-night shadow-sm shadow-night/40" style={{ transform: `translateY(${-bar(Math.round(standing)) - 2}px)` }} />
      </div>
    </div>
  )
}

// Demo 2: the quick check, with the real question and options. The pointer answers, presses "Check my answers", and the next lesson opens.
function QuizDemo({ facts, sample }: { facts: Facts; sample: Row }) {
  const lesson = facts.lessons[0]
  const next = facts.lessons[1]
  const questions: Row[] = lesson.questions.slice(0, QUICK_CHECK_SIZE)
  const picks: number[] = sample.demo_answers ?? []
  const right: number = picks[0] ?? sample.correct
  return (
    <Demo
      label="Demo: the quick check. A pointer picks an answer and presses Check my answers. A banner says You passed and the next lesson opens, and the lesson count goes up by one."
      title={`Lesson ${lesson.position}`} app={lessonApp(facts, lesson)} length={10} rest={8} screen="h-96 sm:h-112"
      scroll={(t, size) => ramp(t, 3.0, 3.9) * Math.max(0, size.content - size.screen)}
      layer={(t) => {
        const open = t >= 6.3
        const done = open ? 1 : 0
        return (
          <div className="absolute inset-0 bg-page" style={{ opacity: ramp(t, 5.3, 5.8), visibility: t < 5.2 ? 'hidden' : 'visible' }}>
            <div className={pad}>
              <div role="status" className="flex items-center gap-3 rounded-xl bg-sky p-4 text-accent-text">
                <Steppy mood="celebrate" size={88} decorative still />
                <span className="flex items-center gap-2 text-base font-semibold"><LockOpen size={28} className="shrink-0" aria-hidden="true" /><span>You got 3 of 3. You passed! The next lesson is open.</span></span>
              </div>
              <div className="flex flex-col gap-3">
                <div>
                  <p className="eyebrow">Your climb</p>
                  <p className="font-heading text-base leading-snug font-semibold">{facts.track}</p>
                </div>
                <MiniStairs done={done} total={facts.total} standing={0} />
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between text-base">
                    <span className="font-semibold">{done} of {facts.total} lessons done</span>
                    <span className="font-heading font-semibold text-link">{Math.round((done / facts.total) * 100)}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-soft"><div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${ramp(t, 6.3, 7.1) / facts.total})` }} /></div>
                </div>
              </div>
              <div className="relative flex min-h-14 items-center gap-3 rounded-2xl px-2.5 py-2">
                <span className="absolute inset-0 rounded-2xl bg-sky" style={{ opacity: open ? 1 - ramp(t, 6.4, 8.2) : 0 }} />
                <span className={`relative flex size-9 shrink-0 items-center justify-center rounded-xl ${open ? 'bg-pale text-link' : 'bg-soft text-muted'}`}><Play size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" /></span>
                <span className="relative min-w-0 flex-1">
                  <span className="block text-base leading-snug font-semibold">{next.title}</span>
                  <span className="block text-xs text-muted">{next.duration_min} min{next.questions.length > 0 && ' · Quick check'}</span>
                </span>
                <span className="relative flex shrink-0 items-center">{open ? <span className="text-xs font-semibold text-link">Open</span> : <Lock size={18} className="text-muted" aria-hidden="true" />}</span>
              </div>
            </div>
          </div>
        )
      }}
    >
      {(t, spots) => {
        const picked = t >= 2.55
        const hover = between(t, 1.9, 2.55)
        const pressedOption = between(t, 2.45, 2.62)
        const ready = picked
        const hoverButton = between(t, 4.4, 5.0)
        const pressedButton = between(t, 4.95, 5.12)
        return (
          <div className={pad}>
            <section className="card flex flex-col gap-6 lg:p-4" aria-label="Quick check">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-pale text-link"><SquareCheckBig size={22} aria-hidden="true" /></span>
                <div>
                  <p className="eyebrow">Quick check</p>
                  <p className="text-sm text-muted">{questions.length} questions. Get 2 right to pass. Try again as often as you like.</p>
                </div>
              </div>
              {questions.map((q, n) => (
                <fieldset key={q.id} className="flex flex-col gap-2.5">
                  <legend className="mb-2.5 font-heading text-base leading-snug font-semibold"><span className="mr-2 text-link">{n + 1}.</span>{q.question}</legend>
                  {q.options.map((option: string, i: number) => {
                    const on = n === 0 ? picked && i === right : i === picks[n]
                    const lift = n === 0 && i === right && hover
                    return (
                      <label key={option} data-spot={n === 0 && i === right ? 'answer' : undefined} className={`option ${lift ? 'border-line-dark bg-pale' : ''}`} style={{ transform: `scale(${n === 0 && i === right && pressedOption ? 0.985 : 1})` }}>
                        <input type="radio" name={`demo-q${q.id}`} checked={on} onChange={() => undefined} tabIndex={-1} className="radio" />
                        <span className="flex-1">{option}</span>
                      </label>
                    )
                  })}
                </fieldset>
              ))}
              <div className="flex flex-col gap-2">
                <p className="small text-center text-muted">{ready ? 3 : 2} of {questions.length} answered</p>
                <button type="button" data-spot="check" tabIndex={-1} disabled={!ready} className={`btn-main h-14 text-base ${hoverButton || pressedButton ? 'bg-brand-dark' : ''} ${pressedButton ? 'border-b-2' : ''}`}>Check my answers</button>
              </div>
            </section>
            <Pointer t={t} spots={spots} stops={[{ t: 0.6, at: 'answer', dx: 150, dy: 110 }, { t: 1.9, at: 'answer', dx: 30, dy: 4 }, { t: 3.2, at: 'check', dx: 60, dy: -90 }, { t: 4.4, at: 'check', dx: 20, dy: 4 }]} clicks={[2.5, 5.0]} />
          </div>
        )
      }}
    </Demo>
  )
}

// Demo 3: the practice task of a lesson that has a project: the real steps as a checklist, then the button to that lesson's project.
function PracticeDemo({ facts }: { facts: Facts }) {
  const lesson = facts.lessons.find((l) => l.practice_task?.includes(BUILD_SENTENCE)) ?? facts.lessons[0]
  const { intro, steps } = practiceSteps((lesson.practice_task ?? '').replace(BUILD_SENTENCE, '').split('Check your answers')[0].trim())
  const ticks = [1.6, 2.8]
  return (
    <Demo label="Demo: the practice task of a lesson as a checklist. A pointer ticks two steps, then the page scrolls to the button that opens this lesson's project." title={`Lesson ${lesson.position}`} app={lessonApp(facts, lesson, true)} length={10} rest={8} screen="h-96 sm:h-112"
      scroll={(t, size) => ramp(t, 3.6, 5.6) * Math.max(0, size.content - size.screen)}>
      {(t, spots) => (
        <div className={pad}>
          <section className="card flex flex-col gap-4 lg:p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky text-accent-text"><ClipboardCheck size={22} /></span>
              <div>
                <p className="eyebrow">Practice</p>
                <p className="h3">Try it yourself</p>
              </div>
            </div>
            {intro && <p>{intro}</p>}
            <p className="small font-semibold text-muted">{ticks.filter((at) => t >= at).length} of {steps.length} steps done</p>
            <ol className="flex flex-col gap-2">
              {steps.map((step, i) => {
                const on = i < ticks.length && t >= ticks[i]
                return (
                  <li key={step} className={`flex items-start gap-3 rounded-2xl border-2 p-3 ${on ? 'border-transparent bg-pale' : 'border-line bg-card'}`}>
                    <input type="checkbox" data-spot={i < ticks.length ? `tick${i}` : undefined} checked={on} onChange={() => undefined} className="check mt-0.5" />
                    <span className={`min-w-0 flex-1 break-words ${on ? 'text-muted' : ''}`}><span className="mr-1.5 font-heading font-semibold text-link">{i + 1}.</span>{step}</span>
                  </li>
                )
              })}
            </ol>
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <p className="h3">Now build your own version</p>
              <p className="text-muted">Use real data and send it for review. Once approved, you can add it to your CV.</p>
              <span data-spot="open" className="btn-outline mt-1 sm:w-auto sm:self-start sm:px-6">Open this project</span>
            </div>
          </section>
          <Pointer t={t} spots={spots} stops={[{ t: 0.4, at: 'tick0', dx: 160, dy: 100 }, { t: 1.5, at: 'tick0', dx: 2, dy: 2 }, { t: 2.7, at: 'tick1', dx: 2, dy: 2 }, { t: 5.8, at: 'open', dx: 80, dy: -80 }, { t: 6.8, at: 'open', dx: 20, dy: 6 }]} clicks={[...ticks, 7.2]} />
        </div>
      )}
    </Demo>
  )
}

// The three CV designs, as on the CV screen (name, what it says under the choice, and how the sheet looks)
const cvLooks = [
  { label: 'Classic', about: 'Centred name, lines between sections', head: 'text-center', name: 'text-title text-[#0B1533]', title: 'border-b border-[#CBD2E0] text-[#0B1533]', gap: 'gap-3' },
  { label: 'Modern', about: 'Left aligned, orange headings', head: '', name: 'text-title text-[#C2410C]', title: 'text-[#C2410C]', gap: 'gap-4' },
  { label: 'Compact', about: 'Smaller text, fits more on a page', head: '', name: 'text-section text-[#0B1533]', title: 'border-b border-[#CBD2E0] text-[#0B1533]', gap: 'gap-2' },
]

// Demo 4: three real screens one after another: Build (the three projects), the Portfolio and the CV builder.
// The portfolio and CV show what Skillstair fills in by itself once the projects are approved, with "Your Name" where the learner's name goes.
function BuildDemo({ facts }: { facts: Facts }) {
  const skills = [...new Set<string>(facts.lessons.map((l) => l.module))]
  return (
    <Demo label="Demo: the Build screen with the three projects, then the portfolio with its skills and projects, then the CV builder switching between its three templates." title="Build" app={{ kind: 'tab', tab: 'Build' }} length={14} rest={9} screen="h-96 sm:h-112"
      scroll={(t, size) => (t < 4 ? ramp(t, 1.2, 2.8) * Math.max(0, size.content - size.screen) : 0)}>
      {(t, spots) => {
        const screen = t < 4 ? 'build' : t < 8 ? 'portfolio' : 'cv'
        const look = t < 10 ? 0 : t < 12 ? 1 : 2
        const cv = cvLooks[look]
        if (screen === 'build') {
          return (
            <div className={pad}>
              <div>
                <p className="h1">Build</p>
                <p className="mt-1 text-muted">0 of {facts.projects.length} projects finished. They make up your portfolio.</p>
              </div>
              {facts.projects.map((p) => (
                <div key={p.title} className="rounded-3xl border border-dashed border-line-dark p-5">
                  <p className="eyebrow">Project {p.position}{p.capstone && ' · Capstone'}</p>
                  <p className="h3 mt-1">{p.title}</p>
                  {p.unlockAt && <p className="mt-2 flex items-start gap-1.5 text-muted"><Lock size={16} className="mt-1 shrink-0" />Finish Lesson&nbsp;{p.unlockAt} first, then this opens.</p>}
                </div>
              ))}
              <div data-spot="portfolio" className="card flex items-center justify-between gap-4">
                <span><span className="h3 block">Portfolio</span><span className="text-muted">Private. Turn on your public link when you are ready.</span></span>
                <ChevronRight size={20} className="shrink-0 text-muted" />
              </div>
              <div className="card flex items-center justify-between gap-4">
                <span><span className="h3 block">CV builder</span><span className="text-muted">Write your CV and save it as a PDF. Only you can see it.</span></span>
                <ChevronRight size={20} className="shrink-0 text-muted" />
              </div>
              <Pointer t={t} spots={spots} stops={[{ t: 2.2, at: 'portfolio', dx: 90, dy: -140 }, { t: 3.3, at: 'portfolio', dx: 0, dy: 6 }]} clicks={[3.6]} />
            </div>
          )
        }
        if (screen === 'portfolio') {
          return (
            <div className={pad} style={{ opacity: ramp(t, 4, 4.4) }}>
              <div className="card flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <Avatar name="YN" size={64} decorative />
                  <div><p className="h1">Your Name</p><p className="text-muted">{facts.track} learner</p></div>
                </div>
                <div className="flex flex-col gap-2 border-t border-line pt-4">
                  <p className="h3">Skills</p>
                  <div className="flex flex-wrap gap-2">{skills.map((skill) => <span key={skill} className="rounded-full border border-line px-3 py-1.5 text-sm">{skill}</span>)}</div>
                </div>
                <div className="flex flex-col gap-2 border-t border-line pt-4">
                  <p className="h3">Projects</p>
                  {facts.projects.map((p) => <p key={p.title} className="font-semibold">{p.title}</p>)}
                </div>
              </div>
              <span className="btn-main">Build your CV</span>
              <span className="btn-outline">Save portfolio as PDF</span>
            </div>
          )
        }
        return (
          <div className={pad} style={{ opacity: ramp(t, 8, 8.4) }}>
            <p className="h1">Your CV</p>
            <div className="grid grid-cols-3 gap-2">
              {cvLooks.map((other, i) => (
                <span key={other.label} data-spot={`look${i}`} className={`option justify-center gap-1.5 px-1 font-semibold ${i === look ? 'border-brand bg-pale' : ''}`}>{other.label}</span>
              ))}
            </div>
            <p className="-mt-2 text-sm text-muted">{cv.about}</p>
            <div className={`flex flex-col rounded-md bg-white p-5 text-[#0B1533] ring-1 ring-[#CBD2E0] ${cv.gap}`}>
              <p className={`font-heading font-bold ${cv.head} ${cv.name}`}>Your Name</p>
              {([['Projects', facts.projects.map((p) => p.title)], ['Skills', [skills.join(', ')]]] as [string, string[]][]).map(([heading, lines]) => (
                <div key={heading} className="flex flex-col gap-1">
                  <p className={`pb-1 text-sm font-bold uppercase ${cv.title}`}>{heading}</p>
                  {lines.map((line) => <p key={line} className="text-sm">{line}</p>)}
                </div>
              ))}
            </div>
            <span className="btn-outline">Download PDF</span>
            <Pointer t={t} spots={spots} stops={[{ t: 8.6, at: 'look1', dx: 80, dy: 150 }, { t: 9.8, at: 'look1', dx: 0, dy: 6 }, { t: 11.8, at: 'look2', dx: 0, dy: 6 }]} clicks={[10, 12]} />
          </div>
        )
      }}
    </Demo>
  )
}

// The certificate drawing is loaded only when the visitor gets close to it (it has its own fonts and a QR maker)
const CertificateSheet = lazy(() => import('./Certificate').then((file) => ({ default: file.CertificateSheet })))

// Cleans what the visitor typed into the name box: plain text only (no tags or control characters), single spaces, at most 40 characters
function cleanName(typed: string) {
  return typed.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').slice(0, 40)
}

// Step 5: the real certificate design with a "Type your name" box. The name appears on it as you type. Nothing is saved or sent anywhere.
function CertificatePreview({ facts }: { facts: Facts }) {
  const [typed, setTyped] = useState('')
  const [cheerFor, setCheerFor] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const near = useInView(box, 0, '500px')
  const [wasNear, setWasNear] = useState(false)
  if (near && !wasNear) setWasNear(true)
  const name = cleanName(typed).trim() || 'Your Name'
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const cheer = cheerFor !== '' && cheerFor === typed

  // A little cheer from Steppy a moment after the visitor stops typing (not while they are still typing)
  useEffect(() => {
    if (!cleanName(typed).trim()) return
    const wait = window.setTimeout(() => setCheerFor(typed), 900)
    const stop = window.setTimeout(() => setCheerFor(''), 3200)
    return () => { window.clearTimeout(wait); window.clearTimeout(stop) }
  }, [typed])

  return (
    <div ref={box} className="mx-auto flex w-full max-w-2xl flex-col gap-3">
      <div className="relative">
        <div className="overflow-hidden rounded-md shadow-lift ring-1 ring-night/30">
          {wasNear ? (
            <Suspense fallback={<div className="aspect-[297/210] bg-[#FAFAF8]" />}>
              <CertificateSheet name={name} track={facts.track || 'Your track'} date={today} id="SAMPLE" sample skills={[...new Set<string>(facts.lessons.map((l) => l.module))]} projects={facts.projects.map((p) => p.title)} />
            </Suspense>
          ) : <div className="aspect-[297/210] bg-[#FAFAF8]" />}
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-card p-3 text-ink shadow-card sm:p-4">
        <Steppy mood={cheer ? 'celebrate' : 'wave'} decorative className="h-14 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor="cert-name" className="text-sm font-semibold">Type your name</label>
          <input id="cert-name" type="text" value={typed} onChange={(event) => setTyped(cleanName(event.target.value))} maxLength={40} autoComplete="off" autoCapitalize="words" spellCheck={false}
            placeholder="Your Name" className="min-h-12 w-full rounded-xl border-2 border-line-dark bg-card px-3 text-base text-ink placeholder:text-hint focus-visible:border-brand" />
          <p className="text-sm leading-snug text-muted">{cheer ? `Nice, ${cleanName(typed).trim().split(' ')[0]}! Yours comes with a link anyone can check.` : 'Yours comes with a link anyone can check.'} <span className="whitespace-nowrap">Nothing is saved.</span></p>
        </div>
      </div>
    </div>
  )
}

// A headline whose words fade from light grey to full colour as the visitor scrolls it up the screen. The browser does it by itself with a CSS scroll timeline
// (see "scroll-word" in index.css): only opacity changes, nothing runs in JavaScript. A browser without scroll timelines, or a device set to "reduce motion",
// simply shows the words in full colour.
function ScrollWords({ text }: { text: string }) {
  const words = text.split(' ')
  return (
    <span className="scroll-words">
      {words.map((word, i) => (
        <span key={i}>
          <span className="scroll-word" style={{ '--w': i, '--n': words.length } as React.CSSProperties}>{word}</span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  )
}

// The side note: the Ask Steppy panel with a voice note, as in the real app: record, send, the words appear under the recording, then Steppy answers word by word.
// The words are the public sample question and the answer is its real explanation. Nothing is recorded and no AI is called.
function AskDemo({ sample }: { sample: Row }) {
  const question: string = sample.question
  const words = String(sample.explanation).split(' ')
  const chips = ['Which track should I start?', 'Explain this lesson simply', "What's wrong with my code?", 'Any grants or tech events now?']
  const bubble = (mine: boolean) => `max-w-[92%] px-4 py-3.5 text-base leading-snug ${mine ? 'self-end rounded-3xl rounded-br-md bg-brand text-white' : 'min-w-0 max-w-full rounded-3xl rounded-bl-md border border-line bg-card'}`
  return (
    <Demo label="Demo: the Ask Steppy panel. A voice note is recorded and sent, its words appear, and the answer arrives word by word." title="Ask Steppy" app={{ kind: 'none' }} length={11} rest={9} screen="h-120">
      {(t, spots) => {
        const recording = between(t, 1.2, 4.1)
        const turning = between(t, 4.1, 4.8)
        const sent = t >= 4.8
        const shown = sent ? clamp(Math.floor((t - 5.8) * 12), 0, words.length) : 0
        const seconds = clamp(Math.floor(t - 1.2), 0, 3)
        return (
          <div className="flex h-120 flex-col bg-card">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Steppy mood="avatar" size={52} decorative still />
              <div>
                <p className="h3">Ask Steppy</p>
                <p className="text-xs text-muted">Lessons, code, where to start, opportunities</p>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col justify-end gap-3.5 overflow-hidden px-4 py-3">
              <div className="flex max-w-[96%] items-end gap-2 self-start">
                <Steppy mood="avatar" size={36} decorative still className="mb-1" />
                <div className={bubble(false)}>Hi there! I'm Steppy. I can explain lessons, help with your code, suggest where to start, and find grants, internships and tech events from our own list. What do you need?</div>
              </div>
              {sent && (
                <div className="flex max-w-[96%] items-end gap-2 self-end">
                  <div className={bubble(true)}>
                    <div className="mb-2 flex items-center gap-3 border-b border-white/25 pb-2">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-[#9A3412]"><Play size={18} fill="currentColor" strokeWidth={0} /></span>
                      <span className="text-sm font-semibold">Voice note · 0:03</span>
                    </div>
                    {question}
                  </div>
                  <Avatar name="YN" size={32} decorative className="mb-1" />
                </div>
              )}
              {sent && shown === 0 && (
                <div className="flex items-end gap-2 self-start">
                  <Steppy mood="think" size={52} decorative still className="mb-1" />
                  <div className="flex items-center gap-1.5 rounded-3xl border border-line bg-card px-4 py-4">
                    {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-muted" style={{ opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - i * 1.1)) }} />)}
                  </div>
                </div>
              )}
              {shown > 0 && (
                <div className="flex max-w-[96%] items-end gap-2 self-start">
                  <Steppy mood="avatar" size={36} decorative still className="mb-1" />
                  <div className={bubble(false)}>{words.slice(0, shown).join(' ')}</div>
                </div>
              )}
            </div>
            <div className="border-t border-line bg-card p-3">
              <div className="mb-2.5 flex max-h-12 flex-wrap gap-2 overflow-hidden pb-1">
                {chips.map((c) => <span key={c} className="flex min-h-11 shrink-0 items-center rounded-full border border-line-dark bg-card px-4 text-sm font-semibold">{c}</span>)}
              </div>
              {recording || turning ? (
                <div className="flex min-h-13 flex-wrap items-center justify-end gap-2.5">
                  <p className="mr-auto flex items-center gap-2 font-semibold">
                    {recording && <span className="size-3 rounded-full bg-danger-text" />}
                    {recording ? <>Recording <span className="tabular-nums">0:0{seconds} / 1:00</span></> : 'Turning your voice into words...'}
                  </p>
                  {recording && <><span className="flex min-h-11 items-center rounded-2xl border border-line-dark px-4 font-semibold">Cancel</span><span data-spot="send" className="flex min-h-11 items-center rounded-2xl bg-brand px-5 font-semibold text-white">Send</span></>}
                </div>
              ) : (
                <div className="flex items-end gap-2.5">
                  <div className="input flex min-h-13 flex-1 items-center rounded-2xl py-1.5"><span className="leading-tight text-muted">Ask about a lesson, your code, or opportunities...</span></div>
                  <span data-spot="mic" className="flex size-13 shrink-0 items-center justify-center rounded-2xl border border-line-dark bg-card"><Mic size={22} /></span>
                  <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-brand text-white opacity-50"><Send size={22} /></span>
                </div>
              )}
              <p className="mt-1.5 text-xs text-muted">Your recording is turned into text and not saved.</p>
            </div>
            {t < 1.2 && <Pointer t={t} spots={spots} stops={[{ t: 0.3, at: 'mic', dx: -140, dy: -90 }, { t: 1.0, at: 'mic', dx: 2, dy: 2 }]} clicks={[1.1]} />}
            {recording && <Pointer t={t} spots={spots} stops={[{ t: 1.4, at: 'send', dx: -130, dy: -80 }, { t: 3.6, at: 'send', dx: 4, dy: 4 }]} clicks={[3.9]} />}
          </div>
        )
      }}
    </Demo>
  )
}

// The five steps in the order a learner really goes through them (lesson page, quick check, practice, Build/portfolio, certificate), zig-zag:
// the words on one side and a gradient panel with a demo of the real app on the other
const how: { title: React.ReactNode; text: string; Mock: (props: { facts: Facts; sample: Row }) => React.ReactNode }[] = [
  { title: <>Watch a short lesson</>, text: 'Every lesson is a short video. Watch it on your phone or your laptop, or download it and watch with no internet.', Mock: WatchDemo },
  { title: <>Pass the quick check</>, text: 'Answer three questions. Get 2 right and the next lesson opens, your step fills up a little and Steppy cheers. Finish every lesson in a module to climb to the next step. Not yet? Try again as often as you like.', Mock: QuizDemo },
  { title: <>Practise what you learned</>, text: 'Each lesson has a short practice task. Tick off the steps as you go. Some lessons lead straight into a project.', Mock: PracticeDemo },
  { title: <>Build your portfolio and CV</>, text: 'Build three projects with the AI coach. Share your portfolio with a link, and write your CV in the CV builder.', Mock: BuildDemo },
  { title: <ScrollWords text="Earn your certificate" />, text: "Finish the lessons, pass the final quiz and get all 3 projects approved. Your certificate has its own ID and a QR code, so anyone can check it's real. Try the design below with your own name.", Mock: CertificatePreview },
]

// A grey box the size of a demo, shown while the lesson facts load (so the page does not jump)
const demoSpace = <div className="mx-auto h-120 w-full max-w-88 rounded-2xl bg-white/10 sm:max-w-xl" />

// How it works: five steps, zig-zag, then a small side note about Ask Steppy (not a step: you can use it at any time)
function HowSteps() {
  const facts = useFacts()
  const { data: sample } = useGet('/api/public/sample-question')
  return (
    <div className="flex flex-col gap-12 lg:gap-20">
      <ol className="flex flex-col gap-12 lg:gap-24">
        {how.map((step, i) => (
          <li key={i} className="grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
            <m.div {...reveal()} className={`flex flex-col gap-3 ${i % 2 ? 'lg:order-2' : ''}`}>
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand font-heading text-base font-semibold text-white">{i + 1}</span>
              <h3 className="font-heading text-section font-semibold tracking-tight">{step.title}</h3>
              <p className="max-w-md leading-relaxed text-muted">{step.text}</p>
            </m.div>
            <Fluid className="mx-auto w-full rounded-3xl p-3 shadow-card sm:p-8 lg:max-w-112 lg:p-6">{facts && (sample || step.Mock !== QuizDemo) ? <step.Mock facts={facts} sample={sample ?? {}} /> : demoSpace}</Fluid>
          </li>
        ))}
      </ol>
      <m.aside {...reveal()} aria-label="Ask Steppy" className="mx-auto grid w-full max-w-5xl items-center gap-5 rounded-3xl border border-line bg-wash p-5 sm:p-6 lg:grid-cols-[1fr_1.3fr] lg:gap-10 lg:p-8">
        <div className="flex flex-col gap-3">
          <Steppy mood="think" decorative className="h-16 self-start" />
          <h3 className="h2">Stuck? Ask Steppy anytime.</h3>
          <p className="leading-relaxed text-muted">Type your question, or record a voice note in English. Steppy answers from the Skillstair lessons, not from the internet.</p>
        </div>
        <Fluid className="mx-auto w-full rounded-2xl p-3 sm:p-6 lg:max-w-112">{sample ? <AskDemo sample={sample} /> : demoSpace}</Fluid>
      </m.aside>
    </div>
  )
}

// A picture for each kind of opportunity (the same ones the real Opportunities screen uses)
const typeIcons: Record<string, LucideIcon> = { Job: Briefcase, Internship: GraduationCap, Training: GraduationCap, Grant: Award, Event: CalendarDays }

// A copy of the real Opportunities screen: search, filters and the first cards. Only real listings from our own list.
function OpportunitiesDemo({ cards }: { cards: Row[] }) {
  return (
    <Demo label="Demo: the Opportunities screen with a search bar, filters and opportunity cards. A pointer moves over the first card." title="Opportunities" app={{ kind: 'tab', tab: 'Opportunities' }} length={9} rest={6.5} screen="h-96 sm:h-120" scroll={(t, size) => ramp(t, 4.4, 5.6) * Math.max(0, size.content - size.screen)}>
      {(t, spots) => (
        <div className={pad}>
          <div>
            <p className="h1">Opportunities</p>
            <p className="mt-1 text-muted">Each one was checked by a person and links to its official page.</p>
          </div>
          <div className="relative">
            <Search size={20} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <div className="input flex items-center pl-12 text-hint">Search jobs, grants, events</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="input flex h-11 w-auto items-center gap-2">All types<ChevronDown size={16} /></span>
            {['Remote', 'Closing soon'].map((name) => <span key={name} className="flex min-h-11 items-center rounded-full border border-line-dark bg-card px-4 text-sm font-semibold">{name}</span>)}
          </div>
          <div className="flex flex-col gap-4">
            {cards.map((o, n) => {
              const Glyph = typeIcons[o.type] ?? Briefcase
              const show = ramp(t, 0.5 + n * 0.45, 1.1 + n * 0.45)
              return (
                <div key={o.id} data-spot={`card${n}`} className="card flex gap-4" style={{ opacity: show, transform: `translateY(${(1 - show) * 14 - (n === 0 && t >= 3.4 ? 2 : 0)}px)` }}>
                  {o.flyer_url ? <img src={o.flyer_url} alt="" width="56" height="56" loading="lazy" decoding="async" className="size-14 shrink-0 rounded-2xl object-cover" /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-wash text-muted"><Glyph size={24} /></span>}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="eyebrow">{o.type}{o.location && ` · ${o.location}`}</p>
                    <p className="h3">{o.title}</p>
                    <p className="text-muted">{o.organisation}</p>
                    {o.event_text && <p className="font-semibold">{o.event_text}</p>}
                    <p className={`mt-2 text-sm ${o.deadline_text ? 'font-semibold text-link' : 'text-muted'}`}>{o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline'}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <Pointer t={t} spots={spots} stops={[{ t: 2.0, at: 'card0', dx: 150, dy: 110 }, { t: 3.4, at: 'card0', dx: 40, dy: 8 }]} clicks={[]} />
        </div>
      )}
    </Demo>
  )
}

// "Then, take your next step.": the Opportunities screen with the newest real listings (at most 3) and a button into the app.
// With no listings (or none loaded) there is no preview: we never draw made-up ones.
function OpportunitiesSection() {
  const { data: list, error } = useGet('/api/public/opportunities')
  const loggedIn = useLoggedIn()
  if (!list && !error) return null
  const cards: Row[] = Array.isArray(list) ? list.slice(0, 3) : []
  return (
    <Section id="opportunities" label="Opportunities" title="Then, take your next step." intro="Jobs, internships, grants and tech events are listed here once a person has checked them." tint>
      <m.div {...reveal()} className="flex flex-col items-center gap-6">
        {cards.length > 0 && <Fluid className="w-full rounded-3xl p-3 shadow-card sm:p-8 lg:max-w-112 lg:p-6"><OpportunitiesDemo cards={cards} /></Fluid>}
        <Link to={loggedIn ? '/opportunities' : '/signup'} className="btn-main sm:w-auto sm:px-10">Explore opportunities</Link>
      </m.div>
    </Section>
  )
}

// "Try a real question": one real question from Lesson 1. Visitors answer without an account, and Steppy reacts. Nothing is sent or saved.
function TryQuestion() {
  const { data: q } = useGet('/api/public/sample-question')
  const [picked, setPicked] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  if (!q) return null
  const right = checked && picked === q.correct
  const mood = !checked ? 'think' : right ? 'celebrate' : 'encourage'
  const says = !checked ? 'Have a go! Pick the answer you think is right.' : right ? "Yes, that's it! You've got this." : "So close! Have another look. You've got this."

  return (
    <Section id="try" label="Give it a go" title="Try a real question" intro="It's from Lesson 1. No sign-up needed.">
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <SteppySays mood={mood} steppyClass="h-28" className="gap-3 lg:flex-col lg:items-start">{says}</SteppySays>
        <form onSubmit={(e) => { e.preventDefault(); if (picked !== null) setChecked(true) }} className="card flex flex-col gap-4 lg:p-6">
          <fieldset className="flex flex-col gap-3" disabled={checked}>
            <legend className="mb-1 text-xs font-semibold tracking-widest text-link uppercase">From Lesson&nbsp;1: {q.lesson}</legend>
            <p className="font-heading text-base leading-snug font-semibold">{q.question}</p>
            {q.options.map((option: string, i: number) => (
              <label key={i} className={`option ${checked && i === q.correct ? 'border-brand bg-pale' : ''}`}>
                <input type="radio" name="try" value={i} checked={picked === i} onChange={() => setPicked(i)} className="size-5 shrink-0 accent-brand" />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
          {!checked && <button type="submit" disabled={picked === null} className="btn-main">Check my answer</button>}
          {checked && (
            <div role="status" className="flex flex-col gap-3">
              <p className={`flex items-center gap-2 rounded-xl p-3 text-base font-semibold ${right ? 'bg-sky text-accent-text' : 'bg-danger-tint text-danger-text'}`}>
                {right ? <Check size={20} aria-hidden="true" /> : null}{right ? 'Right!' : `The answer is: ${q.options[q.correct]}`}
              </p>
              <p className="leading-relaxed text-muted">{q.explanation}</p>
              <p className="font-heading text-base font-semibold">Want more? Start with Lesson 1.</p>
              <StartButton className="btn-main" />
              <button type="button" onClick={() => { setPicked(null); setChecked(false) }} className="link self-start">Try again</button>
            </div>
          )}
        </form>
      </div>
    </Section>
  )
}

// "Watch Lesson 1": a visitor can watch the first lesson without an account. The quick check, saving progress and Lesson 2 need an account.
// Before play it shows the same designed thumbnail as every lesson (LessonThumb). The video has NO address until the visitor presses it,
// so no video data is loaded before that. If the lesson has no video yet, the whole section stays hidden (we never show a made-up video).
function TryLesson() {
  const { data: lesson } = useGet('/api/public/first-lesson')
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [covered, setCovered] = useState(true)
  const [ended, setEnded] = useState(false)

  // Gives the video its address and plays it (this runs from a tap, so the browser allows it)
  function start() {
    setStarted(true)
    setLoading(true)
  }

  // As soon as the video has its address, play. If the browser refuses, the thumbnail stays so a second tap works.
  useEffect(() => {
    if (started) video.current?.play().catch(() => setLoading(false))
  }, [started])

  if (!lesson?.video_url) return null
  const title = `Lesson\u00a01: ${lesson.title}`

  return (
    <Section id="lesson1" label="Watch Lesson 1" title="Watch Lesson 1 right now" intro="No sign-up needed. Press play and see how a Skillstair lesson feels." tint>
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10">
        <div className="relative">
          <video ref={video} controls={started} playsInline preload="none" poster={lesson.code ? `/posters/${lesson.code}.webp` : undefined} crossOrigin={lesson.captions_url ? 'anonymous' : undefined} src={started ? lesson.video_url : undefined}
            onPlaying={() => { setLoading(false); setCovered(false) }} onEnded={() => setEnded(true)} aria-label={title} className="aspect-video w-full rounded-3xl bg-night shadow-card">
            {lesson.captions_url && started && <track kind="captions" srcLang="en" label="English" src={lesson.captions_url} />}
          </video>
          <div inert={!covered} className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${covered ? '' : 'pointer-events-none opacity-0'}`}>
            <LessonThumb title={lesson.title} moduleNumber={lesson.module_number} lessonNumber={lesson.lesson_number} minutes={lesson.duration_min} loading={loading} onPlay={() => (started ? (setLoading(true), video.current?.play().catch(() => setLoading(false))) : start())} className="h-full" />
          </div>
        </div>
        <div className="card flex flex-col gap-3 lg:p-6">
          <h3 className="h2">{ended ? 'Nice one! That was Lesson 1.' : 'Like what you see?'}</h3>
          <p className="leading-relaxed text-muted">To take the quick check, save your progress or open Lesson&nbsp;2, you'll need an account. It only takes a minute.</p>
          <StartButton className="btn-main" />
        </div>
      </div>
    </Section>
  )
}

// A learner's round profile photo, or their initials when they have none (or the photo cannot load).
// decorative: the words next to it already say who it is, so screen readers skip it.
export function Avatar({ name, url, size = 40, decorative = false, className = '' }: { name: string; url?: string; size?: number; decorative?: boolean; className?: string }) {
  const [broken, setBroken] = useState('') // the address that failed to load
  const box = { width: size, height: size }
  if (url && broken !== url) {
    return <img src={url} alt={decorative ? '' : `Profile photo of ${name || 'the learner'}`} onError={() => setBroken(url)} style={box} className={`shrink-0 rounded-full bg-sky object-cover ${className}`} />
  }
  return (
    <span aria-hidden="true" style={{ ...box, fontSize: Math.round(size * 0.36) }} className={`flex shrink-0 items-center justify-center rounded-full bg-sky font-semibold text-accent-text ${className}`}>
      {name.trim().slice(0, 2).toUpperCase() || '?'}
    </span>
  )
}

// The words of the first headline. The text is in the page from the start (screen readers read it as one sentence); with motion allowed, each word fades in
// while rising 12px, 60ms after the one before (the CSS is "hero-word" in index.css; with "reduce motion" on, nothing moves). The "tail" words stay on one line.
function HeroWords({ words, tail }: { words: string[]; tail: string[] }) {
  // The space sits outside the moving word (a space at the end of an inline-block would be dropped)
  const word = (text: string, i: number) => <span key={i}><span className="hero-word" style={{ '--i': i } as React.CSSProperties}>{text}</span>{' '}</span>
  return (
    <>
      {words.map(word)}
      <span className="whitespace-nowrap">{tail.map((text, i) => word(text, words.length + i))}</span>
    </>
  )
}

// The main button of the first page: "Start learning", or "Go to my lessons" for somebody who is already signed in
function StartButton({ text = 'Start learning', className }: { text?: string; className: string }) {
  const loggedIn = useLoggedIn()
  return <Link to={loggedIn ? '/learn' : '/signup'} className={className}>{loggedIn ? 'Go to my lessons' : text}</Link>
}

// The phone menu of the first page (under 768px wide): a button with three lines opens a panel that slides in from the right with the page links, "Sign in" and the
// main button. It closes with the X, by tapping outside it, or with Escape; Tab stays inside while it is open, and the focus goes back to the button when it closes.
function PhoneMenu() {
  const loggedIn = useLoggedIn()
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    // The page behind does not scroll, and the first thing to reach is the X
    const html = document.documentElement
    html.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    const button = opener.current
    const close = () => setOpen(false)
    // Escape closes; Tab and Shift+Tab go round inside the panel
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      if (event.key !== 'Tab' || !panel.current) return
      const things = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href], button'))
      const first = things[0]
      const last = things[things.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    // A wide screen shows the links in the bar, so the panel has to go away
    const wide = window.matchMedia('(min-width: 768px)')
    wide.addEventListener('change', close)
    document.addEventListener('keydown', onKey)
    return () => {
      html.style.overflow = ''
      wide.removeEventListener('change', close)
      document.removeEventListener('keydown', onKey)
      button?.focus()
    }
  }, [open])

  const row = 'flex min-h-12 items-center rounded-xl px-3 text-base font-semibold hover:bg-pale'
  return (
    <div className="md:hidden">
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-haspopup="dialog" className="flex size-11 items-center justify-center rounded-xl text-ink hover:bg-pale">
        <Menu size={26} aria-hidden="true" />
      </button>
      {open && createPortal(
        // Drawn straight in the page body: the top bar has a blur effect, and inside it a "fixed" panel would only be as big as the bar
        <div className="landing fixed inset-0 z-50 md:hidden">
          <div onClick={() => setOpen(false)} aria-hidden="true" className="menu-scrim absolute inset-0 bg-night/60" />
          <div ref={panel} role="dialog" aria-modal="true" aria-label="Menu" className="menu-panel absolute inset-y-0 right-0 flex h-dvh w-[min(19rem,82vw)] flex-col gap-2 overflow-y-auto bg-card p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop">
            <div className="flex items-center justify-between gap-2">
              <Logo />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex size-11 items-center justify-center rounded-xl text-ink hover:bg-pale"><X size={26} aria-hidden="true" /></button>
            </div>
            <nav aria-label="Page sections" className="mt-4 flex flex-col gap-1">
              <a href="#how" onClick={() => setOpen(false)} className={row}>How it works</a>
              <a href="#opportunities" onClick={() => setOpen(false)} className={row}>Opportunities</a>
              <a href="#faq" onClick={() => setOpen(false)} className={row}>FAQ</a>
              {!loggedIn && <Link to="/signup?mode=in" className={row}>Sign in</Link>}
            </nav>
            <StartButton className="btn-main mt-auto h-14" />
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

// ---------- Terms and Privacy (/terms and /privacy, open to everyone) ----------
// Plain words about what the app really does. When the app changes (what it collects, or an outside service), change these words and the date.

const LEGAL_UPDATED = '31 December 2026'
const CONTACT_EMAIL = 'support@skillstair.app'

// One part of a legal page: a title, then paragraphs (a list inside a list is shown as bullet points)
type LegalPart = [title: string, ...blocks: (string | string[])[]]

const TERMS: LegalPart[] = [
  ['Who can use Skillstair',
    'You must be at least 13 years old. If you are under 18, you need permission from a parent or guardian, and they should read these Terms and the Privacy Policy with you.',
    'By using Skillstair, you agree to these Terms.'],
  ['Your account',
    'Use your real name, because it is printed on your certificate. Keep your password and sign-in codes to yourself. One account is for one person. Tell us if you think someone else is using your account.'],
  ['Fair use', 'Please do not:', [
    'break, overload or copy the service, or try to see other people\'s private information',
    'upload or publish anything illegal, harmful, hateful or sexual, or anything that is not yours to share',
    'pretend to be another person',
    'use Steppy or the Project Coach for anything except learning and careers',
  ], 'There are limits on how often you can use the AI features. We may pause an account that breaks these Terms.'],
  ['Honest project work',
    'Projects, quick checks and the final quiz must be your own work. You may ask Steppy or the Coach for help, but do not hand in work that someone else made. Do not invent experience or results on your CV or portfolio. We may reject a project that is not yours.'],
  ['Certificates',
    'A certificate shows that you completed the steps of a Skillstair track. It is not a school or government qualification, and it does not promise you a job or an admission.',
    'Anyone who has your certificate ID or link can check it. They see your name, track, date, skills and the titles of your approved projects. We may remove a certificate that was earned dishonestly.'],
  ['Portfolios and takedown',
    'Your portfolio is private until you publish it or turn on its public link. You are responsible for what you put in it. Do not include another person\'s details or pictures without their permission.',
    `We may take a portfolio down if it breaks these Terms. We will show you the reason on your portfolio form. If you think we were wrong, or you want to report a portfolio, email ${CONTACT_EMAIL}.`],
  ['AI answers can be wrong',
    'Steppy, the Project Coach and the CV check use AI. Their answers can be wrong or out of date. Check important things yourself, and read every CV suggestion before you use it.'],
  ['Opportunities',
    'We add opportunities by hand and write down how we checked each one. They are run by other organisations, and details can change. Read the official page before you apply. Never pay money to anyone who says they can get you a place through Skillstair.'],
  ['Changes and problems',
    'Skillstair is new. It can have mistakes or be unavailable, and features can change. Keep your own copy of important work.',
    'If we change these Terms, we change the date at the top. Nigerian law applies to these Terms. Nothing here takes away rights that the law gives you.'],
]

const PRIVACY: LegalPart[] = [
  ['What this covers',
    `This page explains what Skillstair does with your information. Skillstair decides how it is used. For any question or request, email ${CONTACT_EMAIL}.`,
    'You must be at least 13. If you are under 18, you need permission from a parent or guardian. They can email us about your information too. We do not ask for ID documents.'],
  ['What we collect', [
    'Account: your name, email and password. The sign-in service stores the password in scrambled form. If you use Google, we get your name, email and profile photo.',
    'Your choices: track, goal, study hours, settings and profile photo.',
    'Learning: finished lessons, quick check and final quiz answers and scores, project work, certificate, saved opportunities and requests to be told about new tracks.',
    'Chats: your questions to Steppy and the Project Coach, and their answers.',
    'What you write and upload: your CV, portfolio details and pictures. This can include your phone, email, WhatsApp, city, education and work. Location data is removed from portfolio pictures.',
    'Technical: the services that run Skillstair keep ordinary logs, such as your IP address, the time and the page or request. We also record when you reach the AI question limit.',
  ]],
  ['Why we use it',
    'To run your account, save your progress, check projects, make your certificate, CV and portfolio, give AI help that fits you, keep the service safe and fix problems.',
    'We use it because it is needed to give you the service you asked for, to protect the service, and because you choose to give the optional details. Where a learner is under 18, we rely on the permission of a parent or guardian.',
    'We do not sell your information. The app has no advertising or tracking tools.'],
  ['Who receives it', 'Other companies help us run Skillstair:', [
    'Supabase: database, sign-in and picture storage.',
    'Render: runs our server. Cloudflare: serves the website and the lesson videos.',
    'Google: only if you choose to sign in with Google.',
    'Our email service: sends your sign-in code and password emails.',
    'Groq: runs the AI, as explained below.',
    'WhatsApp: only if you tap "Talk to a mentor". It opens with a message naming your lesson; the mentor then sees your number, your WhatsApp profile and what you send.',
  ], 'These companies may process your information outside Nigeria.',
    'The people who run Skillstair can see learner accounts, progress and project work, and can reach the database to run the service.'],
  ['AI and voice',
    'When you ask Steppy, Groq receives your question, recent messages, your first name, goal, study hours, track, progress and quick check results, and lesson information. The Project Coach sends your recent messages about that project.',
    '"Check my CV" sends your CV writing and the job advert you paste. We try to remove your name, email, phone and links first, but we cannot promise to catch everything.',
    'A voice note is sent to Groq to be turned into words. Skillstair does not save the recording. The words are saved as part of your chat.',
    'Do not type passwords or private details into the chat.'],
  ['What is public', [
    'Your certificate check page: anyone with the ID or link sees your name, track, date, skills and approved project titles.',
    'Your portfolio, only when you publish it or turn on its public link: anyone with the link can see your name, photo, skills, approved projects (including the work you handed in) and certificate. Everything you publish from the portfolio form is public, including any phone number, email or WhatsApp you typed.',
    'Your profile photo: anyone who has the picture\'s web address can open it.',
  ], 'Your chats and CV are not public. You can make your portfolio private again at any time, but we cannot remove copies other people already saved.'],
  ['On your device',
    'The app keeps your sign-in, settings, unsaved portfolio draft and downloaded lessons in your browser. Signing out removes the sign-in and portfolio drafts, and asks about downloads. Other settings stay until you clear your browser data.'],
  ['How long we keep it',
    'We keep your account information until you ask us to delete it. There is no automatic deletion date. Some copies may stay for a while in backups and logs kept by the companies above. We may keep a short record of actions our admins took, such as taking down a portfolio.'],
  ['Your choices and rights',
    'You can change many details in the app. To get a copy of your information, correct it, delete your account, object to how we use it or withdraw permission, email ' + CONTACT_EMAIL + ' from the email of your account. There is no delete button in the app yet, so we do this by hand. Deleting your account also removes your certificate, so its check page stops working.',
    'These rights come from the Nigeria Data Protection Act 2023. If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission.'],
  ['Changes', 'If we change this policy, we change the date at the top.'],
]

// The Terms page or the Privacy Policy page
export function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const title = kind === 'terms' ? 'Terms of use' : 'Privacy Policy'
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [kind])
  return (
    <div className="page-narrow px-5 py-6 lg:py-10">
      <Link to="/" aria-label="Skillstair home" className="flex min-h-11 w-fit items-center"><Logo /></Link>
      <main className="flex flex-col gap-6 leading-relaxed [overflow-wrap:anywhere]">
        <div>
          <h1 className="h1">{title}</h1>
          <p className="mt-2 text-sm text-muted">Last updated: {LEGAL_UPDATED}</p>
        </div>
        {(kind === 'terms' ? TERMS : PRIVACY).map(([heading, ...blocks]) => (
          <section key={heading} className="flex flex-col gap-3 border-t border-line pt-5">
            <h2 className="h3">{heading}</h2>
            {blocks.map((block, i) => (typeof block === 'string' ? <p key={i}>{block}</p> : <ul key={i} className="flex list-disc flex-col gap-2 pl-5">{block.map((item) => <li key={item}>{item}</li>)}</ul>))}
          </section>
        ))}
      </main>
      <nav aria-label="Legal" className="flex flex-wrap gap-x-6 border-t border-line pt-3">
        <Link to={kind === 'terms' ? '/privacy' : '/terms'} className="link">{kind === 'terms' ? 'Privacy Policy' : 'Terms of use'}</Link>
        <a href={`mailto:${CONTACT_EMAIL}`} className="link">{CONTACT_EMAIL}</a>
      </nav>
    </div>
  )
}

// The first page: what Skillstair is, how it works, and where to start
export default function Welcome() {
  const loggedIn = useLoggedIn()
  // The top bar is a little see-through with a soft blur; after a small scroll it gets slimmer and gains a thin line
  const [small, setSmall] = useState(false)
  useEffect(() => {
    const onScroll = () => setSmall(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div className="landing">
      {/* The bar is fixed (it floats over the page), so this empty block keeps its place and the page never jumps when the bar gets slimmer */}
      <div aria-hidden="true" className="h-14 pt-[env(safe-area-inset-top)]" />
      <header className={`fixed inset-x-0 top-0 z-20 pt-[env(safe-area-inset-top)] backdrop-blur-md ${small ? 'border-b border-line bg-card/80' : 'border-b border-transparent bg-card/50'}`}>
        <div className={`wrap flex items-center justify-between gap-4 ${small ? 'h-12' : 'h-14'}`}>
          <Link to="/" aria-label="Skillstair home" className="flex min-h-11 items-center"><Logo /></Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-base font-semibold text-muted md:flex">
            <a href="#how" className="flex min-h-11 items-center hover:text-link">How it works</a>
            <a href="#opportunities" className="flex min-h-11 items-center hover:text-link">Opportunities</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-link">Questions</a>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {!loggedIn && <Link to="/signup?mode=in" className="link px-3 text-base whitespace-nowrap">Sign in</Link>}
            <StartButton className="btn-main h-11 min-h-11 w-auto px-5 text-base whitespace-nowrap" />
          </div>
          <PhoneMenu />
        </div>
      </header>

      <section className="bg-card pt-6 lg:pt-12">
        <div className="wrap flex flex-col items-center text-center">
          <h1 className="display max-w-3xl"><HeroWords words={['Learn', 'machine', 'learning,', 'one', 'small', 'step']} tail={['at', 'a', 'time.']} /></h1>
          <p className="lead hero-fade mt-3 text-balance" style={{ '--d': '0.5s' } as React.CSSProperties}>Short video lessons, a friendly helper called Steppy and three real projects for your portfolio. It works on your phone.</p>
          <div className="hero-fade mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row" style={{ '--d': '0.62s' } as React.CSSProperties}>
            <StartButton className="btn-main sm:w-auto sm:px-8" />
            {!loggedIn && <Link to="/signup?mode=in" className="btn-outline sm:w-auto sm:px-6">I have an account</Link>}
          </div>
        </div>
        <div className="wrap mt-10 lg:mt-12">
          <Fluid className="mx-auto max-w-4xl rounded-3xl px-4 pt-6 shadow-lift sm:px-10 sm:pt-12 lg:max-w-176 lg:pt-10">
            <div className="hero-up" style={{ '--d': '0.72s' } as React.CSSProperties}><HomeMock /></div>
          </Fluid>
        </div>
      </section>

      <TryQuestion />

      <TryLesson />

      <Section id="how" label="How it works" title="Five small steps, one at a time">
        <HowSteps />
      </Section>

      <OpportunitiesSection />

      <Section id="faq" label="Questions" title="Good to know before you start">
        <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
          {faqs.map((f, i) => (
            <m.details key={f.q} {...reveal(i % 2)} className="group rounded-2xl border border-line bg-card px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <Plus size={22} className="shrink-0 text-link group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="pb-4 leading-relaxed text-muted">{f.a}</p>
            </m.details>
          ))}
        </div>
      </Section>

      <section className="bg-card py-12 lg:py-16">
        <div className="wrap">
          <m.div {...reveal()}>
            <Fluid className="flex flex-col items-start gap-6 rounded-3xl p-8 text-white shadow-lift lg:flex-row lg:items-center lg:justify-between lg:p-14">
              <h2 className="max-w-xl font-heading text-title font-semibold tracking-tight"><ScrollWords text="Ready for your first step?" /></h2>
              <StartButton className="btn-light lg:w-auto lg:px-8" />
            </Fluid>
          </m.div>
        </div>
      </section>

      <footer className="bg-night py-10 text-sm text-onnavy">
        <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <Logo light />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
            <a href="#how" className="flex min-h-11 items-center hover:text-white">How it works</a>
            <a href="#opportunities" className="flex min-h-11 items-center hover:text-white">Opportunities</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-white">Questions</a>
            {!loggedIn && <Link to="/signup?mode=in" className="flex min-h-11 items-center hover:text-white">Sign in</Link>}
            <Link to={LEGAL_LINKS.terms} className="flex min-h-11 items-center hover:text-white">Terms</Link>
            <Link to={LEGAL_LINKS.privacy} className="flex min-h-11 items-center hover:text-white">Privacy</Link>
          </nav>
          <p>© Skillstair</p>
        </div>
      </footer>
    </div>
  )
}
