import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, Briefcase, Check, Flame, House, Layers, Lock, LockOpen, MessageCircle, Moon, MousePointer2, Play, Plus, Sun, Zap } from 'lucide-react'
import { m } from 'motion/react'
import { glue, setTheme, useGet, useInView, usePublicCourse, useTheme, type Row } from '../api'
import { Steppy, SteppySays } from '../components/Steppy'

// Questions people ask before they start. Only true answers.
const faqs = [
  { q: 'Is it really free?', a: 'Yes. Everything here is free right now.' },
  { q: "I've never coded before. Can I do this?", a: 'Yes. We start from the very beginning and go one small step at a time.' },
  { q: 'Can I learn on my phone?', a: 'Yes. Skillstair works on any phone, and you can download lessons to watch offline.' },
  { q: 'What if I fail a quiz?', a: 'No stress. Retake it as many times as you like. Get 2 out of 3 right to move on.' },
  { q: 'Do I get a certificate?', a: 'Yes, when you finish the track.' },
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
      <span className={`font-heading text-xl font-semibold tracking-tighter sm:text-2xl ${light ? 'text-white' : 'text-ink'}`}>skillstair</span>
    </div>
  )
}

// One section of the page: a small label, a title, then the content
function Section({ id, label, title, intro, tint, children }: { id: string; label: string; title: string; intro?: string; tint?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 py-16 lg:py-24 ${tint ? 'bg-wash' : 'bg-card'}`}>
      <div className="wrap flex flex-col gap-8 lg:gap-12">
        <m.div {...reveal()} className="flex max-w-2xl flex-col gap-2">
          <p className="eyebrow">{label}</p>
          <h2 className="h1">{title}</h2>
          {intro && <p className="lead mt-1">{intro}</p>}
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
          <span className="chip min-h-8 bg-accent-tint text-accent-text"><Zap size={16} />240 XP</span>
        </div>
      </div>
      <div className="relative" style={{ height: 172 }}>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: 114 }}>
          {heights.map((h, i) => (
            <div key={h} style={{ height: h }} className={`flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-semibold ${i < 2 ? 'bg-brand text-white' : i === 2 ? 'bg-pale text-link ring-2 ring-brand' : 'bg-soft text-muted'}`}>{i + 1}</div>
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

// The hero picture: a small copy of the real Home screen inside an app window (greeting, the "Continue where you left off" card, staircase, week). Decoration only.
function HomeMock() {
  const nav: [typeof House, string][] = [[House, 'Home'], [BookOpen, 'Learn'], [Layers, 'Build'], [Briefcase, 'Opportunities'], [MessageCircle, 'Ask Steppy']]
  const heights = [28, 40, 52, 64, 76]
  return (
    <div aria-hidden="true" className="mx-auto flex w-full max-w-4xl overflow-hidden rounded-t-2xl border border-b-0 border-white/40 bg-card text-left text-ink shadow-pop">
      <div className="hidden w-48 shrink-0 flex-col gap-1 border-r border-line p-4 md:flex">
        <Logo />
        <div className="mt-4 flex flex-col gap-1">
          {nav.map(([Icon, name], i) => (
            <span key={name} className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold ${i === 0 ? 'bg-pale text-link' : 'text-muted'}`}><Icon size={18} />{name}</span>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">Good afternoon, Amina 👋</p>
          <span className="flex gap-2">
            <span className="chip min-h-8 bg-accent-tint text-accent-text"><Flame size={16} />2-day streak</span>
            <span className="chip hidden min-h-8 bg-accent-tint text-accent-text sm:inline-flex"><Zap size={16} />20 XP</span>
          </span>
        </div>
        <div className="deep rounded-2xl p-4 text-white sm:p-5">
          <p className="text-[11px] font-bold tracking-widest text-onblue uppercase">Continue where you left off</p>
          <p className="mt-1.5 font-heading text-lg leading-snug font-semibold sm:text-xl">Types of ML: supervised and unsupervised</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full w-[30%] rounded-full bg-white" /></div>
          <span className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#0e47a0]"><Play size={16} fill="currentColor" />Continue</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line p-3 sm:p-4">
            <p className="eyebrow">Your staircase</p>
            <div className="relative mt-2 flex h-[88px] items-end gap-1">
              {heights.map((h, i) => <div key={h} style={{ height: h }} className={`flex-1 rounded-t-md ${i < 2 ? 'bg-brand' : i === 2 ? 'bg-pale ring-2 ring-brand' : 'bg-soft'}`} />)}
              <div className="absolute" style={{ left: '40%', width: '20%', bottom: 50 }}><Steppy mood="wave" decorative still className="mx-auto h-10" /></div>
            </div>
          </div>
          <div className="hidden rounded-2xl border border-line p-4 sm:block">
            <p className="eyebrow">This week</p>
            <div className="mt-3 flex gap-2">
              {['M', 'T', 'W', 'T', 'F'].map((d, i) => <span key={i} className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${i < 2 ? 'bg-brand text-white' : 'bg-soft text-muted'}`}>{d}</span>)}
            </div>
            <p className="mt-3 text-xs text-muted">2 of 5 study days</p>
          </div>
        </div>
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
    <div ref={box} data-live={seen ? '1' : '0'} role="img" aria-label={label} className="demo flex min-h-72 w-full items-center justify-center">
      {built && <div aria-hidden="true" className="flex w-full justify-center">{children}</div>}
    </div>
  )
}

// Demo 1: the lesson player, with one caption line at a time
function PlayerMock() {
  const caption = 'col-start-1 row-start-1 rounded-md bg-black/80 px-2.5 py-1 text-center text-sm font-semibold text-white sm:text-base'
  return (
    <div className="card flex w-full max-w-md flex-col gap-3 p-3 shadow-pop lg:p-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-linear-to-br from-[#1c63d6] via-[#0f3f9e] to-night">
        <span className="absolute top-3 right-3 rounded-full border-2 border-white/70 bg-black/40 px-3 py-0.5 text-xs font-bold text-white">CC</span>
        <span className="absolute inset-0 flex items-center justify-center"><span className="flex size-14 items-center justify-center rounded-full bg-white/15 text-white"><Play size={26} fill="currentColor" aria-hidden="true" /></span></span>
        <div className="absolute inset-x-3 bottom-8 grid justify-items-center">
          <span className={`dm-cap1 ${caption}`}>A computer can learn from examples.</span>
          <span className={`dm-cap2 ${caption}`}>You show it many photos of mangoes.</span>
          <span className={`dm-cap3 ${caption}`}>Soon it can tell which ones are ripe.</span>
        </div>
        <div className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-white/25"><div className="dm-bar h-full w-full rounded-full bg-white" /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <span className="font-heading text-base font-semibold">What is machine learning?</span>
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
        <p className="eyebrow">Quick check</p>
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="relative size-3 rounded-full bg-soft">
              {i < 2 ? <span className="absolute inset-0 rounded-full bg-brand" /> : <span className="dm-dot absolute inset-0 rounded-full bg-brand" />}
            </span>
          ))}
        </span>
      </div>
      <p className="font-heading text-lg leading-snug font-semibold">What does a machine learning model learn from?</p>
      <div className="flex flex-col gap-2">
        <div className={row}>
          <span className="dm-pick absolute inset-0 rounded-2xl border-2 border-brand bg-pale" />
          <span className="relative flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-line-dark"><span className="dm-pick size-2.5 rounded-full bg-brand" /></span>
          <span className="relative">Examples in data</span>
          <span className="dm-cursor absolute top-3 right-10 z-10 flex items-start">
            <MousePointer2 size={26} className="fill-ink text-card" aria-hidden="true" />
            <span className="-ml-1 mt-5 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white shadow-sm">You</span>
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
          <span className="block font-heading text-base leading-tight font-semibold">Where ML is used around us</span>
        </span>
        <span className="grid">
          <span className="dm-tag-shut chip col-start-1 row-start-1 min-h-8 bg-soft text-muted">Locked</span>
          <span className="dm-tag-open chip col-start-1 row-start-1 min-h-8 bg-sky text-link">Open</span>
        </span>
      </div>
      <div className="relative" style={{ height: 150 }}>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: 90 }}>
          {heights.map((h, i) => (
            <div key={h} style={{ height: h }} className={`flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-semibold ${i === 3 ? 'dm-step bg-pale text-link ring-2 ring-brand' : 'bg-brand text-white'}`}>{i + 1}</div>
          ))}
        </div>
        <div className="dm-hop absolute flex justify-center" style={{ left: '50%', width: '25%', bottom: heights[2] - 2 }}>
          <div className="grid">
            <Steppy mood="wave" decorative still className="dm-wave col-start-1 row-start-1 h-14" />
            <Steppy mood="celebrate" decorative still className="dm-cheer col-start-1 row-start-1 h-14" />
          </div>
        </div>
        <span className="dm-note absolute top-1 left-0 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-ink shadow-sm">You moved up to Step 4!</span>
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
      <p className="dm-name font-heading text-3xl font-semibold">Your Name</p>
      <p className="mt-1 text-muted">Machine Learning</p>
      <p className="dm-id mt-5 inline-block rounded-lg bg-sky px-3 py-1.5 text-sm font-semibold text-link">ID: SKL-XXXXXXXX</p>
      <span className="pointer-events-none absolute inset-0"><span className="dm-shine block h-full w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/60 to-transparent dark:via-white/15" /></span>
    </div>
  )
}

// Demo 5: a question types itself, Steppy "thinks" for a moment, then an answer from the lessons appears
function AskMock() {
  return (
    <div className="card flex w-full max-w-md flex-col gap-4 shadow-pop lg:p-5">
      <div className="flex items-center gap-3">
        <Steppy mood="wave" decorative still className="h-11" />
        <div>
          <p className="font-heading text-base leading-tight font-semibold">Ask Steppy</p>
          <p className="text-xs text-muted">Answers from the Skillstair lessons</p>
        </div>
      </div>
      <div className="dm-qbub relative ml-auto w-fit max-w-[88%] overflow-hidden rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[15px] font-semibold text-white">
        What is a model in machine learning?
        <span className="dm-type absolute inset-0 origin-right bg-brand" />
      </div>
      <div className="grid">
        <div className="dm-dots col-start-1 row-start-1 flex h-11 w-16 items-center justify-center gap-1.5 self-start rounded-2xl rounded-bl-md bg-pale">
          <span className="size-2 rounded-full bg-link" /><span className="size-2 rounded-full bg-link/70" /><span className="size-2 rounded-full bg-link/40" />
        </div>
        <div className="dm-answer col-start-1 row-start-1 max-w-[94%] self-start rounded-2xl rounded-bl-md bg-pale px-4 py-3 text-[15px] leading-relaxed">
          A model is a program that learned patterns from examples. Show it many mango photos and it learns to spot the ripe ones.
          <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-link"><BookOpen size={14} aria-hidden="true" />From Lesson 1: What is machine learning?</span>
        </div>
      </div>
    </div>
  )
}

// The five steps, zig-zag: the words on one side and a gradient panel with a small demo of the real app on the other
const how = [
  { title: 'Watch short lessons', text: 'Every lesson is a short video. Turn the captions on if you like, and watch on your phone or your laptop.', label: 'Demo: a lesson video where the caption line changes as the teacher speaks', Mock: PlayerMock },
  { title: 'Pass a quick check', text: 'After each video, answer three questions. Get 2 right to move on, and try again as often as you like.', label: 'Demo: a quick check where a cursor called You picks the right answer and the card says Passed 3 of 3', Mock: QuizMock },
  { title: 'Move up a step', text: 'Pass the check and the next lesson opens. Steppy climbs one more step up your staircase.', label: 'Demo: a padlock opens, a new step appears on the staircase and Steppy cheers', Mock: UnlockMock },
  { title: 'Earn your certificate', text: "Finish the track and you'll get a certificate with its own ID, so anyone can check it's real.", label: 'Demo: a certificate appears with Your Name on it', Mock: CertificateMock },
  { title: 'Ask Steppy', text: 'Stuck? Type your question in your own words. Steppy answers from the Skillstair lessons, not from the internet.', label: 'Demo: a question types itself and Steppy answers from the lessons', Mock: AskMock },
]

// How it works: five steps, zig-zag
function HowSteps() {
  return (
    <ol className="flex flex-col gap-12 lg:gap-24">
      {how.map((step, i) => (
        <li key={step.title} className="grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
          <m.div {...reveal()} className={`flex flex-col gap-3 ${i % 2 ? 'lg:order-2' : ''}`}>
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand font-heading text-lg font-semibold text-white">{i + 1}</span>
            <h3 className="font-heading text-[26px] leading-tight font-semibold tracking-tight lg:text-4xl">{step.title}</h3>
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
            <p className="font-heading text-xl leading-snug font-semibold">{q.question}</p>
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
              <p className={`flex items-center gap-2 rounded-xl p-3 text-base font-semibold ${right ? 'bg-sky text-link' : 'bg-danger-tint text-danger-text'}`}>
                {right ? <Check size={20} aria-hidden="true" /> : null}{right ? 'Right!' : `The answer is: ${q.options[q.correct]}`}
              </p>
              <p className="leading-relaxed text-muted">{q.explanation}</p>
              <p className="font-heading text-lg font-semibold">Want more? It's free to start.</p>
              <Link to="/signup" className="btn-blue">Start learning free</Link>
              <button type="button" onClick={() => { setPicked(null); setChecked(false) }} className="link self-start">Try again</button>
            </div>
          )}
        </form>
      </div>
    </Section>
  )
}

// "Watch Lesson 1": a visitor can watch the first lesson without an account. The quick check, saving progress and Lesson 2 need a free account.
// If the lesson has no video yet, the whole section stays hidden (we never show a made-up video).
function TryLesson() {
  const { data: lesson } = useGet('/api/public/first-lesson')
  const [ended, setEnded] = useState(false)
  if (!lesson?.video_url) return null
  return (
    <Section id="lesson1" label="Watch Lesson 1" title="Watch Lesson 1 right now" intro={`${lesson.title}${lesson.duration_min ? ` · ${lesson.duration_min}\u00a0min` : ''}. No sign-up needed.`} tint>
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10">
        <video controls playsInline preload="none" controlsList="nodownload" crossOrigin={lesson.captions_url ? 'anonymous' : undefined} src={lesson.video_url} onEnded={() => setEnded(true)} aria-label={`Lesson 1: ${lesson.title}`} className="aspect-video w-full rounded-3xl bg-night shadow-card">
          {lesson.captions_url && <track kind="captions" srcLang="en" label="English" src={lesson.captions_url} />}
        </video>
        <div className="card flex flex-col gap-3 lg:p-6">
          <h3 className="h2">{ended ? 'Nice one! That was Lesson 1.' : 'Like what you see?'}</h3>
          <p className="leading-relaxed text-muted">To take the quick check, save your progress or open Lesson&nbsp;2, you'll need a free account. It only takes a minute.</p>
          <Link to="/signup" className="btn-blue">Start learning free</Link>
        </div>
      </div>
    </Section>
  )
}

// "What you'll learn": the real modules and lessons of the first open track, read from /course.json. Each module opens to show its lessons.
// Minutes are shown only when every lesson of the module has a real length. With no course file, the section stays hidden.
function WhatYouLearn() {
  const course = usePublicCourse()
  const track: Row | undefined = course?.tracks?.find((t: Row) => t.status === 'active' && t.lessons?.length)
  if (!track) return null
  const modules: { title: string; lessons: Row[] }[] = []
  for (const lesson of track.lessons as Row[]) {
    const last = modules[modules.length - 1]
    if (last && last.title === lesson.module) last.lessons.push(lesson)
    else modules.push({ title: lesson.module, lessons: [lesson] })
  }
  return (
    <Section id="learn" label="What you'll learn" title={`${track.title}, in ${modules.length} modules`} intro="Tap a module to see its lessons.">
      <ol className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
        {modules.map((mod, i) => {
          const minutes = mod.lessons.every((l) => l.duration_min) ? mod.lessons.reduce((sum, l) => sum + l.duration_min, 0) : 0
          return (
            <m.li key={mod.title} {...reveal(i % 2)}>
              <details className="group rounded-2xl border border-line bg-card px-5 shadow-card">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-2">
                  <span>
                    <span className="block text-xs font-semibold tracking-widest text-link uppercase">Module&nbsp;{i + 1}</span>
                    <span className="block font-heading text-lg leading-snug font-semibold">{mod.title}</span>
                    <span className="block text-sm text-muted">{glue(`${mod.lessons.length} lessons${minutes ? ` · ${minutes} min` : ''}`)}</span>
                  </span>
                  <Plus size={22} className="shrink-0 text-link group-open:rotate-45" aria-hidden="true" />
                </summary>
                <ul className="flex flex-col gap-1 pb-4">
                  {mod.lessons.map((l) => (
                    <li key={l.id} className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-[15px]">
                      <span>{l.position}. {l.title}</span>
                      {l.duration_min ? <span className="shrink-0 text-sm text-muted">{l.duration_min}&nbsp;min</span> : null}
                    </li>
                  ))}
                </ul>
              </details>
            </m.li>
          )
        })}
      </ol>
    </Section>
  )
}

// A note from the person who built Skillstair. The photo is public/founder.jpg; with no photo (or one that will not load) her initials show instead.
function FounderNote() {
  const [noPhoto, setNoPhoto] = useState(false)
  return (
    <section className="bg-card py-16 lg:py-24">
      <div className="wrap">
        <m.figure {...reveal()} className="card mx-auto flex max-w-3xl flex-col gap-5 p-6 sm:flex-row sm:gap-8 lg:p-10">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky font-heading text-2xl font-semibold text-link lg:size-24">
            {noPhoto ? <span aria-hidden="true">FA</span> : <img src="/founder.jpg" alt="Faridat" width="96" height="96" loading="lazy" decoding="async" onError={() => setNoPhoto(true)} className="size-full object-cover" />}
          </div>
          <div className="flex flex-col gap-3">
            <blockquote className="text-lg leading-relaxed">
              Hi, I'm Faridat. I teach beginners AI and machine learning, and I kept seeing the same thing: people want to learn, but most courses are long, expensive or hard to follow on a phone. So I built Skillstair. Short lessons, one step at a time, free to start. I'm really glad you're here.
            </blockquote>
            <figcaption className="text-sm font-semibold text-muted">Faridat, who built Skillstair</figcaption>
          </div>
        </m.figure>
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
    <span aria-hidden="true" style={{ ...box, fontSize: Math.round(size * 0.36) }} className={`flex shrink-0 items-center justify-center rounded-full bg-sky font-semibold text-link ${className}`}>
      {name.trim().slice(0, 2).toUpperCase() || '?'}
    </span>
  )
}

// The first page: what Skillstair is, how it works, and where to start
export default function Welcome() {
  // The top bar is a little see-through with a soft blur; after a small scroll it gets slimmer and gains a thin line
  const [small, setSmall] = useState(false)
  useEffect(() => {
    const onScroll = () => setSmall(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div>
      {/* The bar is fixed (it floats over the page), so this empty block keeps its place and the page never jumps when the bar gets slimmer */}
      <div aria-hidden="true" className="h-16 pt-[env(safe-area-inset-top)]" />
      <header className={`fixed inset-x-0 top-0 z-20 pt-[env(safe-area-inset-top)] backdrop-blur-md ${small ? 'border-b border-line bg-card/80' : 'border-b border-transparent bg-card/50'}`}>
        <div className={`wrap flex items-center justify-between gap-4 ${small ? 'h-12' : 'h-16'}`}>
          <Link to="/" aria-label="Skillstair home"><Logo /></Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-[15px] font-semibold text-muted lg:flex">
            <a href="#how" className="flex min-h-11 items-center hover:text-link">How it works</a>
            <a href="#learn" className="flex min-h-11 items-center hover:text-link">What you'll learn</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-link">Questions</a>
          </nav>
          <div className="flex items-center gap-0.5 sm:gap-2">
            <ThemeToggle />
            <Link to="/signup?mode=in" className="link px-2 text-[15px] whitespace-nowrap sm:px-3">Sign in</Link>
            <Link to="/signup" className="btn-blue h-11 min-h-11 w-auto px-4 text-[15px] whitespace-nowrap sm:px-5">Start free</Link>
          </div>
        </div>
      </header>

      <section className="bg-card pt-8 lg:pt-16">
        <div className="wrap flex flex-col items-center text-center">
          <m.h1 {...enter(0.05)} className="display max-w-3xl">Learn machine learning, one small step at&nbsp;a&nbsp;time.</m.h1>
          <m.p {...enter(0.15)} className="lead mt-4 text-balance">Short video lessons, a friendly helper called Steppy and three real projects for your portfolio. Free to start, and it works on your phone.</m.p>
          <m.div {...enter(0.25)} className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link to="/signup" className="btn-blue h-14 text-lg sm:w-auto sm:px-10">Start learning free</Link>
            <Link to="/signup?mode=in" className="btn-outline h-14 text-lg sm:w-auto sm:px-8">I have an account</Link>
          </m.div>
        </div>
        <div className="wrap mt-12 lg:mt-16">
          <Fluid className="rounded-3xl px-4 pt-6 shadow-lift sm:px-10 sm:pt-12 lg:px-16 lg:pt-16">
            <m.div {...enter(0.4)}><HomeMock /></m.div>
          </Fluid>
        </div>
      </section>

      <TryQuestion />

      <TryLesson />

      <Section id="how" label="How it works" title="Five small steps, one at a time">
        <HowSteps />
      </Section>

      <WhatYouLearn />

      <FounderNote />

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

      <section className="bg-card py-16 lg:py-24">
        <div className="wrap">
          <m.div {...reveal()}>
            <Fluid className="flex flex-col items-start gap-6 rounded-3xl p-8 text-white shadow-lift lg:flex-row lg:items-center lg:justify-between lg:p-14">
              <h2 className="max-w-xl font-heading text-[28px] leading-tight font-semibold tracking-tight lg:text-4xl">Ready for your first step? It's free to start.</h2>
              <Link to="/signup" className="btn-light h-14 text-lg lg:w-auto lg:px-10">Start learning free</Link>
            </Fluid>
          </m.div>
        </div>
      </section>

      <footer className="bg-night py-10 text-sm text-onblue">
        <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <Logo light />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
            <a href="#how" className="flex min-h-11 items-center hover:text-white">How it works</a>
            <a href="#learn" className="flex min-h-11 items-center hover:text-white">What you'll learn</a>
            <a href="#faq" className="flex min-h-11 items-center hover:text-white">Questions</a>
            <Link to="/signup?mode=in" className="flex min-h-11 items-center hover:text-white">Sign in</Link>
          </nav>
          <p>© Skillstair</p>
        </div>
      </footer>
    </div>
  )
}
