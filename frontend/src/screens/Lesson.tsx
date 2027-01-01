import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { Captions, Check, ChevronLeft, ClipboardCheck, Clock, Download, ListVideo, Lock, MessageCircle, RotateCcw, RotateCw, Share2, SlidersHorizontal, SquareCheckBig, X, type LucideIcon } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type Hls from 'hls.js'
import { XP_PER_LESSON, XP_PER_MODULE, askAboutMoment, cancelDownload, changeAll, clockOf, downloadLesson, hot, markWatched, onJumpVideo, playChime, prefetch, restore, send, sizeInWords, snapshot, useDownloads, useGet, useTitle, useOnline, wasWatched, type Row } from '../api'
import { CountUp, ModuleStairs } from './Learn'
import { Steppy } from '../components/Steppy'
import { LessonThumb, LoadError, MentorLink } from './Welcome'

// Lesson page: the course outline on the left, the lesson on the right.
// The page frame (outline, bars) stays on screen while you move between lessons. Only the lesson area is swapped.
export default function Lesson() {
  const { id } = useParams()
  return <LessonPage id={Number(id)} />
}

// A tick that draws itself (draw = true) or is simply there (draw = false)
function Tick({ draw, size = 14 }: { draw: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <m.path d="M20 6 9 17l-5-5" initial={{ pathLength: draw ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.25 }} />
    </svg>
  )
}

// A padlock that opens: the top part lifts up and swings open
function Padlock({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" fillOpacity="0.15" />
      <m.path d="M8 11V7a4 4 0 0 1 8 0v4" style={{ transformBox: 'fill-box', transformOrigin: 'left bottom' }} initial={{ y: 0, rotate: 0 }} animate={{ y: -3, rotate: -28 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.3 }} />
    </svg>
  )
}

// The staircase: one step for each lesson, rising to the right. Orange = climbed, light orange = the next step. The learner (a white dot) hops up to the newest step.
function Staircase({ done, total, height = 56, climbed = -1 }: { done: number; total: number; height?: number; climbed?: number }) {
  const barHeight = (i: number) => (height * (25 + (75 * (i + 1)) / total)) / 100
  const standing = Math.min(Math.max(done - 1, 0), total - 1)
  return (
    <div className="relative" style={{ height: height + 12 }} role="img" aria-label={`${done} of ${total} steps climbed`}>
      <div className="absolute inset-x-0 bottom-0 flex items-end" style={{ height }}>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="px-px" style={{ width: `${100 / total}%`, height: barHeight(i) }}>
            <div className={`h-full rounded-t-sm ${i < done ? 'bg-accent' : i === done ? 'bg-accent/45' : 'bg-soft'} ${i === climbed ? 'climb' : ''}`} />
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 flex justify-center" style={{ width: `${100 / total}%`, transform: `translateX(${standing * 100}%)`, transition: 'transform 0.5s cubic-bezier(0.3, 1.3, 0.5, 1)' }}>
        <span className="block size-3.5 rounded-full border-2 border-white bg-night shadow-sm shadow-night/40" style={{ transform: `translateY(${-barHeight(standing) - 2}px)`, transition: 'transform 0.5s cubic-bezier(0.3, 1.3, 0.5, 1)' }} />
      </div>
    </div>
  )
}

// The badge for a finished module: the Skillstair blocks, built one by one, with the orange block last
function Badge({ size = 104 }: { size?: number }) {
  const origin = { transformBox: 'fill-box' as const, transformOrigin: 'center' }
  const blocks = [[17, 59], [38, 59], [59, 59], [38, 38], [59, 38]]
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} role="img" aria-label="Module badge">
      <rect x="4" y="4" width="88" height="88" rx="26" fill="#1B2B5C" />
      <rect x="4" y="4" width="88" height="88" rx="26" fill="none" stroke="#F97316" strokeWidth="3" strokeDasharray="1 7" strokeLinecap="round" opacity="0.7" />
      {blocks.map(([x, y], i) => (
        <m.g key={i} style={origin} initial={{ opacity: 0, y: -10, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, delay: 0.15 + i * 0.1 }}>
          <rect x={x} y={y} width="18" height="18" rx="5" fill="#FFFFFF" />
        </m.g>
      ))}
      <m.g style={origin} initial={{ opacity: 0, y: -26, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.75 }}>
        <rect x="59" y="17" width="18" height="18" rx="5" fill="#F97316" />
      </m.g>
    </svg>
  )
}

// Colours of the confetti: Skillstair orange, white and peach (they show on the navy level-up screen and on the dark cover)
const confettiColours = ['#F97316', '#FFFFFF', '#FFEDD5', '#FDBA74', '#F97316']

// A short confetti burst from the middle of the screen (more pieces for the whole course). It cannot be clicked and is hidden from screen readers.
function Confetti({ count }: { count: number }) {
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.2
    const distance = 120 + (i % 5) * 42
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance - 60, spin: (i % 2 ? 1 : -1) * (180 + i * 20), colour: confettiColours[i % confettiColours.length], wide: i % 2 === 0 }
  })
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center">
      {pieces.map((p, i) => (
        <m.span key={i} className={`absolute rounded-sm ${p.wide ? 'h-2 w-3.5' : 'size-2.5'}`} style={{ backgroundColor: p.colour }}
          initial={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }} animate={{ opacity: 0, x: p.x, y: p.y + 130, rotate: p.spin, scale: 0.6 }} transition={{ duration: 0.95, ease: 'easeOut' }} />
      ))}
    </div>
  )
}

// What the level-up screen shows about a finished module
type LevelUp = { step: number; steps: number; xp: number; modules: Row[]; from: number; track: string }

// The big moment: the level-up screen for a finished module, or "you reached the top" for the whole course
function Celebration({ kind, module, level, onClose, onPath }: { kind: 'module' | 'course'; module: string; level?: LevelUp; onClose: () => void; onPath: () => void }) {
  const calm = useReducedMotion()
  const close = useRef<HTMLButtonElement>(null)
  const [top, setTop] = useState(false)
  const [shared, setShared] = useState('')
  const course = kind === 'course'

  useEffect(() => {
    close.current?.focus()
    const chime = window.setTimeout(() => playChime(true), 600)
    const timer = window.setTimeout(() => setTop(true), 350)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(chime)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // Opens the phone share menu, or copies the Skillstair link on a laptop
  async function share() {
    const text = `I just climbed to Step ${level?.step} of ${level?.track} on Skillstair!`
    if (navigator.share) {
      await navigator.share({ title: 'Skillstair', text, url: window.location.origin }).catch(() => undefined)
    } else {
      await navigator.clipboard?.writeText(`${text} ${window.location.origin}`).catch(() => undefined)
      setShared('Link copied. Paste it to share it.')
    }
  }

  // The level-up screen covers the whole screen
  if (!course && level) {
    return (
      <>
        {!calm && <Confetti count={44} />}
        <m.div role="dialog" aria-modal="true" aria-labelledby="celebration-title" className="fixed inset-0 z-50 overflow-y-auto bg-night text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex items-center justify-center gap-4">
              <m.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}><Steppy mood="climb" size={140} label="Steppy climbing the stairs" /></m.div>
              <Badge size={84} />
            </div>
            <p className="rounded-2xl bg-card px-4 py-2 font-semibold text-ink shadow-sm shadow-night/20">Module done! You climbed a step.</p>
            <p className="text-xs font-semibold text-onnavy">Level up</p>
            <h2 id="celebration-title" className="font-heading text-title font-semibold">You climbed to Step {level.step}!</h2>
            <p className="text-base text-onnavy">You finished “{module}”.</p>
            <div className="mt-1 w-full max-w-xs"><ModuleStairs modules={level.modules} height={150} from={level.from} /></div>
            <p className="rounded-full bg-accent px-6 py-2 font-heading text-section font-semibold text-accent-ink">+<CountUp value={level.xp} start={0} /> XP</p>
            <p className="text-sm text-onnavy">{XP_PER_LESSON} XP for each lesson, and {XP_PER_MODULE} XP for finishing the module.</p>
            {shared && <p role="status" className="text-sm font-semibold">{shared}</p>}
            <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
              <button type="button" onClick={share} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-white/60 px-4 text-base font-semibold text-white hover:bg-white/10"><Share2 size={20} aria-hidden="true" />Share</button>
              <button ref={close} type="button" onClick={onClose} className="btn-main flex-1">Continue</button>
            </div>
          </div>
        </m.div>
      </>
    )
  }

  return (
    <>
      {!calm && <Confetti count={64} />}
      <m.div className="fixed inset-0 z-50 flex items-end justify-center bg-night/55 p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        <m.div role="dialog" aria-modal="true" aria-labelledby="celebration-title" className="flex w-full max-w-md flex-col items-center gap-3 rounded-3xl bg-card p-6 text-center shadow-xl" initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
          <p className="eyebrow">Course complete</p>
          <m.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}><Steppy mood="climb" className="h-40 lg:h-52" label="Steppy climbing to the top of the stairs" /></m.div>
          <div className="w-full max-w-xs"><Staircase done={top ? 12 : 0} total={12} height={84} /></div>
          <h2 id="celebration-title" className="font-heading text-title font-semibold">You reached the top!</h2>
          <p className="text-base text-muted">{`You climbed every step of ${module}. Next, finish your projects.`}</p>
          <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row-reverse">
            <button ref={close} type="button" onClick={onPath} className="btn-main">See my path</button>
            <button type="button" onClick={onClose} className="btn-outline">Stay here</button>
          </div>
        </m.div>
      </m.div>
    </>
  )
}

// One lesson in the outline: type icon, title, minutes and status
function LessonRow({ lesson, previousTitle, current, fresh, justDone, saved, onPick }: { lesson: Row; previousTitle: string; current: boolean; fresh: boolean; justDone: boolean; saved: boolean; onPick: () => void }) {
  const [why, setWhy] = useState(false)
  const locked = lesson.state === 'locked'
  const done = lesson.state === 'done'
  const body = (
    <>
      {fresh && <m.span aria-hidden="true" className="absolute inset-0 rounded-xl bg-sky" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.8, delay: 0.5 }} />}
      <span className={`relative w-[72px] shrink-0 rounded-lg ${current ? 'ring-2 ring-brand' : ''} ${locked ? 'opacity-45 grayscale' : ''}`}>
        <LessonThumb size="small" title={lesson.title} moduleNumber={lesson.module_number} lessonNumber={lesson.lesson_number} minutes={lesson.minutes} />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className={`block text-base leading-snug lg:text-sm ${current ? 'font-bold' : 'font-semibold'}`}>{lesson.title}</span>
        <span className="block text-xs text-muted">{lesson.minutes ? `${lesson.minutes} min` : 'Coming soon'}{lesson.has_quiz && ' · Quick check'}</span>
        {locked && <span className="block text-xs text-muted">Finish the lesson above first</span>}
      </span>
      <span className="relative flex shrink-0 items-center">
        {saved && <span className="mr-2 flex items-center text-link" title="Downloaded for offline"><span className="sr-only">Downloaded for offline</span><Download size={14} aria-hidden="true" /><Check size={11} strokeWidth={3.5} aria-hidden="true" /></span>}
        {done && <span className="flex size-6 items-center justify-center rounded-full bg-brand text-white"><span className="sr-only">Done</span><Tick draw={justDone} size={13} /></span>}
        {!done && current && <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-white">Now</span>}
        {!done && !current && locked && !fresh && <span className="text-muted"><span className="sr-only">Locked</span><Lock size={18} aria-hidden="true" /></span>}
        {!done && !current && fresh && <span className="text-accent-text"><span className="sr-only">Just opened</span><Padlock size={20} /></span>}
        {!done && !current && !locked && !fresh && <span className="text-xs font-semibold text-link">Open</span>}
      </span>
    </>
  )
  const style = `relative flex min-h-14 w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left ${current ? 'bg-pale ring-2 ring-brand' : ''}`
  // A locked lesson never opens. Pressing it explains why.
  if (locked) {
    return (
      <div>
        <button type="button" onClick={() => setWhy(!why)} aria-expanded={why} className={`${style} opacity-80 hover:bg-pale`}>{body}</button>
        {why && <p role="status" className="mx-2.5 mb-1 rounded-xl bg-sky p-3 text-sm text-accent-text">Finish <strong>{previousTitle}</strong> first: pass its quick check (2 of 3 right), then this one opens.</p>}
      </div>
    )
  }
  return <Link to={`/lesson/${lesson.id}`} {...hot(`/lesson/${lesson.id}`)} onClick={onPick} aria-current={current ? 'page' : undefined} className={`${style} ${current ? '' : 'hover:bg-pale'}`}>{body}</Link>
}

// The course outline: progress, the staircase, and the lessons grouped by module
function Outline({ outline, course, currentId, freshId, justDoneId, onPick }: { outline: Row; course: string; currentId: number; freshId: number | null; justDoneId: number | null; onPick: () => void }) {
  const { items: savedLessons } = useDownloads()
  const savedIds = new Set(savedLessons.map((d) => d.lessonId)) // lessons downloaded on this device get a small icon
  const here = useRef<HTMLDivElement>(null)
  // Scroll the outline box (not the whole page) so the current lesson is in the middle (only when it is out of sight)
  useEffect(() => {
    const row = here.current
    const box = row?.closest('[data-outline-scroll]')
    if (!row || !box) return
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top
    const hidden = top < 0 || top + row.offsetHeight > box.clientHeight
    if (hidden || box.scrollTop === 0) box.scrollTop += top - box.clientHeight / 2 + row.offsetHeight / 2
  }, [currentId])
  const order: Row[] = outline.modules.flatMap((mod: Row) => mod.lessons) // every lesson in order (to name the lesson before a locked one)
  const climbedIndex = justDoneId === null ? -1 : order.findIndex((l: Row) => l.id === justDoneId)

  return (
    <div className="flex flex-col gap-5 p-4 lg:p-5">
      <div className="flex flex-col gap-3">
        <div className="hidden items-center justify-between lg:flex">
          <Link to="/learn" className="link -ml-1 self-start text-sm"><ChevronLeft size={16} aria-hidden="true" />Back to the path</Link>
        </div>
        <div>
          <p className="eyebrow">Your climb</p>
          <h2 className="font-heading text-base leading-snug font-semibold">{course}</h2>
        </div>
        <Staircase done={outline.done} total={outline.total} climbed={climbedIndex} />
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-base">
            <span className="font-semibold">{outline.done} of {outline.total} lessons done</span>
            <span className="font-heading font-semibold text-link">{outline.percent}%</span>
          </div>
        </div>
      </div>

      {outline.modules.map((module: Row) => (
        <section key={module.title} aria-label={module.title} className="flex flex-col gap-1">
          <div className="flex items-center gap-2 px-1">
            <h3 className="flex-1 text-xs font-bold text-muted">{module.title}</h3>
            {module.complete ? (
              <span className="flex items-center gap-1 rounded-full bg-accent-tint px-2 py-0.5 text-xs font-bold text-accent-text"><span className="inline-block size-2.5 rounded-sm bg-accent" aria-hidden="true" />Badge earned</span>
            ) : (
              <span className="text-xs font-semibold text-muted">{module.done}/{module.lessons.length}</span>
            )}
          </div>
          {module.lessons.map((lesson: Row) => (
            <div key={lesson.id} ref={lesson.id === currentId ? here : undefined} className="-m-1 p-1 [contain-intrinsic-size:auto_64px] [content-visibility:auto]">
              <LessonRow lesson={lesson} previousTitle={order[order.findIndex((l: Row) => l.id === lesson.id) - 1]?.title ?? 'the lesson before it'} current={lesson.id === currentId} fresh={lesson.id === freshId} justDone={lesson.id === justDoneId} saved={savedIds.has(lesson.id)} onPick={onPick} />
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

// Shows or hides one caption track
function showTrack(track: TextTrack, on: boolean) {
  track.mode = on ? 'showing' : 'hidden'
}

// A small outline button with an icon, used under the video. "sub" is a small second line (for example a file size).
// How a lesson video plays: "mp4" (the plain file, as always), "native" (the browser plays the stream itself: Safari and iPhones) or "hlsjs" (the hls.js player, loaded only when needed)
type PlayMode = 'mp4' | 'native' | 'hlsjs'
// The quality choice: "auto" (the stream picks), "normal" (720p) or "low" (360p, Data saver)
type Level = 'auto' | 'normal' | 'low'
type VideoChapter = { start: number; title: string }

// Should this browser play the stream (HLS) by itself? Yes on Safari and iPhones (Apple's own player is best there).
// Other browsers use hls.js, which lets us start small, step up and pick the quality, even when a new Chrome could also play HLS alone.
function canPlayNativeHls() {
  const canPlay = document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== ''
  const apple = navigator.vendor.includes('Apple')
  return canPlay && (apple || !('MediaSource' in window))
}

// Adds up the lengths in a stream playlist ("#EXTINF:6.0,") to get the length of the video in seconds, without loading any video
function lengthOfPlaylist(text: string) {
  return [...text.matchAll(/#EXTINF:([0-9.]+)/g)].reduce((sum, found) => sum + Number(found[1]), 0)
}

// The chapters of a video as a bar under it: one piece for each chapter (like YouTube), the name of the chapter now playing and the time.
// Tap or click a piece to jump there; point at it (or tap it) to see its title. It listens to the video itself, so the rest of the page does not redraw while the video plays.
function ChapterBar({ video, chapters, guessLength, onJump }: { video: React.RefObject<HTMLVideoElement | null>; chapters: VideoChapter[]; guessLength: number | null; onJump: (seconds: number) => void }) {
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [tip, setTip] = useState<number | null>(null)
  useEffect(() => {
    const v = video.current
    if (!v) return
    // Reads the time and the length from the video
    const update = () => {
      setTime(v.currentTime)
      setLength(Number.isFinite(v.duration) ? v.duration : 0)
    }
    update()
    const events = ['timeupdate', 'durationchange', 'loadedmetadata', 'seeked', 'emptied']
    events.forEach((name) => v.addEventListener(name, update))
    return () => events.forEach((name) => v.removeEventListener(name, update))
  }, [video])
  useEffect(() => {
    if (tip === null) return
    const timer = window.setTimeout(() => setTip(null), 2500)
    return () => window.clearTimeout(timer)
  }, [tip])

  const total = length || guessLength || 0
  const endOf = (i: number) => chapters[i + 1]?.start ?? (total > chapters[i].start ? total : chapters[i].start + 1)
  const now = chapters.reduce((found, c, i) => (time + 0.25 >= c.start ? i : found), 0)
  return (
    <section aria-label="Video parts" className="-mt-3 flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-sm font-semibold"><span className="text-muted">Part {now + 1} of {chapters.length}: </span>{chapters[now].title}</p>
        <p className="shrink-0 text-sm text-muted tabular-nums">{clockOf(time)}{total ? ` / ${clockOf(total)}` : ''}</p>
      </div>
      <div className="flex gap-0.5">
        {chapters.map((c, i) => {
          const part = Math.min(1, Math.max(0, (time - c.start) / (endOf(i) - c.start)))
          return (
            <button key={c.start} type="button" style={{ flexGrow: endOf(i) - c.start }} aria-label={`${c.title}. Starts at ${clockOf(c.start)}. Jump to it`} aria-current={i === now ? 'true' : undefined}
              onClick={() => { onJump(c.start); setTip(i) }} onPointerEnter={() => setTip(i)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(i)} onBlur={() => setTip(null)} className="group relative flex min-h-11 min-w-3 basis-0 items-center">
              <span aria-hidden="true" className="h-2.5 w-full origin-center scale-y-60 overflow-hidden rounded-full bg-soft transition-transform group-hover:scale-y-100 group-focus-visible:scale-y-100">
                <span className="block h-full origin-left bg-accent" style={{ transform: `scaleX(${part})` }} />
              </span>
              {tip === i && <span role="tooltip" className={`absolute bottom-full z-10 mb-1 w-max max-w-56 rounded-xl bg-night px-3 py-1.5 text-left text-xs font-semibold text-white shadow-pop ${i > chapters.length * 0.6 ? 'right-0' : 'left-0'}`}>{c.title} · {clockOf(c.start)}</span>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Tool({ label, onClick, disabled, icon: Glyph, sub, expanded, pressed }: { label: string; onClick: () => void; disabled?: boolean; icon: LucideIcon; sub?: string; expanded?: boolean; pressed?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-expanded={expanded} aria-pressed={pressed} className={`flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:border-line-dark hover:bg-pale active:bg-soft disabled:opacity-50 ${pressed ? 'bg-pale text-accent-text' : 'bg-card'}`}>
      <Glyph size={18} aria-hidden="true" />
      {label}
      {sub && <span className="font-normal text-muted">{sub}</span>}
    </button>
  )
}

// The download button. Three looks: "Download for offline"; a progress circle with a Cancel button while it downloads;
// and "Downloaded" (it opens the Downloads page). percent is null while the file size is not known.
function DownloadTool({ downloading, percent, saved, size, disabled, onStart, onCancel, onOpen }: { downloading: boolean; percent: number | null; saved: string | null; size: number | null; disabled: boolean; onStart: () => void; onCancel: () => void; onOpen: () => void }) {
  if (downloading) {
    return (
      <button type="button" onClick={onCancel} aria-label={`Downloading${percent === null ? '' : `, ${percent} percent`}. Cancel the download`} className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-pale px-3 text-sm font-semibold text-link">
        <span role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined} className="relative flex size-11 items-center justify-center">
          <svg viewBox="0 0 36 36" className={`absolute inset-0 -rotate-90 ${percent === null ? 'animate-spin' : ''}`} aria-hidden="true">
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-soft" />
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-accent" strokeDasharray={`${((percent ?? 25) / 100) * 94.2} 94.2`} />
          </svg>
          <span className="relative text-xs font-bold tracking-tight">{percent === null ? '' : `${percent}%`}</span>
        </span>
        Cancel
      </button>
    )
  }
  if (saved) return <Tool label="Downloaded" sub={saved} onClick={onOpen} pressed icon={Download} />
  return <Tool label="Download" sub={size ? sizeInWords(size) : undefined} onClick={onStart} disabled={disabled} icon={Download} />
}

// A short phone buzz when the quick check is passed (only on phones that can, and never with "reduce motion")
function buzz() {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(50)
}

// Grey placeholder boxes, shown only while the very first lesson of a visit is loading
function LessonSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Getting your lesson ready...">
      <div className="flex flex-col gap-3">
        <div className="h-4 w-48 rounded skeleton" />
        <div className="h-9 w-3/4 rounded skeleton" />
        <div className="h-4 w-32 rounded skeleton" />
      </div>
      <div className="aspect-video w-full rounded-3xl skeleton" />
      <div className="h-24 rounded-2xl skeleton" />
    </div>
  )
}

// Grey placeholder rows for the outline (first load only)
function OutlineSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4 lg:p-5" role="status" aria-label="Getting your course ready...">
      <div className="h-5 w-2/3 rounded skeleton" />
      <div className="h-14 rounded skeleton" />
      {Array.from({ length: 7 }, (_, i) => <div key={i} className="h-12 rounded-xl skeleton" />)}
    </div>
  )
}

// The outline after a lesson is finished: that lesson is done, the next one opens, and the counts are updated (the same sums as the server)
function finishLesson(outline: Row, lessonId: number, openNext: boolean): Row {
  const all: Row[] = outline.modules.flatMap((module: Row) => module.lessons)
  const at = all.findIndex((l) => l.id === lessonId)
  const nextId = at >= 0 ? all[at + 1]?.id : undefined
  const modules = outline.modules.map((module: Row) => {
    const lessons = module.lessons.map((l: Row) => (l.id === lessonId ? { ...l, state: 'done' } : openNext && l.id === nextId && l.state === 'locked' ? { ...l, state: 'open' } : l))
    const done = lessons.filter((l: Row) => l.state === 'done').length
    return { ...module, lessons, done, complete: done === lessons.length }
  })
  const done: number = modules.reduce((sum: number, module: Row) => sum + module.done, 0)
  return { ...outline, modules, done, percent: outline.total ? Math.round((done * 100) / outline.total) : 0 }
}

// Shows a finished lesson at once in every remembered lesson (its tick, the open next lesson and the progress), before the server answers
function showFinished(lessonId: number) {
  changeAll('/api/chapters/', (c) => ({ ...c, done: c.done || c.id === lessonId, outline: finishLesson(c.outline, lessonId, !(c.id === lessonId && c.project?.needed)) }))
}

// The state of one lesson in the outline (done, open or locked)
function stateOf(outline: Row | undefined, lessonId: number | null) {
  const all: Row[] = outline ? outline.modules.flatMap((module: Row) => module.lessons) : []
  return all.find((l) => l.id === lessonId)?.state as string | undefined
}

// Splits "Do this: 1) first 2) second" into the opening words, a list of steps, and any closing words. A number only starts a new step when it is the next one (1, then 2, then 3), so "sum(prices) adds them" is never cut.
function splitSteps(text: string): { intro: string; steps: string[]; after: string } {
  const starts: { at: number; length: number }[] = []
  const found = text.matchAll(/(^|\s)(\d{1,2})\)\s+/g)
  for (const match of found) {
    if (Number(match[2]) === starts.length + 1) starts.push({ at: match.index ?? 0, length: match[0].length })
  }
  if (starts.length < 2) return { intro: text, steps: [], after: '' }
  const steps = starts.map((start, i) => text.slice(start.at + start.length, i + 1 < starts.length ? starts[i + 1].at : text.length).trim())
  // "Check your answers: ..." written at the end of the last step is not part of that step: show it on its own line
  let after = ''
  const check = steps[steps.length - 1].indexOf('Check your answers')
  if (check > 0) {
    after = steps[steps.length - 1].slice(check)
    steps[steps.length - 1] = steps[steps.length - 1].slice(0, check).trim()
  }
  return { intro: text.slice(0, starts[0].at).trim(), steps, after }
}

// Shows one line of practice text: web links become real links (new tab) and code-like words get a code look.
function PracticeLine({ text }: { text: string }) {
  // links first, then `backticks`, file names, table columns like df["price"].sum(), calls like sum(prices) or np.array([1, 2]), and words like np.array
  const pattern = /(https?:\/\/[^\s]+|`[^`]+`|[\w-]+\.(?:ipynb|csv|py)\b|[A-Za-z_]\w*\[+"[^\]]+\]+(?:\.\w+(?:\([^)]*\))?)*|[A-Za-z_][\w.]*\(.*?\)(?=[\s,.;:]|$)|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+)/g
  const parts = text.split(pattern)
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return part
        if (part.startsWith('http')) {
          // keep a closing dot or comma out of the link
          const link = part.replace(/[.,;:!?)]+$/, '')
          return (
            <span key={i}>
              <a href={link} target="_blank" rel="noopener noreferrer" className="[overflow-wrap:anywhere] font-semibold text-link underline">{link}</a>
              {part.slice(link.length)}
            </span>
          )
        }
        const code = part.startsWith('`') ? part.slice(1, -1) : part
        return <code key={i} className="rounded bg-soft px-1.5 py-0.5 font-mono text-sm break-words text-ink">{code}</code>
      })}
    </>
  )
}

// The practice task as a checklist: opening words, then each numbered step with a tick box. The ticks are remembered on this device (saveKey).
export function PracticeText({ text, saveKey }: { text: string; saveKey?: string }) {
  const { intro, steps, after } = splitSteps(text)
  const [ticked, setTicked] = useState<number[]>(() => {
    try {
      return saveKey ? JSON.parse(localStorage.getItem(saveKey) ?? '[]') : []
    } catch {
      return []
    }
  })
  // Ticks or unticks one step and remembers it
  function toggle(i: number) {
    const next = ticked.includes(i) ? ticked.filter((n) => n !== i) : [...ticked, i]
    setTicked(next)
    if (saveKey) localStorage.setItem(saveKey, JSON.stringify(next))
  }
  const doneCount = ticked.filter((i) => i < steps.length).length
  return (
    <div className="flex flex-col gap-4 text-base leading-relaxed">
      {intro && <p><PracticeLine text={intro} /></p>}
      {steps.length > 0 && (
        <>
          <div className="flex items-center gap-3" role="status">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-soft" aria-hidden="true">
              <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${doneCount / steps.length})`, transition: 'transform 0.4s cubic-bezier(0.2, 0.7, 0.2, 1)' }} />
            </div>
            <span className="small font-semibold text-muted">{doneCount} of {steps.length} steps done</span>
          </div>
          <ol className="flex flex-col gap-2">
            {steps.map((step, i) => (
              <li key={i} className={`rounded-2xl border-2 ${ticked.includes(i) ? 'border-transparent bg-pale' : 'border-line bg-card'}`}>
                {/* The whole row is one label, so the tap target is the full row (at least 44px tall). */}
                <label className={`flex min-h-11 cursor-pointer items-start gap-3 p-3 ${ticked.includes(i) ? 'text-muted' : ''}`}>
                  <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} className="check mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="mr-1.5 font-heading font-semibold text-link">{i + 1}.</span><PracticeLine text={step} />
                  </span>
                </label>
              </li>
            ))}
          </ol>
        </>
      )}
      {after && <p className="inset"><PracticeLine text={after} /></p>}
    </div>
  )
}

// The last sentence of a project lesson's practice task (written in content.json). The lesson page shows the section below in its place.
const BUILD_SENTENCE = 'Now build your own version with real data in the Build tab.'

// The way from the practice task to this lesson's own project. A project that is not open yet gets no link, only what to do first.
// The button is an outline one: the bottom bar already holds the main button.
function OwnVersion({ project, open, hasQuiz }: { project: Row; open: boolean; hasQuiz: boolean }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line pt-4" aria-labelledby="own-version">
      <h3 id="own-version" className="h3">Now build your own version</h3>
      <p className="text-base text-muted">Use real data and send it for review. Once approved, you can add it to your CV.</p>
      {open ? (
        <Link to={`/project/${project.id}`} {...hot(`/project/${project.id}`)} className="btn-outline mt-1 sm:w-auto sm:self-start sm:px-6">{project.sent ? 'View your project' : 'Open this project'}</Link>
      ) : (
        <p className="inset font-semibold">{hasQuiz ? 'Pass the quick check above first. Then this project opens.' : 'Mark this lesson as done first. Then this project opens.'}</p>
      )}
    </section>
  )
}

// The lesson area: video, quick check and practice. It starts fresh (answers, retry...) for every lesson because the page gives it a new key.
function LessonBody({ lesson, justDoneId, onTick, onUntick, onCelebrate }: { lesson: Row; justDoneId: number | null; onTick: (nextId: number | null) => void; onUntick: () => void; onCelebrate: (result: Row) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [ended, setEnded] = useState(() => wasWatched(lesson.id as number)) // watched to the end before (for example offline)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [retry, setRetry] = useState(false)
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [saveProblem, setSaveProblem] = useState('')
  const navigate = useNavigate()
  const { items: savedLessons, active: downloading } = useDownloads()
  const savedCopy = savedLessons.find((d) => d.lessonId === lesson.id)
  const percent = downloading.get(lesson.id as number) // a number while downloading (null = size unknown), undefined when not
  const [misses, setMisses] = useState(0)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState('')
  const banner = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()
  const lessonId = lesson.id as number
  const location = useLocation()

  // The video is not touched until the learner presses the thumbnail: no video address is set, so no video data is loaded before that.
  // `loading` = pressed, waiting for the first picture. `covered` = the thumbnail is still over the video.
  // Coming from the Home page with "play" in the link: start straight away
  const fromLink = Boolean((location.state as { play?: boolean } | null)?.play) && Boolean(lesson.video_url || lesson.hls_url)
  const [started, setStarted] = useState(fromLink)
  const [loading, setLoading] = useState(fromLink)
  const [covered, setCovered] = useState(true)

  // How this lesson plays: an adaptive stream (HLS) when the lesson has an hls_url and this browser can play it, otherwise the plain MP4 exactly as before.
  // If the stream fails for any reason, the page switches to the MP4 by itself and carries on from the same second.
  const hlsUrl: string = lesson.hls_url ?? ''
  const [firstMode] = useState<PlayMode>(() => (!hlsUrl ? 'mp4' : canPlayNativeHls() ? 'native' : 'MediaSource' in window || 'ManagedMediaSource' in window ? 'hlsjs' : 'mp4'))
  const [streamFailed, setStreamFailed] = useState(false)
  const mode: PlayMode = streamFailed ? 'mp4' : firstMode
  const streaming = mode !== 'mp4'
  const player = useRef<Hls | null>(null) // the hls.js player (only in "hlsjs" mode)
  const [levelsReady, setLevelsReady] = useState(false)
  const [streamLength, setStreamLength] = useState<number | null>(null) // the length of the video, read from the stream's playlist (known before the learner presses play)
  const chapters: VideoChapter[] = lesson.video_url || hlsUrl ? lesson.chapters ?? [] : []

  // Video quality. A stream has three choices: Auto, 720p and 360p (Data saver). A plain MP4 has two: normal (720p) and Data saver (360p, only when the lesson has that file).
  const { data: me } = useGet('/api/me')
  const hasLow = Boolean(lesson.video_url_low)
  const [picked, setPicked] = useState<Level | null>(null) // what the learner chose on this page
  const [menu, setMenu] = useState<'' | 'quality' | 'chapters'>('')
  // A menu that opens near the bottom bar of a phone is scrolled into view, so no row hides behind the bar
  useEffect(() => {
    if (menu) document.querySelector('[data-video-menu]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [menu])
  const [tipSeen, setTipSeen] = useState(() => localStorage.getItem('dataSaverTip') === '1')
  const [sizeOf, setSizeOf] = useState<{ url: string; bytes: number } | null>(null)
  // The level in use: the pick, else Data saver when the profile (or what this browser remembers) says so, else Auto for a stream and normal for an MP4
  const saverPref = me ? me.data_saver : null
  const saver = saverPref ?? localStorage.getItem('dataSaver') === '1'
  const level: Level = picked ?? (saver ? 'low' : streaming ? 'auto' : 'normal')
  const quality: 'normal' | 'low' = level === 'low' ? 'low' : 'normal' // used for the MP4 and for downloads (which always use the MP4)
  const resume = useRef<{ time: number; play: boolean } | null>(fromLink ? { time: 0, play: true } : null)
  const videoSrc: string = hasLow && quality === 'low' ? lesson.video_url_low : lesson.video_url
  // In "native" mode the quality is the stream's own playlist for that quality (made by tools/prepare_video.py)
  const streamBase = hlsUrl.slice(0, hlsUrl.lastIndexOf('/') + 1)
  const nativeSrc = level === 'low' ? `${streamBase}360p/index.m3u8` : level === 'normal' ? `${streamBase}720p/index.m3u8` : hlsUrl

  // The learner picks a quality from the menu: remember it in the browser and in the profile.
  // When the video file changes, the place in the video and play/pause are kept, and put back when the new file is ready.
  function chooseQuality(next: Level) {
    setMenu('')
    if (next === level) return
    const v = video.current
    resume.current = v && mode !== 'hlsjs' ? { time: v.currentTime, play: !v.paused && !v.ended } : null
    setPicked(next)
    localStorage.setItem('dataSaver', next === 'low' ? '1' : '0')
    changeAll('/api/me', (data) => ({ ...data, data_saver: next === 'low' }))
    send('PUT', '/api/me', { data_saver: next === 'low' }).catch(() => undefined)
  }

  // Jumps to a second of the video and plays (used by the chapters)
  function jumpTo(seconds: number) {
    if (!started) return startVideo(seconds)
    const v = video.current
    if (!v) return
    v.currentTime = seconds
    v.play().catch(() => undefined)
  }

  // The learner pressed the thumbnail: the video gets its address now and starts (a place to start from can be given, for example from a chapter)
  function startVideo(at = 0) {
    if (started || !hasVideo) return
    resume.current = { time: at, play: true }
    setStarted(true)
    setLoading(true)
  }

  // Plays the video that has its address already. If the browser refuses (it wants a fresh tap), the thumbnail stays so the learner can tap again.
  function playNow() {
    setLoading(true)
    video.current?.play().catch(() => setLoading(false))
  }

  // The "play" in the link is used up (so a reload of the page does not try to play by itself)
  useEffect(() => {
    if (fromLink) navigate(location.pathname, { replace: true, state: null })
  }, [fromLink, location.pathname, navigate])

  // The stream with hls.js (only in "hlsjs" mode and only after the learner pressed the thumbnail; the player's code is loaded then, not before).
  // It starts on the smallest picture so it begins fast, then steps up by itself.
  useEffect(() => {
    const v = video.current
    if (mode !== 'hlsjs' || !v || !started) return
    let stopped = false
    let instance: Hls | null = null
    // The stream cannot be played: carry on with the MP4 from the same second
    const giveUp = () => {
      if (stopped) return
      resume.current = { time: v.currentTime, play: !v.paused && !v.ended }
      setStreamFailed(true)
    }
    // The "light" build of hls.js (smaller: no subtitles or ads). It ships without its own types, so we say what it is.
    // @ts-expect-error hls.js/light has no type file of its own
    const loading = import('hls.js/light') as Promise<{ default: typeof Hls }>
    loading.then(
      ({ default: HlsPlayer }) => {
        if (stopped) return
        if (!HlsPlayer.isSupported()) return giveUp()
        const made: Hls = new HlsPlayer({ autoStartLoad: false, startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 30 })
        instance = made
        player.current = made
        made.on(HlsPlayer.Events.MANIFEST_PARSED, () => {
          setLevelsReady(true)
          made.startLoad()
          // The length of the video, from the smallest picture's playlist (a few lines of text)
          const smallest = made.levels[0]?.uri
          if (smallest) fetch(smallest).then((reply) => reply.text()).then((text) => !stopped && setStreamLength(lengthOfPlaylist(text) || null)).catch(() => undefined)
        })
        made.on(HlsPlayer.Events.ERROR, (_event, problem) => problem.fatal && giveUp())
        made.attachMedia(v)
        made.loadSource(hlsUrl)
      },
      () => giveUp(),
    )
    return () => {
      stopped = true
      instance?.destroy()
      player.current = null
      setLevelsReady(false)
    }
  }, [mode, hlsUrl, started])

  // The stream follows the quality choice: Auto lets it decide, 720p is the biggest picture, 360p the smallest
  useEffect(() => {
    const current = player.current
    if (current && levelsReady) current.currentLevel = level === 'auto' ? -1 : level === 'low' ? 0 : current.levels.length - 1
  }, [level, levelsReady])

  // The new video file is ready: go back to where the learner was
  function restorePlace() {
    const v = video.current
    const place = resume.current
    if (!v || !place) return
    resume.current = null
    v.currentTime = place.time
    if (place.play) v.play().catch(() => setLoading(false)) // when the browser refuses, the thumbnail stays so a second tap works
  }

  // The saved profile wins: keep this browser's memory (the backup) in step with it
  useEffect(() => {
    if (saverPref !== null) localStorage.setItem('dataSaver', saverPref ? '1' : '0')
  }, [saverPref])

  // Escape closes the quality or chapters menu
  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu('')
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  // How big is the video file we would download? (asked with a tiny HEAD request; no size shown when the server does not say)
  const size = sizeOf?.url === videoSrc ? sizeOf.bytes : null
  useEffect(() => {
    if (!videoSrc) return
    let stopped = false
    fetch(videoSrc, { method: 'HEAD' })
      .then((response) => {
        const bytes = Number(response.headers.get('content-length'))
        if (!stopped && response.ok && bytes > 0) setSizeOf({ url: videoSrc, bytes })
      })
      .catch(() => undefined)
    return () => {
      stopped = true
    }
  }, [videoSrc])

  // A slow or limited connection: suggest the data saver once (never switch without asking)
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const slow = Boolean(connection?.saveData) || ['2g', '3g'].includes(connection?.effectiveType ?? '')
  const showTip = hasLow && slow && quality === 'normal' && level !== 'auto' && !tipSeen

  // Captions (only when the lesson has a .vtt file). On or off is remembered in this browser.
  const hasCaptions = Boolean(lesson.captions_url)
  const [captionsOn, setCaptionsOn] = useState(() => localStorage.getItem('captions') === '1')
  const [captionsBroken, setCaptionsBroken] = useState(false)
  const [captionHint, setCaptionHint] = useState('')

  // Shows or hides the caption track, and follows the video's own CC menu too
  useEffect(() => {
    const tracks = video.current?.textTracks
    const track = tracks?.[0]
    if (!hasCaptions || !tracks || !track) return
    showTrack(track, captionsOn)
    const follow = () => {
      const showing = track.mode === 'showing'
      setCaptionsOn(showing)
      localStorage.setItem('captions', showing ? '1' : '0')
    }
    tracks.addEventListener('change', follow)
    return () => tracks.removeEventListener('change', follow)
  }, [hasCaptions, captionsOn, started])

  // The caption file could not be loaded (wrong link, or R2 CORS not set): say so on the button instead of failing silently
  useEffect(() => {
    const element = video.current?.querySelector('track')
    if (!hasCaptions || !element) return
    const broken = () => setCaptionsBroken(true)
    element.addEventListener('error', broken)
    if (element.readyState === HTMLTrackElement.ERROR) broken() // the error may have come before this effect ran
    return () => element.removeEventListener('error', broken)
  }, [hasCaptions, started])

  // The CC button: turns captions on or off and remembers it. With no caption file (or one that did not load) it says why instead.
  function toggleCaptions() {
    if (!hasCaptions || captionsBroken) {
      setCaptionHint(hasCaptions ? "We couldn't load the captions. Try again later." : 'Captions for this lesson are coming soon.')
      window.setTimeout(() => setCaptionHint(''), 4000)
      return
    }
    setCaptionsOn(!captionsOn)
    localStorage.setItem('captions', captionsOn ? '0' : '1')
  }

  // Closes the tip for good (and switches when the learner said yes)
  function answerTip(switchNow: boolean) {
    localStorage.setItem('dataSaverTip', '1')
    setTipSeen(true)
    if (switchNow) chooseQuality('low')
  }

  // A new lesson starts at the top of the page
  useEffect(() => {
    document.querySelector('[data-scroll]')?.scrollTo({ top: 0 })
  }, [])

  // After the answers are checked, bring the result (and its tick or message) into view
  useEffect(() => {
    if (checked && banner.current) banner.current.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
  }, [checked, misses, calm, lesson.quiz.right, lesson.done])

  const hasVideo = Boolean(lesson.video_url || hlsUrl)
  const showQuality = hasLow || streaming
  const questions: Row[] = lesson.questions
  const hasQuiz = questions.length > 0
  const { need, right, total } = lesson.quiz
  const attempted = right !== null
  const reviewing = attempted && !retry
  const unlocked = !hasVideo || ended || lesson.done || attempted || lesson.test_mode // test_mode: an admin in Test mode
  const passed = hasQuiz && lesson.done
  // Only when we know the lesson's project: without it (the page is still loading) the sentence stays as plain text
  const ownProject: Row | null = lesson.project && lesson.practice_task?.includes(BUILD_SENTENCE) ? lesson.project : null

  // Jumps the video forward or back by some seconds
  function skip(seconds: number) {
    if (!started) return startVideo(Math.max(0, seconds))
    if (video.current) video.current.currentTime = Math.max(0, video.current.currentTime + seconds)
  }

  // "Ask Steppy about this moment": stops the video and opens Steppy with the time ("About 3:20: ") in the box
  function askAboutThis() {
    video.current?.pause()
    askAboutMoment(video.current?.currentTime ?? 0)
  }

  // Steppy's answer can have a "Jump to 3:20" button: the video goes there and plays
  useEffect(() => {
    return onJumpVideo((seconds) => {
      if (!started) {
        // The video has not been started yet: start it from that second
        resume.current = { time: seconds, play: true }
        setStarted(true)
        setLoading(true)
        return
      }
      const v = video.current
      if (!v) return
      v.currentTime = Math.min(Math.max(0, seconds), v.duration || seconds)
      v.play().catch(() => undefined)
      v.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }, [started])

  // Saves the lesson INSIDE the app (video in the chosen quality, captions, practice task) so it plays with no internet. No file goes to the Downloads folder.
  async function startDownload() {
    setSaveProblem('')
    setNote('')
    try {
      const result = await downloadLesson(lesson, videoSrc, quality)
      if (result === 'done') setNote('Downloaded. It plays with no internet, with captions. Find it in Downloads.')
    } catch (err) {
      setSaveProblem((err as Error).message)
    }
  }

  // Opens the phone share menu, or copies the lesson link on a laptop
  async function share() {
    setProblem('')
    if (navigator.share) {
      await navigator.share({ title: lesson.title, url: window.location.href }).catch(() => undefined)
    } else {
      await navigator.clipboard?.writeText(window.location.href)
      setNote('Link copied. Paste it to share this lesson.')
    }
  }

  // Sends all answers to be marked. The button says "Checking..." at once, and the result goes straight into the memory (no second request).
  async function check() {
    setProblem('')
    if (!navigator.onLine) {
      setProblem("You're offline right now. Connect to the internet to take the quick check.")
      return
    }
    setBusy('checking')
    try {
      const result = await send('POST', `/api/chapters/${lessonId}/quiz`, { answers })
      changeAll('/api/chapters/', (c) => (c.id === lessonId ? { ...c, questions: result.questions, quiz: result.quiz } : c))
      if (result.passed) {
        showFinished(lessonId)
        buzz()
        playChime()
      }
      setRetry(false)
      setChecked(true)
      if (result.first_pass) {
        onTick(lesson.project?.needed ? null : result.next_id)
        onCelebrate(result)
      }
      if (!result.passed) setMisses(misses + 1)
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy('')
  }

  // Clears the answers for another try (nothing is shuffled)
  function tryAgain() {
    setAnswers({})
    setRetry(true)
    setChecked(false)
  }

  // Marks a lesson without a quick check as done. The tick, the progress and the open next lesson show at once; if the server says no, it is all undone.
  async function markDone() {
    setProblem('')
    if (!navigator.onLine) {
      markWatched(lessonId, false) // written down on this device, sent by itself when the internet is back
      setProblem("You're offline right now. We saved that you watched this lesson, and your progress will update when you're back online.")
      return
    }
    setBusy('saving')
    const undo = snapshot()
    showFinished(lessonId)
    onTick(lesson.next_id)
    try {
      const result = await send('POST', `/api/chapters/${lessonId}/done`)
      if (result?.first_pass) onCelebrate(result)
    } catch (err) {
      restore(undo)
      onUntick()
      setProblem((err as Error).message)
    }
    setBusy('')
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="eyebrow land-hide">{lesson.module} · Lesson {lesson.position} of {lesson.total}</p>
        <h1 className="h1 land-sr">{lesson.title}</h1>
        <p className="land-hide flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
          <span className="flex items-center gap-1.5"><Clock size={16} aria-hidden="true" />{lesson.duration_min ? `${lesson.duration_min} min` : 'Video coming soon'}</span>
          {hasQuiz && <span className="flex items-center gap-1.5"><SquareCheckBig size={16} aria-hidden="true" />Quick check</span>}
          {lesson.done && <span className="flex items-center gap-1.5 font-semibold text-accent-text"><Tick draw={justDoneId === lessonId} size={16} />Done</span>}
        </p>
      </header>

      {showTip && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-sky p-4 text-accent-text sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base font-semibold">Slow or limited data? Switch to Data saver.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => answerTip(true)} className="btn-main min-h-11 w-auto px-4 text-base">Switch to Data saver</button>
            <button type="button" onClick={() => answerTip(false)} className="btn-outline min-h-11 w-auto px-4 text-base">Not now</button>
          </div>
        </div>
      )}
      {hasVideo ? (
        <div className="player-box relative">
          <video ref={video} controls={started} playsInline preload={started ? 'metadata' : 'none'} controlsList="nodownload" crossOrigin={hasCaptions ? 'anonymous' : undefined} poster={lesson.code ? `/posters/${lesson.code}.webp` : undefined}
            src={!started ? undefined : mode === 'mp4' ? videoSrc : mode === 'native' ? nativeSrc : undefined} onLoadedMetadata={restorePlace} onPlaying={() => { setLoading(false); setCovered(false) }} onEnded={() => setEnded(true)} className="aspect-video w-full rounded-3xl bg-black">
            {hasCaptions && started && <track kind="captions" srcLang="en" label="English" src={lesson.captions_url} />}
          </video>
          <div inert={!covered} className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${covered ? '' : 'pointer-events-none opacity-0'}`}>
            <LessonThumb title={lesson.title} moduleNumber={lesson.module_number} lessonNumber={lesson.lesson_number} minutes={lesson.duration_min} loading={loading} onPlay={() => (started ? playNow() : startVideo())} className="h-full" />
          </div>
          {started && !covered && (
            <button type="button" onClick={toggleCaptions} aria-pressed={captionsOn && hasCaptions && !captionsBroken}
              aria-label={!hasCaptions ? 'Captions are coming soon for this lesson' : captionsBroken ? 'Captions are not available' : captionsOn ? 'Captions are on. Turn them off' : 'Captions are off. Turn them on'}
              className={`absolute top-3 right-3 z-1 flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold shadow-lg ${captionsOn && hasCaptions && !captionsBroken ? 'bg-brand text-white' : 'border-2 border-white bg-black/75 text-white hover:bg-black'} ${!hasCaptions || captionsBroken ? 'opacity-70' : ''}`}>
              <Captions size={20} aria-hidden="true" />
              CC
              <span className="sr-only">{!hasCaptions ? 'coming soon' : captionsBroken ? 'not available' : captionsOn ? 'on' : 'off'}</span>
            </button>
          )}
          {captionHint && <p role="status" className="absolute top-16 right-3 left-3 z-1 ml-auto max-w-xs rounded-xl bg-black/85 px-3 py-2 text-sm font-semibold text-white">{captionHint}</p>}
        </div>
      ) : (
        <div className="player-box relative">
          <LessonThumb title={lesson.title} moduleNumber={lesson.module_number} lessonNumber={lesson.lesson_number} minutes={lesson.duration_min} soon />
        </div>
      )}

      {hasVideo && chapters.length > 0 && <ChapterBar video={video} chapters={chapters} guessLength={streamLength ?? (lesson.duration_min ? lesson.duration_min * 60 : null)} onJump={jumpTo} />}

      <div className="relative -mt-2 flex flex-wrap gap-2" role="group" aria-label="Video tools">
        <Tool label="Back 10s" onClick={() => skip(-10)} disabled={!hasVideo} icon={RotateCcw} />
        <Tool label="Forward 10s" onClick={() => skip(10)} disabled={!hasVideo} icon={RotateCw} />
        {showQuality && <Tool label="Quality" sub={level === 'auto' ? 'Auto' : level === 'low' ? '360p' : '720p'} onClick={() => setMenu(menu === 'quality' ? '' : 'quality')} expanded={menu === 'quality'} icon={SlidersHorizontal} />}
        {hasVideo && chapters.length > 0 && <Tool label="Parts" sub={String(chapters.length)} onClick={() => setMenu(menu === 'chapters' ? '' : 'chapters')} expanded={menu === 'chapters'} icon={ListVideo} />}
        <Tool label="Ask Steppy" onClick={askAboutThis} disabled={!hasVideo} icon={MessageCircle} />
        <DownloadTool downloading={downloading.has(lessonId)} percent={percent ?? null} saved={savedCopy ? (savedCopy.quality === 'low' ? '360p' : '720p') : null} size={size} disabled={!hasVideo} onStart={startDownload} onCancel={() => cancelDownload(lessonId)} onOpen={() => navigate('/downloads')} />
        <Tool label="Share" onClick={share} icon={Share2} />
        {menu === 'quality' && (
          <>
          <div aria-hidden="true" onClick={() => setMenu('')} className="menu-scrim fixed inset-0 z-30 bg-night/50 sm:hidden" />
          <div role="menu" data-video-menu aria-label="Video quality" className="scroll-mb-24 absolute top-full right-0 left-0 z-10 mt-2 flex flex-col gap-1 rounded-2xl border-2 border-line-dark bg-card p-2 shadow-xl sm:left-auto sm:w-72 max-sm:sheet-phone max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:z-40 max-sm:mt-0 max-sm:max-h-[70dvh] max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:border-b-0 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {(streaming
              ? ([['auto', 'Auto', 'Starts small, then gets sharper by itself'], ['normal', '720p', 'Best picture'], ['low', '360p (Data saver)', 'Uses much less data']] as const)
              : ([['normal', 'Normal (720p)', 'Best picture'], ['low', 'Data saver (360p)', 'Uses much less data']] as const)
            ).map(([key, name, hint]) => (
              <button key={key} type="button" role="menuitemradio" aria-checked={level === key} onClick={() => chooseQuality(key)} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-left ${level === key ? 'bg-pale' : 'hover:bg-pale'}`}>
                <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${level === key ? 'border-brand' : 'border-line-dark'}`}>{level === key && <span className="size-2.5 rounded-full bg-brand" />}</span>
                <span><span className="block text-base font-semibold">{name}</span><span className="block text-xs text-muted">{hint}</span></span>
              </button>
            ))}
          </div>
          </>
        )}
        {menu === 'chapters' && (
          <>
          <div aria-hidden="true" onClick={() => setMenu('')} className="menu-scrim fixed inset-0 z-30 bg-night/50 sm:hidden" />
          <div role="menu" data-video-menu aria-label="Video parts" className="scroll-mb-24 absolute top-full right-0 left-0 z-10 mt-2 flex max-h-[min(20rem,55dvh)] flex-col gap-1 overflow-y-auto rounded-2xl border-2 border-line-dark bg-card p-2 shadow-xl sm:left-auto sm:w-80 max-sm:sheet-phone max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:z-40 max-sm:mt-0 max-sm:max-h-[70dvh] max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:border-b-0 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {chapters.map((c) => (
              <button key={c.start} type="button" role="menuitem" onClick={() => { setMenu(''); jumpTo(c.start) }} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-pale">
                <span className="w-12 shrink-0 text-sm font-bold text-link tabular-nums">{clockOf(c.start)}</span>
                <span className="text-base font-semibold">{c.title}</span>
              </button>
            ))}
          </div>
          </>
        )}
      </div>
      <p role="status" className="-mt-4 min-h-5 text-sm text-muted">{note}</p>
      {saveProblem && <p role="alert" className="-mt-4 rounded-xl bg-danger-tint p-3 text-center text-sm font-semibold text-danger-text">{saveProblem}</p>}

      {hasQuiz && !unlocked && <p className="rounded-2xl bg-pale p-4 text-base text-muted">The quick check opens here when the video ends.</p>}

      {hasQuiz && passed && right >= need && checked && !calm && <Confetti key={misses} count={36} />}
      {hasQuiz && unlocked && (
        <section className="card flex flex-col gap-6" aria-label="Quick check">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-pale text-link"><SquareCheckBig size={22} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Quick check</p>
              <p className="text-sm text-muted">{questions.length} questions. Get {need} right to pass. Try again as often as you like.</p>
            </div>
          </div>
          {reviewing && (
            <div ref={banner} key={passed ? 'passed' : misses} role="status" className={`flex items-center gap-3 rounded-xl p-4 ${passed ? 'bg-sky text-accent-text' : `${checked ? 'shake ' : ''}bg-danger-tint text-danger-text`}`}>
              <Steppy mood={passed && right >= need ? 'celebrate' : 'encourage'} size={88} decorative />
              <div className="flex flex-col gap-1 text-base font-semibold">
                <span className="flex items-center gap-2">
                  {passed && <Padlock size={28} />}
                  <span>You got {right} of {total}. {passed && right < need ? 'You passed this quick check before, so it still counts.' : passed ? (lesson.project?.needed ? 'You passed! Now build your project. Send it to open the next lesson.' : 'You passed! The next lesson is open.') : `Not yet. You need ${need} right to pass. Read the answers, then have another go.`}</span>
                </span>
                {!passed && <span className="h2">So close! Have another go. You've got this.</span>}
              </div>
            </div>
          )}
          {questions.map((q, n) => (
            <fieldset key={q.id} className="flex flex-col gap-2.5">
              <legend className="mb-2.5 font-heading text-base leading-snug font-semibold"><span className="mr-2 text-link">{n + 1}.</span>{q.question}</legend>
              {q.options.map((option: string, i: number) => {
                const picked = reviewing ? q.chosen === i : answers[q.id] === i
                const base = 'flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-base'
                const style = !reviewing ? 'option' : i === q.correct_index ? `${base} border-brand bg-pale ${checked && picked ? 'bounce' : ''}` : picked ? `${base} border-danger-text bg-danger-tint ${checked ? 'shake' : ''}` : `${base} border-line bg-card opacity-70`
                return (
                  <label key={option} className={style}>
                    <input type="radio" name={`q${q.id}`} checked={picked} disabled={reviewing} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="radio" />
                    <span className="flex-1">
                      {option}
                      {reviewing && i === q.correct_index && <span className="flex items-center gap-1 text-sm font-semibold text-link"><Check size={16} aria-hidden="true" />Right answer</span>}
                      {reviewing && picked && i !== q.correct_index && <span className="flex items-center gap-1 text-sm font-semibold text-danger-text"><X size={16} aria-hidden="true" />Your answer</span>}
                    </span>
                  </label>
                )
              })}
              {reviewing && (
                <p className={`rounded-xl p-3 text-sm ${q.chosen === q.correct_index ? 'bg-pale' : 'bg-danger-tint'}`}>
                  <b>{q.chosen === q.correct_index ? 'Right! ' : `Not quite. The right answer is “${q.options[q.correct_index]}”. `}</b>{q.explanation}
                </p>
              )}
            </fieldset>
          ))}
          {!reviewing && (
            <div className="flex flex-col gap-2">
              <p className="small text-center text-muted" role="status">{Object.keys(answers).length} of {total} answered</p>
              <button type="button" disabled={Object.keys(answers).length < total || busy === 'checking' || Boolean(lesson.pending)} onClick={check} className="btn-main h-14 text-base">{busy === 'checking' ? 'Checking...' : 'Check my answers'}</button>
            </div>
          )}
          {reviewing && !passed && <button type="button" onClick={tryAgain} className="btn-main h-13">Try again</button>}
          {reviewing && passed && <button type="button" onClick={tryAgain} className="link self-start text-sm">Try the quick check again</button>}
        </section>
      )}

      {!hasQuiz && (
        <section className="card flex flex-col gap-3 lg:p-6">
          <p className="eyebrow">Finish this lesson</p>
          {lesson.done ? (
            <p className="flex items-center gap-2 font-semibold text-link"><Tick draw={justDoneId === lessonId} size={18} />{busy === 'saving' ? 'Saving...' : 'Lesson done. The next one is open.'}</p>
          ) : (
            <>
              <p className="text-base text-muted">{hasVideo ? 'Watch the video to the end, then mark this lesson as done.' : 'You can mark this lesson as done as soon as its video is ready.'}</p>
              <button type="button" disabled={!(hasVideo && (ended || lesson.test_mode)) || busy === 'saving' || Boolean(lesson.pending)} onClick={markDone} className="btn-main h-13">{busy === 'saving' ? 'Saving...' : 'Mark as done'}</button>
            </>
          )}
        </section>
      )}

      {unlocked && lesson.practice_task && (
        <section className="card flex flex-col gap-4" aria-label="Practice">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky text-accent-text"><ClipboardCheck size={22} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Practice</p>
              <p className="h3">Try it yourself</p>
            </div>
          </div>
          <PracticeText text={ownProject ? lesson.practice_task.replace(BUILD_SENTENCE, '').trim() : lesson.practice_task} saveKey={`practice-${lessonId}`} />
          {ownProject && <OwnVersion project={ownProject} open={lesson.done || lesson.test_mode || ownProject.sent} hasQuiz={hasQuiz} />}
        </section>
      )}
      {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
      <MentorLink lessonId={lessonId} className="border-t border-line pt-3" />
    </div>
  )
}

// The lesson page. The outline and the bars never leave the screen; only the lesson area changes when the address changes.
function LessonPage({ id }: { id: number }) {
  const navigate = useNavigate()
  // keepPrevious: while the next lesson loads, the current one stays on screen
  const { data, error, switching, reload } = useGet(`/api/chapters/${id}`, true)
  useTitle(data?.title ?? 'Lesson')
  const [sheet, setSheet] = useState(false)
  const [justDoneId, setJustDoneId] = useState<number | null>(null)
  const [freshId, setFreshId] = useState<number | null>(null)
  const [celebration, setCelebration] = useState<{ kind: 'module' | 'course'; module: string; thenCourse: boolean; level?: LevelUp } | null>(null)

  const online = useOnline()
  const outline: Row | undefined = data?.outline
  const ready = data !== null && data.id === id
  const nextId: number | null = ready ? data.next_id : null
  const previousId: number | null = ready ? data.previous_id : null
  // After a project lesson is passed, the main button starts the project (until it has been sent).
  // When the project does not hold the next lesson back (the capstone), "Continue" takes the place of "Previous".
  const lead: Row | null = ready && (data.done || data.test_mode) && data.project && !data.project.sent ? data.project : null
  const nextState = stateOf(outline, nextId)
  const previousState = stateOf(outline, previousId)

  // Once this lesson is on screen, get the next and the previous lesson's WORDS ready (never a locked one: the server would say no).
  // No video data is loaded early any more: a video only starts loading when the learner presses its thumbnail.
  useEffect(() => {
    if (previousId && previousState !== 'locked') prefetch(`/api/chapters/${previousId}`)
    if (nextId && nextState !== 'locked') prefetch(`/api/chapters/${nextId}`)
  }, [nextId, previousId, nextState, previousState])

  // While the outline sheet is open on a phone: Escape closes it and the page behind does not scroll
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [sheet])

  // A lesson was just finished: the tick draws, the next row unlocks (its padlock opens), and the learner is told in the memory of this visit
  function showTick(next: number | null) {
    sessionStorage.setItem('justDone', String(data?.id))
    setJustDoneId(data?.id ?? null)
    if (next) {
      setFreshId(next)
      window.setTimeout(() => setFreshId(null), 3000)
    }
  }

  // The server said no, so the tick goes away again
  function hideTick() {
    sessionStorage.removeItem('justDone')
    setJustDoneId(null)
    setFreshId(null)
  }

  // A finished module gets its badge first. If that was also the last module, the "top of the stairs" moment follows.
  function celebrate(result: Row) {
    if (result.module_done) {
      // Which step this module is, and the XP it earned (10 per lesson + 50 bonus). The statuses are the staircase after this module.
      const list: Row[] = outline?.modules ?? []
      const index = Math.max(list.findIndex((mod) => mod.title === result.module), 0)
      const level: LevelUp = {
        step: Math.min(index + 2, list.length), steps: list.length, from: index, track: data?.course ?? '',
        xp: (list[index]?.lessons.length ?? 0) * XP_PER_LESSON + XP_PER_MODULE,
        modules: list.map((_: Row, i: number) => ({ status: i <= index ? 'done' : i === index + 1 ? 'current' : 'locked' })),
      }
      window.setTimeout(() => setCelebration({ kind: 'module', module: result.module, thenCourse: result.course_done, level }), 1100)
    }
    else if (result.course_done) window.setTimeout(() => setCelebration({ kind: 'course', module: data?.course, thenCourse: false }), 1100)
  }

  // Closes the celebration, and shows the course moment next if the badge was the last one
  function closeCelebration() {
    setCelebration(celebration?.thenCourse ? { kind: 'course', module: data?.course, thenCourse: false } : null)
  }

  // Goes to the next lesson, or back to the path after the last one
  function goOn() {
    navigate(nextId ? `/lesson/${nextId}` : '/learn')
  }

  const hasQuiz = ready && data.questions.length > 0
  const blockedHint = hasQuiz
    ? `Pass the quick check (${data.quiz.need} of ${data.quiz.total} right) to continue.`
    : ready && data.video_url ? 'Watch the video, then tap Mark as done.' : 'You can finish this lesson as soon as its video is ready.'

  return (
    <div className="flex h-full bg-page print:block print:h-auto">
      <aside data-outline-scroll className="hidden overflow-y-auto overscroll-contain border-r border-line bg-card lg:block lg:w-80 lg:shrink-0" aria-label="Course outline">
        {outline ? <Outline outline={outline} course={data?.course} currentId={id} freshId={freshId} justDoneId={justDoneId} onPick={() => undefined} /> : <OutlineSkeleton />}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-1 border-b border-line bg-card px-2 py-1 lg:hidden">
          <Link to="/learn" aria-label="Back to the path" className="flex size-11 items-center justify-center"><ChevronLeft size={22} aria-hidden="true" /></Link>
          <span className="min-w-0 flex-1 truncate text-base font-semibold text-muted">{ready ? `Lesson ${data.position} of ${data.total}` : 'Lesson'}</span>
          {outline && (
            <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet} aria-label={`Course outline, ${outline.percent} percent done`} className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line-dark bg-card px-3.5 text-base font-bold text-link">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="1" y="12" width="5" height="7" rx="1.5" className="fill-link" /><rect x="7.5" y="7" width="5" height="12" rx="1.5" className="fill-link" /><rect x="14" y="1" width="5" height="18" rx="1.5" fill="#F97316" /></svg>
              {outline.percent}%
            </button>
          )}
        </div>

        <main data-scroll className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-24 lg:px-8 lg:pt-10">
          {error ? (
            <div className="flex flex-col gap-4">
              {/* the backend refuses a locked lesson with a message about the quick check: show it as a friendly "locked" page */}
              {error.includes('Send your project') ? (
                <div role="alert" className="card flex flex-col items-center gap-3 py-8 text-center">
                  <span className="flex size-16 items-center justify-center rounded-full bg-sky text-accent-text"><Lock size={28} aria-hidden="true" /></span>
                  <h1 className="font-heading text-title font-semibold">Send your project first</h1>
                  <p className="max-w-md text-base text-muted">{error}</p>
                </div>
              ) : error.includes('quick check') ? (
                <div role="alert" className="card flex flex-col items-center gap-3 py-8 text-center">
                  <span className="flex size-16 items-center justify-center rounded-full bg-sky text-accent-text"><Lock size={28} aria-hidden="true" /></span>
                  <h1 className="font-heading text-title font-semibold">Finish the lesson before this one first</h1>
                  <p className="max-w-md text-base text-muted">Lessons open one at a time. Pass the quick check on the lesson before this one (2 of 3 right), then this one opens.</p>
                </div>
              ) : (
                <LoadError text={error} retry={reload} />
              )}
              {!online && <Link to="/downloads" className="btn-outline w-auto self-start px-6">Open your downloads</Link>}
              <Link to="/learn" className="btn-main w-auto self-start px-6">{error.includes('quick check') ? 'Go to my next lesson' : 'Back to the path'}</Link>
            </div>
          ) : !data ? (
            <LessonSkeleton />
          ) : (
            // The current lesson stays here (a little dimmed) until the next one is ready, so the screen never goes blank
            <div aria-busy={switching} className={switching ? 'pointer-events-none opacity-60 transition-opacity duration-200' : ''}>
              <LessonBody key={data.id} lesson={data} justDoneId={justDoneId} onTick={showTick} onUntick={hideTick} onCelebrate={celebrate} />
            </div>
          )}
          </div>
        </main>

        <div className="shrink-0 border-t border-line bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-4xl lg:px-4">
            {ready && !data.done && !data.test_mode && <p className="land-hide mb-2 text-center text-sm text-muted">{blockedHint}</p>}
            <div className="flex gap-3">
              {lead && !lead.needed && nextId ? (
                <button type="button" onClick={goOn} className="btn-outline h-13 w-2/5 sm:w-48">Continue</button>
              ) : previousId ? (
                <Link to={`/lesson/${previousId}`} {...hot(`/lesson/${previousId}`)} className="btn-outline h-13 w-2/5 sm:w-48">Previous</Link>
              ) : (
                <button type="button" disabled className="btn-outline h-13 w-2/5 opacity-50 sm:w-48">Previous</button>
              )}
              {lead ? (
                <Link to={`/project/${lead.id}`} {...hot(`/project/${lead.id}`)} className="btn-main h-13 flex-1">Start your project</Link>
              ) : (
                <button type="button" disabled={!ready || !(data.done || data.test_mode)} onClick={goOn} className="btn-main h-13 flex-1">{ready && !nextId ? 'Finish course' : 'Continue'}</button>
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {sheet && outline && (
          <div key="sheet" className="fixed inset-0 z-40 lg:hidden">
            <m.div className="absolute inset-0 bg-night/50" onClick={() => setSheet(false)} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
            <m.div role="dialog" aria-modal="true" aria-label="Course outline" className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-3xl bg-card shadow-xl" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.3, ease: 'easeOut' }}>
              <div className="relative flex items-center justify-center border-b border-line px-4 py-3">
                <span className="h-1 w-10 rounded-full bg-line-dark" aria-hidden="true" />
                <button type="button" onClick={() => setSheet(false)} aria-label="Close the outline" autoFocus className="absolute right-2 flex size-11 items-center justify-center rounded-full hover:bg-pale"><X size={22} aria-hidden="true" /></button>
              </div>
              <div data-outline-scroll className="overflow-y-auto">
                <Outline outline={outline} course={data?.course} currentId={id} freshId={freshId} justDoneId={justDoneId} onPick={() => setSheet(false)} />
              </div>
            </m.div>
          </div>
        )}
        {celebration && <Celebration key={celebration.kind} kind={celebration.kind} module={celebration.module} level={celebration.level} onClose={closeCelebration} onPath={() => navigate('/learn')} />}
      </AnimatePresence>
    </div>
  )
}
