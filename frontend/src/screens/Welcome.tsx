import { Link } from 'react-router-dom'
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Clock, Menu, Plus, X } from 'lucide-react'
import { glue, useGet, useInView, useLoggedIn, usePublicCourse, type Row } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'

// Questions people ask before they start. Only true answers.
const faqs = [
  { q: 'Is it really free?', a: 'Yes. Everything here is free right now.' },
  { q: "I've never coded before. Can I do this?", a: 'Yes. We start from the very beginning and go one small step at a time.' },
  { q: 'Can I learn on my phone?', a: 'Yes. Skillstair works on any phone, and you can download lessons to watch offline.' },
  { q: 'What if I fail a quiz?', a: 'No stress. Retake it as many times as you like. Get 2 out of 3 right to move on.' },
  { q: 'Do I get a certificate?', a: 'Yes, when you finish the track.' },
]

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
export function StairMascot({ className = 'h-10 lg:h-14' }: { className?: string }) {
  return <Steppy mood="wave" className={className} decorative />
}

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
      <span className={`font-heading text-xl font-semibold tracking-tighter sm:text-2xl ${light ? 'text-white' : 'text-ink'}`}>skillstair</span>
    </div>
  )
}

// One section of the page: a title, a short line under it, then the content
function Section({ id, title, intro, tint, children }: { id: string; title: string; intro?: string; tint?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 border-t border-line py-12 lg:py-20 ${tint ? 'bg-wash' : 'bg-card'}`}>
      <div className="wrap flex flex-col gap-8">
        <div className="flex max-w-2xl flex-col gap-2">
          <h2 className="h1">{title}</h2>
          {intro && <p className="lead">{intro}</p>}
        </div>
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
// With onPlay it is one big button ("Play Module 2 · Lesson 3: title"); `loading` shows a spinner while the video starts; `soon` says the video is not ready yet.
export function LessonThumb({ title, moduleNumber, lessonNumber, minutes, size = 'big', onPlay, loading = false, soon = false, className = '' }: { title: string; moduleNumber?: number; lessonNumber?: number; minutes?: number | null; size?: 'big' | 'small'; onPlay?: () => void; loading?: boolean; soon?: boolean; className?: string }) {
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
          <span className="text-[length:max(10.5px,1.9cqw)] font-bold tracking-[0.14em] text-[#C2410C] uppercase">{kicker}</span>
          <span className="flex min-h-0 flex-1 items-center justify-center py-[0.8cqw]">
            <span className="max-w-[64cqw] font-heading leading-[1.12] font-bold tracking-tight text-balance text-[#0B1533]" style={{ fontSize: `max(14px, ${titleSize}cqw)` }}>{glue(title)}</span>
          </span>
          {soon ? <span className="rounded-full bg-white px-[1.8em] py-[0.7em] text-[length:max(13px,2cqw)] font-semibold text-night shadow-card ring-1 ring-[#CBD2E0]">Video coming soon</span> : disc}
          <span className="mt-[1.8cqw] flex w-full items-center justify-between text-[length:max(11px,1.9cqw)] font-semibold">
            <span className="flex items-center gap-[0.45em] text-[#475467]">{minutes ? <><Clock aria-hidden="true" className="size-[1.2em]" />{minutes}&nbsp;min</> : null}</span>
            <ThumbLogo />
          </span>
        </span>
      </>
    )
  const frame = `thumb group @container relative block aspect-video w-full overflow-hidden bg-[#FAFAF8] text-left text-[#0B1533] ring-1 ring-[#CBD2E0] ${size === 'small' ? 'rounded-lg' : 'rounded-3xl shadow-pop'} ${className}`
  if (onPlay) {
    return <button type="button" onClick={onPlay} disabled={loading} aria-busy={loading} aria-label={label} className={`${frame} cursor-pointer`}>{inner}</button>
  }
  return <span aria-hidden={size === 'small' ? 'true' : undefined} role={size === 'small' ? undefined : 'img'} aria-label={size === 'small' ? undefined : `${kicker}: ${title}`} className={frame}>{inner}</span>
}

// The page tools/make_posters.py photographs: /poster/<lesson id> shows ONE lesson's thumbnail at 1280 x 720, nothing else. It reads the public course file.
export function PosterPage({ code }: { code: string }) {
  const course = usePublicCourse()
  const lessons: Row[] = (course?.tracks ?? []).flatMap((t: Row) => (t.status === 'active' ? t.lessons : []))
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


// The certificate drawing is loaded only when the visitor gets close to it (it has its own fonts and a QR maker)
const CertificateSheet = lazy(() => import('./Certificate').then((file) => ({ default: file.CertificateSheet })))

// Cleans what the visitor typed into the name box: plain text only (no tags or control characters), single spaces, at most 40 characters
function cleanName(typed: string) {
  return typed.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').slice(0, 40)
}

// The real certificate design with a "Type your name" box. It is marked SAMPLE, and nothing is saved or sent anywhere.
function CertificatePreview() {
  const course = usePublicCourse()
  const track: string = course?.tracks?.find((t: Row) => t.status === 'active')?.title ?? 'Your track'
  const [typed, setTyped] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const near = useInView(box, 0, '500px')
  const [wasNear, setWasNear] = useState(false)
  if (near && !wasNear) setWasNear(true)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const blank = <div className="aspect-[297/210] bg-[#FBF7EC]" />

  return (
    <Section id="certificate" title="A certificate anyone can check" intro="Finish the lessons, pass the final quiz and the capstone project. Your certificate has its own ID and a QR code.">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <div className="flex flex-col gap-2">
          <label htmlFor="cert-name" className="text-sm font-semibold">Try the design with your name</label>
          <input id="cert-name" type="text" value={typed} onChange={(event) => setTyped(cleanName(event.target.value))} maxLength={40} autoComplete="off" autoCapitalize="words" spellCheck={false} placeholder="Your Name" className="input" />
          <p className="text-sm text-muted">This is a sample. Nothing you type is saved.</p>
        </div>
        <div ref={box} className="overflow-hidden rounded-md border border-line-dark">
          {wasNear ? <Suspense fallback={blank}><CertificateSheet name={cleanName(typed).trim() || 'Your Name'} track={track} date={today} id="SAMPLE" sample /></Suspense> : blank}
        </div>
      </div>
    </Section>
  )
}

// The four things a learner does, in order. Plain words, only what the app really does.
const steps = [
  { title: 'Watch a short lesson', text: 'A video with captions you can turn on. Each lesson has a practice task.' },
  { title: 'Pass the quick check', text: 'Answer three questions. Get 2 right and the next lesson opens.' },
  { title: 'Build three projects', text: 'An AI coach gives hints. Share your portfolio with a link, or save it as a CV.' },
  { title: 'Earn your certificate', text: 'Stuck on the way? Ask Steppy, who answers from the Skillstair lessons.' },
]

// How it works: four numbered steps in a row
function HowSteps() {
  return (
    <Section id="how" title="How it works" tint>
      <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex flex-col gap-2 border-t-2 border-line-dark pt-4">
            <span className="font-heading text-sm font-semibold text-link">Step {i + 1}</span>
            <h3 className="h3">{step.title}</h3>
            <p className="leading-relaxed text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

// The newest real opportunities (at most 3), or a plain line when none are open. Nothing here is ever made up.
function OpportunitiesSection() {
  const { data: list, error, reload } = useGet('/api/public/opportunities')
  const loggedIn = useLoggedIn()
  const shown: Row[] = Array.isArray(list) ? list.slice(0, 3) : []
  return (
    <Section id="opportunities" title="Then, take your next step" intro="Jobs, internships, grants and tech events. A person checks each one before it is listed.">
      {error ? <LoadError text={error} retry={reload} /> : !list ? <div className="h-32 rounded-2xl skeleton" role="status" aria-label="Getting things ready..." /> : shown.length === 0 ? (
        <p className="rounded-2xl border border-line p-4 text-muted">No listings are open right now. New ones appear here as we check them.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {shown.map((o) => (
            <li key={o.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <p className="h3">{o.title}</p>
                <p className="text-muted">{o.organisation} · {o.type}{o.location && ` · ${o.location}`}</p>
              </div>
              <p className="shrink-0 text-sm font-semibold">{o.event_text || (o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline')}</p>
            </li>
          ))}
        </ul>
      )}
      <Link to={loggedIn ? '/opportunities' : '/signup'} className="btn-outline sm:w-fit sm:px-6">See opportunities</Link>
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
  const says = !checked ? 'Pick the answer you think is right.' : right ? "Yes, that's it." : 'So close. Have another look.'

  return (
    <Section id="try" title="Try a real question" intro="It is from Lesson 1. No sign-up needed.">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <SteppySays mood={mood} steppyClass="h-24" className="gap-3 lg:flex-col lg:items-start">{says}</SteppySays>
        <form onSubmit={(e) => { e.preventDefault(); if (picked !== null) setChecked(true) }} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-3" disabled={checked}>
            <legend className="mb-3 font-heading text-xl leading-snug font-semibold">{q.question}</legend>
            {q.options.map((option: string, i: number) => (
              <label key={i} className={`option ${checked && i === q.correct ? 'border-brand bg-pale' : ''}`}>
                <input type="radio" name="try" value={i} checked={picked === i} onChange={() => setPicked(i)} className="radio" />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
          {!checked && <button type="submit" disabled={picked === null} className="btn-outline sm:w-fit sm:px-6">Check my answer</button>}
          {checked && (
            <div role="status" className="flex flex-col items-start gap-2">
              <p className={`flex items-center gap-2 self-stretch rounded-xl p-3 font-semibold ${right ? 'bg-sky text-accent-text' : 'bg-danger-tint text-danger-text'}`}>
                {right && <Check size={20} aria-hidden="true" />}{right ? 'Right!' : `The answer is: ${q.options[q.correct]}`}
              </p>
              <p className="leading-relaxed text-muted">{q.explanation}</p>
              <button type="button" onClick={() => { setPicked(null); setChecked(false) }} className="link">Try again</button>
            </div>
          )}
        </form>
      </div>
    </Section>
  )
}

// Lesson 1, playable without an account (it stands beside the headline). Before play it shows the same thumbnail as every lesson.
// The video has NO address until the visitor presses it, so no video data is loaded before that. With no video yet, nothing is shown.
function TryLesson({ lesson }: { lesson: Row }) {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [covered, setCovered] = useState(true)
  const [ended, setEnded] = useState(false)

  // As soon as the video has its address, play. If the browser refuses, the thumbnail stays so a second tap works.
  useEffect(() => {
    if (started) video.current?.play().catch(() => setLoading(false))
  }, [started])

  // Gives the video its address (first tap) or plays it again
  function play() {
    setLoading(true)
    if (!started) setStarted(true)
    else video.current?.play().catch(() => setLoading(false))
  }

  return (
    <figure className="flex flex-col gap-3">
      <div className="relative">
        <video ref={video} controls={started} playsInline preload="none" poster={lesson.code ? `/posters/${lesson.code}.webp` : undefined} crossOrigin={lesson.captions_url ? 'anonymous' : undefined} src={started ? lesson.video_url : undefined}
          onPlaying={() => { setLoading(false); setCovered(false) }} onEnded={() => setEnded(true)} aria-label={`Lesson 1: ${lesson.title}`} className="aspect-video w-full rounded-3xl bg-night">
          {lesson.captions_url && started && <track kind="captions" srcLang="en" label="English" src={lesson.captions_url} />}
        </video>
        <div inert={!covered} className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${covered ? '' : 'pointer-events-none opacity-0'}`}>
          <LessonThumb title={lesson.title} moduleNumber={lesson.module_number} lessonNumber={lesson.lesson_number} minutes={lesson.duration_min} loading={loading} onPlay={play} className="h-full shadow-none!" />
        </div>
      </div>
      <figcaption className="text-sm text-muted">{ended ? 'That was Lesson 1. A free account opens the quick check and Lesson 2.' : 'Lesson 1. Watch it now, no account needed.'}</figcaption>
    </figure>
  )
}

// The top of the first page: what Skillstair is, the one main button, and Lesson 1
function Hero() {
  const { data: lesson, error } = useGet('/api/public/first-lesson')
  const video = lesson?.video_url
  return (
    <section className="bg-card py-10 lg:py-20">
      <div className={`wrap grid items-center gap-8 ${video || (!lesson && !error) ? 'lg:grid-cols-2 lg:gap-12' : ''}`}>
        <div className="flex flex-col items-start gap-5">
          <h1 className="display">Learn machine learning, one small step at a time.</h1>
          <p className="lead">Short video lessons and three real projects for your portfolio. Free to start, and it works on your phone.</p>
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <Link to="/signup" className="btn-main h-13 sm:w-auto sm:px-8">Start learning free</Link>
            <Link to="/signup?mode=in" className="link justify-center">I have an account</Link>
          </div>
        </div>
        {video ? <TryLesson lesson={lesson} /> : !lesson && !error ? <div className="aspect-video rounded-3xl skeleton" role="status" aria-label="Getting Lesson 1 ready..." /> : null}
      </div>
    </section>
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

// The phone menu of the first page (under 768px wide): a button with three lines opens a panel that slides in from the right with the page links, "Sign in" and the
// main button. It closes with the X, by tapping outside it, or with Escape; Tab stays inside while it is open, and the focus goes back to the button when it closes.
function PhoneMenu() {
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

  const row = 'flex min-h-12 items-center rounded-xl px-3 text-lg font-semibold hover:bg-pale'
  return (
    <div className="md:hidden">
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-haspopup="dialog" className="flex size-11 items-center justify-center rounded-xl text-ink hover:bg-pale">
        <Menu size={26} aria-hidden="true" />
      </button>
      {open && createPortal(
        // Drawn straight in the page body: the top bar has a blur effect, and inside it a "fixed" panel would only be as big as the bar
        <div className="fixed inset-0 z-50 md:hidden">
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
              <Link to="/signup?mode=in" className={row}>Sign in</Link>
            </nav>
            <Link to="/signup" className="btn-main mt-auto h-14 text-lg">Start learning free</Link>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

// The first page: what Skillstair is, how it works, and where to start
export default function Welcome() {
  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-line bg-card pt-[env(safe-area-inset-top)]">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Skillstair home" className="flex min-h-11 items-center"><Logo /></Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-[15px] font-semibold text-muted md:flex">
            <a href="#how" className="flex min-h-11 items-center hover:text-link">How it works</a>
            <a href="#opportunities" className="flex min-h-11 items-center hover:text-link">Opportunities</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-link">Questions</a>
          </nav>
          <div className="hidden items-center gap-4 md:flex">
            <Link to="/signup?mode=in" className="link text-[15px] whitespace-nowrap">Sign in</Link>
            <Link to="/signup" className="btn-main h-11 min-h-11 w-auto px-5 text-[15px] whitespace-nowrap">Start free</Link>
          </div>
          <PhoneMenu />
        </div>
      </header>

      <main>
        <Hero />
        <HowSteps />
        <TryQuestion />
        <CertificatePreview />
        <OpportunitiesSection />
        <Section id="faq" title="Questions" tint>
          <div className="max-w-3xl divide-y divide-line border-y border-line">
            {faqs.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold hover:text-link">
                  {f.q}
                  <Plus size={20} className="shrink-0 text-link group-open:rotate-45" aria-hidden="true" />
                </summary>
                <p className="pb-4 leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <Link to="/signup" className="btn-main h-13 sm:w-fit sm:px-8">Start learning free</Link>
        </Section>
      </main>

      <footer className="bg-night py-10 text-sm text-onnavy">
        <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <Logo light />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
            <a href="#how" className="flex min-h-11 items-center hover:text-white">How it works</a>
            <a href="#opportunities" className="flex min-h-11 items-center hover:text-white">Opportunities</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-white">Questions</a>
            <Link to="/signup?mode=in" className="flex min-h-11 items-center hover:text-white">Sign in</Link>
          </nav>
          <p>© Skillstair</p>
        </div>
      </footer>
    </div>
  )
}
