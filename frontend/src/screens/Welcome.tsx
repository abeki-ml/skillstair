import { Link } from 'react-router-dom'
import { useRef, useState } from 'react'
import { Check, Flame, Lock, LockOpen, Moon, MousePointer2, Play, Plus, Sun, Zap } from 'lucide-react'
import { m } from 'motion/react'
import { setTheme, useGet, useInView, useTheme, type Row } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'

// The tracks. Only the first one is open for now.
const tracks = [
  { name: 'Machine Learning', open: true, text: 'Learn to build models that make predictions from data, from your first dataset to a model running in an app.' },
  { name: 'Digital Marketing with AI', open: false, text: '' },
  { name: 'Data Analysis', open: false, text: '' },
  { name: 'AI Automation & Agents', open: false, text: '' },
  { name: 'AI Engineering', open: false, text: '' },
]

// The three portfolio projects of the Machine Learning track
const projects = [
  { name: 'House price prediction', text: 'Predict what a house will sell for from its size, rooms, location and age.' },
  { name: 'Customer churn prediction', text: 'Find which customers are likely to leave a telecom company, and who to contact first.' },
  { name: 'Credit risk prediction', text: 'The capstone. Build a well-tested model, check that it treats groups fairly and explain its decisions.', capstone: true },
]

// What makes an opportunity on Skillstair different
const checks = [
  'A person adds every opportunity. Nothing is copied in automatically.',
  'Every one has a "How we checked it" note you can read.',
  'You always get the official link. Expired ones are hidden.',
]

// Questions people ask before they start
const faqs = [
  { q: 'Who is Skillstair for?', a: 'Young people in Nigeria who want to learn one digital skill and show real work to employers. You do not need experience to start.' },
  { q: 'Do I need a laptop?', a: 'A phone is fine for watching the videos. A laptop is recommended for the practice tasks and the projects.' },
  { q: 'Do I need to know how to code?', a: 'The Machine Learning track is for beginners. A little Python helps, but you learn step by step.' },
  { q: 'What does the AI Project Coach do?', a: 'It gives hints and asks good questions while you build your projects. It does not hand you the finished solution, so the work and the learning stay yours.' },
  { q: 'How do I get the certificate?', a: 'Finish most of the chapters, pass the final quiz and pass the capstone project. Your certificate has an ID that anyone can check on Skillstair.' },
  { q: 'Are the opportunities real?', a: 'Every opportunity is added by a person, with a note on how it was checked. We never invent opportunities, deadlines or links.' },
  { q: 'Can I look around before I sign up?', a: 'Yes. You can read this page, see the tracks and try a sample question. Create a free account to open the lessons, projects and opportunities.' },
]

// The little Steppy who stands on a step of a staircase (every staircase uses it: Home, Learn, the level-up screen and the first page)
export function StairMascot({ className = 'h-10 lg:h-14' }: { className?: string }) {
  return <Steppy mood="wave" className={className} decorative />
}

// The sun or moon button: one tap flips between light and dark (a moon while the page is light, a sun while it is dark).
// It saves exactly what you picked, so it never goes back to "follow the phone" by itself. The tooltip shows on a laptop only.
export function ThemeToggle({ tip = 'below', className = '' }: { tip?: 'above' | 'below'; className?: string }) {
  const { dark } = useTheme()
  const Glyph = dark ? Sun : Moon
  // The icon turns into place after a change (not when the page first opens)
  const [seen, setSeen] = useState(dark)
  const [turns, setTurns] = useState(0)
  if (seen !== dark) {
    setSeen(dark)
    setTurns(turns + 1)
  }
  return (
    <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className={`group relative flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-pale hover:text-link ${className}`}>
      <Glyph key={turns} size={22} aria-hidden="true" className={turns > 0 ? 'theme-icon' : ''} />
      <span aria-hidden="true" className={`pointer-events-none absolute right-0 z-30 hidden rounded-lg bg-night px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 lg:block ${tip === 'above' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>{dark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}

// Slides up and fades in on page load (delay in seconds)
const enter = (delay: number) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay } })

// Slides up and fades in when scrolled into view; a bigger number waits a little longer (cards rise one after another)
const reveal = (i = 0) => ({ initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.45, delay: Math.min(i, 5) * 0.08 } })

// The Skillstair logo: six blocks and the word
export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" width="32" height="32" className="text-link" role="img" aria-label="Skillstair logo">
        <g fill={light ? '#FFFFFF' : 'currentColor'}>
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className={`font-heading text-xl font-extrabold tracking-tighter sm:text-2xl ${light ? 'text-white' : 'text-ink'}`}>skillstair</span>
    </div>
  )
}

// One section of the page: a small label, a title, then the content
function Section({ id, label, title, tint, children }: { id: string; label: string; title: string; tint?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 py-16 lg:py-24 ${tint ? 'bg-pale' : 'bg-card'}`}>
      <div className="wrap flex flex-col gap-8 lg:gap-12">
        <m.div {...reveal()} className="flex max-w-2xl flex-col gap-2">
          <p className="eyebrow">{label}</p>
          <h2 className="h1">{title}</h2>
        </m.div>
        {children}
      </div>
    </section>
  )
}

// A panel with the soft flowing gradient behind it (the picture is in public/illustrations, the slow drift is in index.css).
// "shape" picks the picture: wide (default), tall or card. The panel is deep blue in light and dark mode. The drift runs only while the panel is on screen.
export function Fluid({ shape = 'wide', className = '', children }: { shape?: 'wide' | 'tall' | 'card'; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, 0.01)
  return <div ref={box} data-live={seen ? '1' : '0'} className={`fluid ${shape === 'wide' ? '' : 'fluid-' + shape} ${className}`}>{children}</div>
}

// A picture of the Home progress card (your staircase, streak and XP), built from the same pieces as the real Home screen. Decoration only.
export function ProgressMock({ className = '' }: { className?: string }) {
  const heights = [44, 60, 78, 96, 114]
  return (
    <div aria-hidden="true" className={`card flex w-full max-w-sm flex-col gap-4 text-ink shadow-pop lg:p-6 ${className}`}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Your staircase</p>
          <p className="h2">Step 3 of 5</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="chip min-h-8 bg-accent-tint text-accent-text"><Flame size={16} />5-day streak</span>
          <span className="chip min-h-8 bg-pale text-link"><Zap size={16} />240 XP</span>
        </div>
      </div>
      <div className="relative" style={{ height: 172 }}>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: 114 }}>
          {heights.map((h, i) => (
            <div key={h} style={{ height: h }} className={`flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-bold ${i < 2 ? 'bg-accent text-accent-ink' : i === 2 ? 'bg-accent-tint text-accent-text ring-2 ring-accent' : 'bg-soft text-muted'}`}>{i + 1}</div>
          ))}
        </div>
        <div className="absolute flex justify-center" style={{ left: '40%', width: '20%', bottom: heights[2] - 2 }}>
          <Steppy mood="wave" decorative still className="h-14" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-sm font-semibold"><span>Up next: Where ML is used</span><span className="text-link">40%</span></div>
        <div className="h-2.5 overflow-hidden rounded-full bg-soft"><div className="h-full w-2/5 rounded-full bg-brand" /></div>
      </div>
    </div>
  )
}

// Wraps one demo. It is built only when it is about to be scrolled to (so a phone does not draw four demos it cannot see yet),
// it plays while you can see it and pauses when you scroll away (index.css: .demo[data-live]). Screen readers get the words, not the picture.
function Demo({ label, children }: { label: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, 0.4)
  const near = useInView(box, 0, '400px')
  const [built, setBuilt] = useState(false)
  if (near && !built) setBuilt(true)
  return (
    <div ref={box} data-live={seen ? '1' : '0'} role="img" aria-label={label} className="demo flex min-h-72 w-full justify-center">
      {built && <div aria-hidden="true" className="flex w-full justify-center">{children}</div>}
    </div>
  )
}

// Demo 1: the lesson player, with one caption line at a time
function PlayerMock() {
  const caption = 'col-start-1 row-start-1 rounded-md bg-black/80 px-2.5 py-1 text-center text-sm font-semibold text-white sm:text-base'
  return (
    <div className="card flex w-full max-w-md flex-col gap-3 p-3 shadow-pop lg:p-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-linear-to-br from-[#2447b0] via-[#14286b] to-night">
        <span className="absolute top-3 right-3 rounded-full border-2 border-white/70 bg-black/40 px-3 py-0.5 text-xs font-bold text-white">CC</span>
        <span className="absolute inset-0 flex items-center justify-center"><span className="flex size-14 items-center justify-center rounded-full bg-white/15 text-white"><Play size={26} fill="currentColor" aria-hidden="true" /></span></span>
        <div className="absolute inset-x-3 bottom-8 grid justify-items-center">
          <span className={`dm-cap1 ${caption}`}>A computer can learn from examples.</span>
          <span className={`dm-cap2 ${caption}`}>You show it many photos of mangoes.</span>
          <span className={`dm-cap3 ${caption}`}>Soon it can tell which ones are ripe.</span>
        </div>
        <div className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-white/25"><div className="dm-bar h-full w-full rounded-full bg-accent" /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <span className="font-heading text-base font-bold">What is machine learning?</span>
        <span className="chip min-h-7 bg-pale text-xs text-link">5 min</span>
        <span className="chip min-h-7 bg-pale text-xs text-link">Captions on</span>
      </div>
    </div>
  )
}

// Demo 2: a quiz card. A cursor called "You" picks the right answer, then "Passed 3/3" appears
function QuizMock() {
  const row = 'relative flex min-h-12 items-center gap-3 rounded-2xl border-2 border-line bg-card px-4 text-[15px] font-semibold'
  return (
    <div className="card flex w-full max-w-md flex-col gap-3 shadow-pop lg:p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Knowledge check</p>
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="relative size-3 rounded-full bg-soft">
              {i < 2 ? <span className="absolute inset-0 rounded-full bg-brand" /> : <span className="dm-dot absolute inset-0 rounded-full bg-brand" />}
            </span>
          ))}
        </span>
      </div>
      <p className="font-heading text-lg leading-snug font-bold">What does a machine learning model learn from?</p>
      <div className="flex flex-col gap-2">
        <div className={row}>
          <span className="dm-pick absolute inset-0 rounded-2xl border-2 border-brand bg-pale" />
          <span className="relative flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-line-dark"><span className="dm-pick size-2.5 rounded-full bg-brand" /></span>
          <span className="relative">Examples in data</span>
          <span className="dm-cursor absolute top-3 right-10 z-10 flex items-start">
            <MousePointer2 size={26} className="fill-ink text-card" aria-hidden="true" />
            <span className="-ml-1 mt-5 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-ink shadow-sm">You</span>
          </span>
        </div>
        <div className={row}><span className="size-5 shrink-0 rounded-full border-2 border-line-dark" />A list of fixed rules</div>
        <div className={row}><span className="size-5 shrink-0 rounded-full border-2 border-line-dark" />Only the internet</div>
      </div>
      <p className="dm-passed flex items-center gap-2 rounded-xl bg-sky p-3 font-semibold text-link"><Check size={20} aria-hidden="true" />Passed 3/3</p>
    </div>
  )
}

// Demo 3: the padlock opens, a new step appears and Steppy hops up it and cheers
function UnlockMock() {
  const heights = [36, 54, 72, 90]
  return (
    <div className="card flex w-full max-w-md flex-col gap-4 shadow-pop lg:p-5">
      <div className="flex items-center gap-3 rounded-2xl bg-pale p-3">
        <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-link">
          <Lock size={22} className="dm-shut absolute" />
          <LockOpen size={22} className="dm-open absolute" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-muted">Lesson 2</span>
          <span className="block font-heading text-base leading-tight font-bold">Where ML is used around us</span>
        </span>
        <span className="grid">
          <span className="dm-tag-shut chip col-start-1 row-start-1 min-h-8 bg-soft text-muted">Locked</span>
          <span className="dm-tag-open chip col-start-1 row-start-1 min-h-8 bg-accent-tint text-accent-text">Open</span>
        </span>
      </div>
      <div className="relative" style={{ height: 150 }}>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: 90 }}>
          {heights.map((h, i) => (
            <div key={h} style={{ height: h }} className={`flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-bold ${i === 3 ? 'dm-step bg-accent-tint text-accent-text ring-2 ring-accent' : 'bg-accent text-accent-ink'}`}>{i + 1}</div>
          ))}
        </div>
        <div className="dm-hop absolute flex justify-center" style={{ left: '50%', width: '25%', bottom: heights[2] - 2 }}>
          <div className="grid">
            <Steppy mood="wave" decorative still className="dm-wave col-start-1 row-start-1 h-14" />
            <Steppy mood="celebrate" decorative still className="dm-cheer col-start-1 row-start-1 h-14" />
          </div>
        </div>
        <span className="dm-note absolute top-1 left-0 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-ink shadow-sm">Step 4 unlocked!</span>
      </div>
    </div>
  )
}

// Demo 4: a certificate appears with a name, then a soft shine passes over it
function CertificateMock() {
  return (
    <div className="dm-cert relative w-full max-w-md overflow-hidden rounded-3xl border border-line-dark bg-card p-6 text-center shadow-pop sm:p-8">
      <span className="dm-seal absolute top-4 left-4">
        <svg viewBox="0 0 100 100" width="36" height="36" className="text-link">
          <g fill="currentColor">
            <rect x="16" y="64" width="20" height="20" rx="5" /><rect x="40" y="64" width="20" height="20" rx="5" /><rect x="64" y="64" width="20" height="20" rx="5" /><rect x="40" y="40" width="20" height="20" rx="5" /><rect x="64" y="40" width="20" height="20" rx="5" />
          </g>
          <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
        </svg>
      </span>
      <p className="eyebrow">Certificate of completion</p>
      <p className="mt-5 text-sm text-muted">Awarded to</p>
      <p className="dm-name font-heading text-3xl font-extrabold">Your Name</p>
      <p className="mt-1 text-muted">Machine Learning</p>
      <p className="dm-id mt-5 inline-block rounded-lg bg-accent-tint px-3 py-1.5 text-sm font-semibold text-accent-text">ID: SKL-XXXXXXXX</p>
      <span className="pointer-events-none absolute inset-0"><span className="dm-shine block h-full w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/60 to-transparent dark:via-white/15" /></span>
    </div>
  )
}

// The four steps, zig-zag: the words on one side and a gradient panel with a small demo of the real app on the other
const how = [
  { title: 'Watch short lessons', text: 'Each lesson is a short video with captions you can switch on, inside Skillstair on your phone or laptop.', label: 'Demo: a lesson video where the caption line changes as the teacher speaks', Mock: PlayerMock },
  { title: 'Pass a quick check', text: 'Answer three questions after each video. Get two right to pass, and try again as often as you like.', label: 'Demo: a quiz where a cursor called You picks the right answer and the card says Passed 3 of 3', Mock: QuizMock },
  { title: 'Unlock the next step', text: 'Passing opens the next lesson and Steppy climbs one more step up your staircase.', label: 'Demo: a padlock opens, a new step appears on the staircase and Steppy cheers', Mock: UnlockMock },
  { title: 'Earn your certificate', text: 'Finish the course and your projects to earn a certificate with an ID that anyone can check.', label: 'Demo: a certificate appears with Your Name on it', Mock: CertificateMock },
]

// How it works: four steps, zig-zag
function HowSteps() {
  return (
    <ol className="flex flex-col gap-12 lg:gap-24">
      {how.map((step, i) => (
        <li key={step.title} className="grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
          <m.div {...reveal()} className={`flex flex-col gap-3 ${i % 2 ? 'lg:order-2' : ''}`}>
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand font-heading text-lg font-bold text-white">{i + 1}</span>
            <h3 className="font-heading text-[26px] leading-tight font-extrabold tracking-tight lg:text-4xl">{step.title}</h3>
            <p className="max-w-md text-lg leading-relaxed text-muted">{step.text}</p>
          </m.div>
          <Fluid className="rounded-3xl p-4 shadow-card sm:p-8 lg:p-10">
            <Demo label={step.label}><step.Mock /></Demo>
          </Fluid>
        </li>
      ))}
    </ol>
  )
}

// Makes a card lean a little toward the mouse. Only on a laptop with a mouse, and never with "reduce motion".
function lean() {
  const allowed = () => window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches
  return {
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'mouse' || !allowed()) return
      const box = e.currentTarget.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width - 0.5
      const y = (e.clientY - box.top) / box.height - 0.5
      e.currentTarget.style.transform = `perspective(800px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`
    },
    onPointerLeave(e: React.PointerEvent<HTMLElement>) {
      e.currentTarget.style.transform = ''
    },
  }
}

// "Try a question now": one real question from lesson 1. Visitors answer without an account. Nothing is sent or saved.
function TryQuestion() {
  const { data: q } = useGet('/api/public/sample-question')
  const [picked, setPicked] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  if (!q) return null
  const right = checked && picked === q.correct

  return (
    <Section id="try" label="Try it now" title="Try a question now">
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <img src="/illustrations/learner-laptop.svg" alt="" width="320" height="240" loading="lazy" className="mx-auto hidden w-full max-w-sm lg:block" />
        <form onSubmit={(e) => { e.preventDefault(); if (picked !== null) setChecked(true) }} className="card flex flex-col gap-4 lg:p-6">
          <fieldset className="flex flex-col gap-3" disabled={checked}>
            <legend className="mb-1 text-xs font-semibold tracking-widest text-accent-text uppercase">From lesson 1: {q.lesson}</legend>
            <p className="font-heading text-xl leading-snug font-bold">{q.question}</p>
            {q.options.map((option: string, i: number) => (
              <label key={i} className={`option ${checked && i === q.correct ? 'border-brand bg-pale' : ''}`}>
                <input type="radio" name="try" value={i} checked={picked === i} onChange={() => setPicked(i)} className="size-5 shrink-0 accent-brand" />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
          {!checked && <button type="submit" disabled={picked === null} className="btn-blue">Check my answer</button>}
          {checked && (
            <div role="status" className="flex flex-col gap-3">
              <p className={`flex items-center gap-2 rounded-xl p-3 text-base font-semibold ${right ? 'bg-sky text-link' : 'bg-accent-tint text-accent-text'}`}>
                {right ? <Check size={20} aria-hidden="true" /> : null}{right ? 'Right!' : `Not quite. The right answer is: ${q.options[q.correct]}`}
              </p>
              <p className="leading-relaxed text-muted">{q.explanation}</p>
              <Link to="/signup" className="btn-blue">Start learning free</Link>
              <button type="button" onClick={() => { setPicked(null); setChecked(false) }} className="link self-start">Try again</button>
            </div>
          )}
        </form>
      </div>
    </Section>
  )
}

// A slowly moving row of the latest real opportunities from our database. With none, the whole strip is hidden.
function OpportunityStrip() {
  const { data } = useGet('/api/public/opportunities')
  if (!data || data.length === 0) return null
  const moving = data.length >= 4
  // One card: kind, title and the date
  const card = (o: Row, hidden: boolean) => (
    <li key={`${hidden ? 'copy' : 'real'}-${o.id}`} className={`w-64 shrink-0 ${hidden ? 'motion-reduce:hidden' : ''}`} aria-hidden={hidden || undefined}>
      <Link to="/signup" tabIndex={hidden ? -1 : undefined} className="card lift flex h-full flex-col gap-1 hover:border-line-dark">
        <span className="text-[11px] font-semibold tracking-widest text-accent-text uppercase">{o.type}</span>
        <span className="font-heading text-lg leading-snug font-bold">{o.title}</span>
        <span className="text-sm text-muted">{o.organisation}</span>
        <span className="text-sm font-semibold text-accent-text">{o.event_text || (o.deadline_text ? `Closes ${o.deadline_text}` : 'No deadline')}</span>
      </Link>
    </li>
  )
  return (
    <div className="flex flex-col gap-3" aria-label="Latest opportunities">
      <h3 className="h2">Open right now</h3>
      <div className="-mx-5 overflow-hidden px-5 motion-reduce:overflow-x-auto lg:mx-0 lg:px-0">
        <ul className={`flex w-max gap-4 pr-4 ${moving ? 'marquee' : ''}`}>
          {data.map((o: Row) => card(o, false))}
          {moving && data.map((o: Row) => card(o, true))}
        </ul>
      </div>
      <p className="text-sm text-muted">Real listings, added by a person. Create a free account to read the details and the official link.</p>
    </div>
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
    <span aria-hidden="true" style={{ ...box, fontSize: Math.round(size * 0.36) }} className={`flex shrink-0 items-center justify-center rounded-full bg-sky font-semibold text-link ${className}`}>
      {name.trim().slice(0, 2).toUpperCase() || '?'}
    </span>
  )
}

// The first page: what Skillstair is, how it works, and where to start
export default function Welcome() {
  return (
    <div>
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] border-b border-line bg-card/95 backdrop-blur">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Skillstair home"><Logo /></Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-[15px] font-semibold text-muted lg:flex">
            <a href="#how" className="flex min-h-11 items-center hover:text-link">How it works</a>
            <a href="#tracks" className="flex min-h-11 items-center hover:text-link">Tracks</a>
            <a href="#projects" className="flex min-h-11 items-center hover:text-link">Projects</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-link">FAQ</a>
          </nav>
          <div className="flex items-center gap-0.5 sm:gap-2">
            <ThemeToggle />
            <Link to="/signup" className="link px-2 text-[15px] whitespace-nowrap sm:px-3">Sign in</Link>
            <Link to="/signup" className="btn-blue h-11 min-h-11 w-auto px-4 text-[15px] whitespace-nowrap sm:px-5">Get started</Link>
          </div>
        </div>
      </header>

      <Fluid className="text-white">
        <div className="wrap relative grid items-center gap-12 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="flex flex-col gap-6">
            <m.p {...enter(0.05)} className="text-xs font-semibold tracking-widest text-onblue uppercase">Free to start · Works on your phone</m.p>
            <m.h1 {...enter(0.15)} className="display">Learn one digital skill. Build real projects. Get hired.</m.h1>
            <m.p {...enter(0.25)} className="max-w-xl text-lg leading-relaxed text-onblue">Skillstair is a learning app for young people in Nigeria. Pick one track, learn step by step, build 3 portfolio projects with an AI coach, and find opportunities that a person has checked.</m.p>
            <m.div {...enter(0.35)} className="flex flex-col gap-3 sm:flex-row">
              <Link to="/signup" className="btn-blue h-14 text-lg sm:w-auto sm:px-10">Get started</Link>
              <a href="#how" className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-white/40 px-8 text-lg font-semibold text-white hover:bg-white/10">See how it works</a>
            </m.div>
          </div>
          <div className="relative mx-auto flex w-full max-w-sm flex-col items-center gap-4 lg:mr-0 lg:ml-auto lg:max-w-md lg:items-end">
            <m.div {...enter(0.45)} className="w-full">
              <div className="float-y"><ProgressMock className="max-w-none" /></div>
            </m.div>
            <m.div {...enter(0.7)} className="w-full lg:-mt-6 lg:mr-auto lg:-ml-16 lg:w-[88%]">
              <SteppySays mood="wave" steppyClass="h-24 lg:h-28" className="gap-3">Hi! I'm Steppy. Let's climb to your dream job, one step at a time.</SteppySays>
            </m.div>
          </div>
        </div>
      </Fluid>

      <TryQuestion />

      <Section id="how" label="How it works" title="Four small steps from beginner to hireable">
        <HowSteps />
      </Section>

      <Section id="tracks" label="Tracks" title="Choose one skill and go deep" tint>
        <ul className="grid gap-4 lg:grid-cols-4 lg:gap-6">
          {tracks.map((t, i) => (
            <m.li key={t.name} {...reveal(i)} className={t.open ? 'lg:col-span-4' : ''}>
              <div {...lean()} className={`tilt card flex h-full flex-col gap-2 lg:p-6 ${t.open ? 'border-2 border-brand' : ''}`}>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${t.open ? 'bg-accent text-accent-ink' : 'bg-soft text-muted'}`}>{t.open ? 'Open now' : 'Coming soon'}</span>
                <h3 className="h2 lg:text-2xl">{t.name}</h3>
                {t.text && <p className="max-w-2xl leading-relaxed text-muted">{t.text}</p>}
              </div>
            </m.li>
          ))}
        </ul>
      </Section>

      <Section id="projects" label="Portfolio projects" title="Finish with 3 projects you can show">
        <ul className="grid gap-4 lg:grid-cols-3 lg:gap-6">
          {projects.map((p, i) => (
            <m.li key={p.name} {...reveal(i)} className={`card lift flex flex-col gap-3 lg:p-6 ${p.capstone ? 'bg-pale' : ''}`}>
              <p className="eyebrow">Project {i + 1}{p.capstone ? ' · Capstone' : ''}</p>
              <h3 className="h2 lg:text-2xl">{p.name}</h3>
              <p className="leading-relaxed text-muted">{p.text}</p>
            </m.li>
          ))}
        </ul>
        <p className="max-w-2xl text-muted">Each project has a brief, milestones and sample data. Your AI Project Coach helps you along the way, and your finished work goes straight into your portfolio.</p>
      </Section>

      <Section id="certificate" label="Certificate" title="Proof that anyone can check" tint>
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-4">
            <p className="max-w-xl text-lg leading-relaxed text-muted">When you finish the chapters, pass the final quiz and pass the capstone project, you earn a Skillstair certificate. It has its own ID, so an employer can check that it is real.</p>
            <p className="max-w-xl leading-relaxed text-muted">You also get a public portfolio page and a CV, ready to print or save as a PDF. You choose when your portfolio goes public.</p>
          </div>
          <div {...lean()} className="tilt">
            <m.div {...reveal(1)} className="shine stair-pattern-light relative rounded-3xl border border-line-dark bg-card p-8 text-center shadow-sm shadow-night/5" role="img" aria-label="Sample certificate with a name and an ID">
              <span className="absolute top-4 right-4 rounded-full bg-accent-tint px-3 py-1 text-xs font-bold tracking-widest text-accent-text uppercase">Sample</span>
              <p className="eyebrow">Certificate of completion</p>
              <p className="mt-6 text-sm text-muted">Awarded to</p>
              <p className="font-heading text-3xl font-extrabold">Your name</p>
              <p className="mt-2 text-muted">Machine Learning</p>
              <p className="mt-6 inline-block rounded-lg bg-accent-tint px-3 py-1.5 text-sm font-semibold text-accent-text">ID: SKL-XXXXXXXX</p>
            </m.div>
          </div>
        </div>
      </Section>

      <Section id="opportunities" label="Opportunities" title="Checked by a person, not by a robot">
        <ul className="grid gap-4 lg:grid-cols-3 lg:gap-6">
          {checks.map((c, i) => (
            <m.li key={c} {...reveal(i)} className="card flex gap-3 lg:p-6">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-tint text-accent-text" aria-hidden="true"><Check size={18} /></span>
              <p className="leading-relaxed">{c}</p>
            </m.li>
          ))}
        </ul>
        <OpportunityStrip />
      </Section>

      <Section id="faq" label="Questions" title="Good to know before you start" tint>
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

      <section className="bg-brand py-16 text-white lg:py-20">
        <m.div {...reveal()} className="wrap flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="max-w-xl font-heading text-[28px] leading-tight font-extrabold tracking-tight lg:text-4xl">Ready to climb your first step?</h2>
          <Link to="/signup" className="btn-blue h-14 lg:w-auto lg:px-8">Get started</Link>
        </m.div>
      </section>

      <footer className="bg-night py-10 text-sm text-onblue">
        <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <Logo light />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
            <a href="#how" className="flex min-h-11 items-center hover:text-white">How it works</a>
            <a href="#tracks" className="flex min-h-11 items-center hover:text-white">Tracks</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-white">FAQ</a>
            <Link to="/signup" className="flex min-h-11 items-center hover:text-white">Sign in</Link>
          </nav>
          <p>© Skillstair</p>
        </div>
      </footer>
    </div>
  )
}
