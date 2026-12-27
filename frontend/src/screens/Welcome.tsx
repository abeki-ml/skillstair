import { Link } from 'react-router-dom'
import { useRef, useState } from 'react'
import { Check, Moon, Plus, Sun } from 'lucide-react'
import { m, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { setTheme, useGet, useTheme, type Row } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'

// The three steps of Skillstair
const steps = [
  { name: 'Learn', text: 'Short video chapters, a small practice task and a quick check after each one. Go step by step at your own speed, on your phone or a laptop.' },
  { name: 'Build', text: 'Make 3 real portfolio projects. The AI Project Coach gives you hints when you are stuck, but never does the work for you.' },
  { name: 'Get hired', text: 'Earn a certificate that anyone can check, share a public portfolio and CV, and find opportunities that a person has checked.' },
]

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

// The blocks of the logo, bottom row first. The orange block comes last.
const blocks = [[16, 64], [40, 64], [64, 64], [40, 40], [64, 40]]

// The big Skillstair logo that builds itself block by block, with the orange block landing last
function BuildingLogo() {
  const origin = { transformBox: 'fill-box' as const, transformOrigin: 'center' }
  return (
    <svg viewBox="10 10 80 80" className="mx-auto w-44 lg:w-full lg:max-w-xs" role="img" aria-label="The Skillstair logo, built from blocks">
      <m.circle cx="50" cy="50" r="42" fill="#FFFFFF" fillOpacity="0.08" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} />
      {blocks.map(([x, y], i) => (
        <m.g key={i} style={origin} initial={{ opacity: 0, y: -16, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, delay: 0.3 + i * 0.14 }}>
          <rect x={x} y={y} width="20" height="20" rx="5" fill="#FFFFFF" />
        </m.g>
      ))}
      <m.g style={origin} initial={{ opacity: 0, y: -36, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 1.15 }}>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </m.g>
    </svg>
  )
}

// The Skillstair logo: six blocks and the word
function Logo({ light }: { light?: boolean }) {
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

// The scroll story: as you scroll past Learn, Build and Get hired, Steppy climbs the staircase beside them
function ClimbStory() {
  const list = useRef<HTMLOListElement>(null)
  const calm = useReducedMotion()
  const [active, setActive] = useState(0)
  const { scrollYProgress } = useScroll({ target: list, offset: ['start 70%', 'end 50%'] })
  const x = useTransform(scrollYProgress, [0, 0.5, 1], ['0%', '100%', '200%'])
  const y = useTransform(scrollYProgress, [0, 0.5, 1], [0, -42, -84])
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(v < 0.3 ? 0 : v < 0.75 ? 1 : 2))
  const now = calm ? 2 : active

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
      <div className="sticky top-16 z-10 -mx-5 bg-card/95 px-5 py-3 backdrop-blur-sm lg:top-28 lg:z-0 lg:mx-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="relative mx-auto h-48 max-w-md lg:h-52" role="img" aria-label="A staircase with three steps: Learn, Build, Get hired">
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-2">
            {steps.map((s, i) => (
              <div key={s.name} className={`flex flex-1 items-start justify-center rounded-t-xl pt-2 font-heading text-sm font-bold transition-colors duration-300 lg:pt-3 lg:text-lg ${i <= now ? 'bg-accent text-accent-ink' : 'bg-soft text-muted'}`} style={{ height: `${44 + i * 42}px` }}>{s.name}</div>
            ))}
          </div>
          <m.div className="absolute bottom-0 left-0 flex justify-center" style={{ width: '33.3333%', x: calm ? '200%' : x }}>
            <m.div style={{ y: calm ? -84 : y, marginBottom: 48 }}><StairMascot className="h-12 lg:h-16" /></m.div>
          </m.div>
        </div>
      </div>
      <ol ref={list} className="flex flex-col gap-10 lg:gap-24 lg:py-16">
        {steps.map((s, i) => (
          <li key={s.name} className={`card flex flex-col gap-3 transition-opacity duration-300 lg:p-6 ${i === now || calm ? 'opacity-100' : 'opacity-50'}`}>
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand h3 text-white">{i + 1}</span>
            <h3 className="font-heading text-2xl font-bold">{s.name}</h3>
            <p className="leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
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
              <Link to="/signup" className="btn-orange">Start learning free</Link>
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
            <Link to="/signup" className="btn-orange h-11 min-h-11 w-auto px-4 text-[15px] whitespace-nowrap sm:px-5">Get started</Link>
          </div>
        </div>
      </header>

      <section className="stair-pattern relative overflow-hidden bg-linear-to-br from-[#2447b0] via-brand to-[#14286b] text-white dark:from-[#1f3a9a] dark:via-[#172a74] dark:to-[#0b1533]">
        <span aria-hidden="true" className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full bg-accent/20 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-24 -bottom-32 size-112 rounded-full bg-white/10 blur-3xl" />
        <div className="wrap relative grid items-center gap-12 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="flex flex-col gap-6">
            <m.p {...enter(0.05)} className="text-xs font-semibold tracking-widest text-onblue uppercase">Free to start · Works on your phone</m.p>
            <m.h1 {...enter(0.15)} className="display">Learn one digital skill. Build real projects. Get hired.</m.h1>
            <m.p {...enter(0.25)} className="max-w-xl text-lg leading-relaxed text-onblue">Skillstair is a learning app for young people in Nigeria. Pick one track, learn step by step, build 3 portfolio projects with an AI coach, and find opportunities that a person has checked.</m.p>
            <m.div {...enter(0.35)} className="flex flex-col gap-3 sm:flex-row">
              <Link to="/signup" className="btn-orange h-14 text-lg sm:w-auto sm:px-10">Get started</Link>
              <a href="#how" className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-white/40 px-8 text-lg font-semibold text-white hover:bg-white/10">See how it works</a>
            </m.div>
          </div>
          <div className="flex flex-col items-center gap-4">
            <m.div {...enter(0.5)} className="w-full max-w-md">
              <SteppySays mood="wave" steppyClass="h-32 lg:h-44" className="gap-4">Hi! I'm Steppy. Let's climb to your dream job, one step at a time.</SteppySays>
            </m.div>
            <BuildingLogo />
            <m.p {...enter(1.5)} className="h2 text-onblue">Learn · Build · Get hired</m.p>
          </div>
        </div>
      </section>

      <TryQuestion />

      <Section id="how" label="How it works" title="Three steps from beginner to hireable">
        <ClimbStory />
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
          <Link to="/signup" className="btn-orange h-14 lg:w-auto lg:px-8">Get started</Link>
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
