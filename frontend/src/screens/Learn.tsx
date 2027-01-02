import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { Award, Check, ChevronDown, ChevronLeft, ClipboardCheck, Download, Layers, Lock, Play, X, type LucideIcon } from 'lucide-react'
import { answersTo, glue, hot, newSeed, send, shuffleQuiz, stairsOf, useDownloads, useGet, type Row, type Stair } from '../api'
import { LoadError, StairMascot } from './Welcome'
import { Steppy } from '../components/Steppy'

// ---------- Shared "climb" pieces (the Home page and the level-up screen use them too) ----------

// A number that counts up (or down) smoothly to its new value. With "reduce motion" it just shows the number.
export function CountUp({ value, start }: { value: number; start?: number }) {
  const calm = useReducedMotion()
  const [shown, setShown] = useState(start ?? value)
  const from = useRef(start ?? value)
  useEffect(() => {
    const start = from.current
    if (calm || start === value) {
      from.current = value
      setShown(value)
      return
    }
    const began = performance.now()
    let frame = 0
    // Moves the number a little each frame, slowing down at the end (about 0.8 seconds in all)
    function tick(now: number) {
      const t = Math.min((now - began) / 800, 1)
      const next = Math.round(start + (value - start) * (1 - (1 - t) * (1 - t)))
      from.current = next
      setShown(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, calm])
  return <span>{shown}</span>
}

// A number that counts up from the last value this device saw (kept on the device) to the real one
export function Tally({ value, name }: { value: number; name: string }) {
  const [from] = useState(() => Number(localStorage.getItem(`seen:${name}`) ?? value))
  useEffect(() => {
    localStorage.setItem(`seen:${name}`, String(value))
  }, [value, name])
  return <CountUp value={value} start={from} />
}

// Colours of the confetti: Skillstair orange, white and peach (they show on the navy level-up screen and on the dark cover)
const confettiColours = ['#F97316', '#FFFFFF', '#FFEDD5', '#FDBA74', '#F97316']

// A short confetti burst from the middle of the screen: for a finished module and for the certificate. It cannot be clicked, screen readers skip it,
// and with "reduce motion" there is none.
export function Confetti() {
  const calm = useReducedMotion()
  if (calm) return null
  const count = 44
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.2
    const distance = 120 + (i % 5) * 42
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance - 60, spin: (i % 2 ? 1 : -1) * (180 + i * 20), colour: confettiColours[i % confettiColours.length], wide: i % 2 === 0 }
  })
  return (
    <div aria-hidden="true" className="pointer-events-none fixed overflow-hidden print:hidden inset-0 z-[60] flex items-center justify-center">
      {pieces.map((p, i) => (
        <m.span key={i} className={`absolute rounded-sm ${p.wide ? 'h-2 w-3.5' : 'size-2.5'}`} style={{ backgroundColor: p.colour }}
          initial={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }} animate={{ opacity: 0, x: p.x, y: p.y + 130, rotate: p.spin, scale: 0.6 }} transition={{ duration: 0.95, ease: 'easeOut' }} />
      ))}
    </div>
  )
}

// The staircase: one stair (a "step") for each module of the track, however many there are. Each lesson fills its stair a bit more: 1 / (lessons in the module).
// Steppy stands on the current stair. When it is full he hops to the next one; when every stair is full he stays on the top one and celebrates.
// "from" = where to start the movement, in stairs (2.75 = on the third stair, which is three quarters full).
// "remember" = a name: the movement starts from what the learner last saw under that name on this device.
export function ModuleStairs({ stairs, height = 120, from, remember }: { stairs: Stair[]; height?: number; from?: number; remember?: string }) {
  const count = stairs.length
  const head = 62 // room above the top step for Steppy
  const current = stairs.findIndex((stair) => stair.status === 'current')
  const allDone = current === -1
  const standing = allDone ? count - 1 : current
  const climbed = allDone ? count : standing + stairs[standing].done / stairs[standing].total
  const [start] = useState(() => from ?? (remember ? Number(localStorage.getItem(`stairs:${remember}`) ?? climbed) : climbed))
  const startStair = Math.min(Math.floor(start), count - 1)
  const [moved, setMoved] = useState(false) // false = still drawn as it was last time; true = as it is now (the browser animates the change)
  const at = moved ? standing : startStair
  const calm = useReducedMotion()
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMoved(true))
    if (remember) localStorage.setItem(`stairs:${remember}`, String(climbed))
    return () => cancelAnimationFrame(frame)
  }, [climbed, remember])
  if (count === 0) return null
  const stepHeight = (i: number) => Math.round((height - head) * (0.35 + (0.65 * i) / Math.max(count - 1, 1)))
  // How full a stair is, from 0 to 1
  const full = (i: number) => (!moved && i === startStair && start < count ? Math.min(start - i, stairs[i].done / stairs[i].total) : stairs[i].done / stairs[i].total)
  // The stair fills first (0.35 seconds), then Steppy hops (0.55 seconds)
  const move = calm ? 'none' : 'transform 0.55s cubic-bezier(0.3, 1.4, 0.5, 1) 0.35s'
  const done = stairs.filter((stair) => stair.status === 'done').length
  // Only as tall as it needs to be: the top step, or Steppy's head when he stands high
  const tall = Math.max(stepHeight(count - 1) + 4, stepHeight(Math.max(standing, startStair)) + head)
  return (
    <div className="relative" style={{ height: tall }} role="img" aria-label={`${done} of ${count} steps climbed${allDone ? '' : `. ${stairs[standing].done} of ${stairs[standing].total} lessons done on this step`}`}>
      <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: height - head + 4 }}>
        {stairs.map((stair, i) => (
          <div key={i} className={`relative flex min-w-0 flex-1 items-start justify-center overflow-hidden rounded-t-lg pt-1.5 font-heading text-sm font-semibold ${stair.status === 'done' ? 'bg-pale text-white' : i === standing ? 'bg-pale text-link ring-2 ring-brand' : 'bg-soft text-muted'}`} style={{ height: stepHeight(i) }}>
            <div className="absolute inset-0 origin-bottom bg-brand" style={{ transform: `scaleY(${full(i)})`, transition: calm ? 'none' : 'transform 0.35s ease-out' }} />
            {/* On a part-filled stair the number has its own light background, so it stays readable */}
            <span className={`relative ${stair.done > 0 && stair.status !== 'done' ? 'min-w-5 rounded-md bg-card text-center text-link' : ''}`}>{i + 1}</span>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute bottom-0 left-0 flex justify-center" style={{ width: `${100 / count}%`, transform: `translateX(${at * 100}%)`, transition: move }}>
        <div style={{ transform: `translateY(${-stepHeight(at) + 2}px)`, transition: move }}>
          <div key={at} className={at !== startStair && !calm ? 'hop' : ''}><StairMascot mood={allDone ? 'celebrate' : 'wave'} className={count > 7 ? 'h-10' : undefined} /></div>
        </div>
      </div>
    </div>
  )
}

// How each step looks: icon and circle colours
const look: Record<string, { icon: LucideIcon; circle: string }> = {
  project: { icon: Layers, circle: 'bg-sky text-accent-text' },
  done: { icon: Check, circle: 'bg-brand text-white' },
  locked: { icon: Lock, circle: 'bg-soft text-muted' },
  quiz: { icon: ClipboardCheck, circle: 'bg-soft text-muted' },
  certificate: { icon: Award, circle: 'bg-soft text-muted' },
}

// Learn: the learning path, or the final quiz (at /learn/quiz)
export default function Learn() {
  return useLocation().pathname === '/learn/quiz' ? <FinalQuiz /> : <Path />
}

// One round icon for a step of the path
function Dot({ icon: Glyph, circle }: { icon: LucideIcon; circle: string }) {
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${circle}`}>
      <Glyph size={20} aria-hidden="true" {...(Glyph === Play ? { fill: 'currentColor', strokeWidth: 0 } : {})} />
    </span>
  )
}

// A locked lesson in the list: a padlock and the way to open it. Pressing it explains why (it never opens).
function LockedChapter({ chapter, previousTitle }: { chapter: Row; previousTitle: string }) {
  const [why, setWhy] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setWhy(!why)} aria-expanded={why} className="flex min-h-11 w-full items-center gap-2 text-left text-base text-muted hover:text-ink">
        <span className="w-5"><Lock size={16} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">{chapter.position}. {chapter.title}<span className="block text-xs">{chapter.project_first ? 'Send your project first' : 'Finish the lesson above first'}</span></span>
      </button>
      {why && <p role="status" className="mb-2 notice">{chapter.project_first ? <>Send your project <strong>{chapter.project_first}</strong> first, then this one opens.</> : <>Finish <strong>{previousTitle}</strong> first: pass its quick check (2 of 3 right), then this one opens.</>}</p>}
    </>
  )
}

// The learning path: a summary on the left (laptop) and the steps on the right
function Path() {
  const { data, error, reload } = useGet('/api/learn')
  const { items: savedLessons } = useDownloads()
  const savedIds = new Set(savedLessons.map((d) => d.lessonId)) // lessons downloaded on this device get a small icon
  // The chapter the learner has just finished (saved by the lesson page); its tick pops in and its module opens
  const [justDone] = useState(() => sessionStorage.getItem('justDone'))
  useEffect(() => {
    sessionStorage.removeItem('justDone')
  }, [])

  // every chapter in order (to name the lesson before a locked one)
  const order: Row[] = (data?.steps ?? []).filter((st: Row) => st.kind === 'module').flatMap((st: Row) => st.chapters)

  if (error) return <LoadError text={error} retry={reload} />
  if (!data) return <div className="grid gap-4 lg:grid-cols-[320px_1fr] lg:gap-6" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton lg:col-span-2" /><div className="h-96 rounded-3xl skeleton" /><div className="flex flex-col gap-4"><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /></div></div>
  if (!data.track) return <Navigate to="/track" replace />

  const rowClass = 'flex items-start gap-4 p-4 lg:p-5'
  return (
    <div className="page">
      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <div>
          <h1 className="h1">{data.track.title}</h1>
          <p className="mt-1 text-muted">Lessons open one at a time. Projects open along the way.</p>
        </div>
        <Link to="/track" {...hot('/track')} className="link text-sm">All tracks</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <section className="card flex flex-col gap-4 lg:sticky lg:top-0" aria-label="Your progress">
        <ModuleStairs stairs={stairsOf(data.steps.filter((step: Row) => step.kind === 'module'))} height={170} remember={data.track.id} />
        <div>
          <div className="meter" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Lessons finished">
            <div className="fill" style={{ width: `${data.percent}%` }} />
          </div>
          <p className="mt-2 font-semibold">{glue(`${data.done} of ${data.total} lessons`)}</p>
          <p className="text-sm text-muted">{data.needed} lessons needed for your certificate</p>
        </div>
        {data.next && !data.next.project && <Link to={`/lesson/${data.next.id}`} {...hot(`/lesson/${data.next.id}`)} className="btn-main">Continue with Lesson {data.next.position}</Link>}
        {data.next?.project && <Link to={`/project/${data.next.project.id}`} {...hot(`/project/${data.next.project.id}`)} className="btn-main">Start your project</Link>}
      </section>

      <ol className="card divide-y divide-line overflow-hidden p-0!">
        {data.steps.map((step: Row) => step.kind === 'project' ? (
          <li key={`project-${step.id}`} className={rowClass}>
            <Dot icon={look.project.icon} circle={look.project.circle} />
            <div>
              <h2 className="h3">Project {step.position}: {step.title}</h2>
              <p className="text-base text-muted">{step.unlocked ? (step.status === 'reviewed' ? 'Completed' : step.status === 'submitted' ? 'Pending' : step.status === 'rejected' ? 'Changes needed' : 'Ready to build') : step.unlock_text}</p>
              {step.unlocked && <Link to={`/project/${step.id}`} {...hot(`/project/${step.id}`)} className="link text-sm">Open project</Link>}
            </div>
          </li>
        ) : (
          <li key={step.title} className={`${rowClass} ${step.status === 'current' ? 'bg-pale' : ''}`}>
            {step.status === 'current' ? <Dot icon={Play} circle="bg-brand text-white" /> : <Dot icon={look[step.status].icon} circle={look[step.status].circle} />}
            <div className="min-w-0 flex-1">
              <h2 className="h3">{step.title}</h2>
              <p className="text-base text-muted">
                {step.status === 'current' && data.next ? `Next: Lesson ${data.next.position} · ${data.next.title}` : `${step.done} of ${step.total} lessons${step.status === 'done' ? ' · Completed' : ''}`}
              </p>
              <details className="group" open={step.chapters.some((c: Row) => String(c.id) === justDone)}>
                <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-sm font-semibold text-link hover:text-link-dark [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Show lessons</span><span className="hidden group-open:inline">Hide lessons</span><ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" /></summary>
                <ul className="flex flex-col">
                  {step.chapters.map((c: Row) => (
                    <li key={c.id}>
                      {c.open ? (
                        <Link to={`/lesson/${c.id}`} {...hot(`/lesson/${c.id}`)} className="flex min-h-11 items-center gap-2 text-base hover:text-link">
                          <span className={`w-5 text-link ${String(c.id) === justDone ? 'pop' : ''}`}>{c.done ? <Check size={16} aria-label="Done" /> : null}</span>{c.position}. {c.title}
                          {savedIds.has(c.id) && <span className="ml-1 flex items-center text-link" title="Downloaded for offline"><span className="sr-only">Downloaded for offline</span><Download size={14} aria-hidden="true" /></span>}
                        </Link>
                      ) : (
                        <LockedChapter chapter={c} previousTitle={order[order.findIndex((o: Row) => o.id === c.id) - 1]?.title ?? 'the lesson before it'} />
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </li>
        ))}
        <li className={rowClass}>
          <Dot icon={look.quiz.icon} circle={look.quiz.circle} />
          <div>
            <h2 className="h3">Final quiz</h2>
            <p className="text-base text-muted">{data.done < data.total ? 'Opens near the end of the track' : 'You can try it as often as you like'}</p>
            <Link to="/learn/quiz" className="link text-sm">{data.done < data.total ? 'About the final quiz' : 'Take the final quiz'}</Link>
          </div>
        </li>
        <li className={rowClass}>
          <Dot icon={look.certificate.icon} circle={look.certificate.circle} />
          <div>
            <h2 className="h3">Certificate</h2>
            <p className="text-base text-muted">Your lessons, the final quiz and all 3 projects</p>
            <Link to="/certificate" className="link text-sm">See your progress</Link>
          </div>
        </li>
      </ol>
      </div>
    </div>
  )
}

// The final quiz: answer every question, see your score and the right answers, retake any time
function FinalQuiz() {
  const { data: quiz, error, reload } = useGet('/api/final-quiz')
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [seed, setSeed] = useState(newSeed) // decides which questions are shown, and the order of them and their options
  const [result, setResult] = useState<Row | null>(null)
  const [problem, setProblem] = useState('')
  // The score stands at the top: bring it into view when it arrives (the button that was pressed is at the bottom)
  const banner = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result) banner.current?.scrollIntoView({ block: 'center' })
  }, [result])

  if (error) return <LoadError text={error} retry={reload} />
  if (!quiz) return <div className="page-narrow" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>

  // This try's questions: the whole list is mixed and the first ones are taken, so every try and every device gets its own choice
  const questions = shuffleQuiz(quiz.questions, seed).slice(0, quiz.size)
  const picked = answersTo(questions, answers)

  // Sends the answers to be marked
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setProblem('')
    try {
      setResult(await send('POST', '/api/final-quiz', { answers: picked }))
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Clears the answers for another try, with newly chosen questions in a new order
  function retake() {
    setResult(null)
    setAnswers({})
    setSeed(newSeed())
  }

  return (
    <div className="page-narrow pb-8">
      <div>
        <Link to="/learn" className="back"><ChevronLeft size={18} aria-hidden="true" />Back to the path</Link>
        <h1 className="h1">Final quiz</h1>
      </div>
      {quiz.lessons_left > 0 ? (
        <p className="card text-muted">Finish {quiz.lessons_left} more {quiz.lessons_left === 1 ? 'lesson' : 'lessons'} and the final quiz opens.</p>
      ) : quiz.questions.length === 0 ? (
        <p className="card text-muted">This track has no final quiz to take right now.</p>
      ) : (
        <>
          <p className="text-base text-muted">{questions.length} questions. You need {quiz.pass_percent}% to pass. You can try again, and your best score counts.{quiz.best !== null && ` Best score so far: ${quiz.best}%.`}</p>
          {/* Steppy thinks while you answer, then celebrates a pass or cheers you on (one Steppy, so he hops when his mood changes) */}
          <div ref={banner} role="status" className={`flex items-center gap-4 rounded-xl p-4 text-base font-medium ${!result ? 'bg-pale text-ink' : result.score >= quiz.pass_percent ? 'bg-sky text-accent-text' : 'bg-danger-tint text-danger-text'}`}>
            <Steppy mood={!result ? 'think' : result.score >= quiz.pass_percent ? 'celebrate' : 'encourage'} size={72} decorative />
            <p>
              {!result && 'Take your time and think about each answer. You can try again, so no stress.'}
              {result && `You scored ${result.score}%. ${result.score >= quiz.pass_percent ? 'You passed!' : `You need ${quiz.pass_percent}% to pass. Go back over your lessons, then have another go. You've got this.`}`}
            </p>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4">
            {questions.map((q, n) => {
              const review = result?.review.find((r: Row) => r.id === q.id)
              return (
                <fieldset key={q.id} className="card flex flex-col gap-2.5">
                  <legend className="float-left text-base leading-snug font-semibold">{n + 1}. {q.question}</legend>
                  {/* i = the option's original number, the one the backend marks */}
                  {q.order.map((i: number) => (
                    <label key={i} className={!review ? 'option' : i === review.correct_index ? 'option-right' : answers[q.id] === i ? 'option-wrong' : 'option-off'}>
                      <input type="radio" name={`q${q.id}`} checked={answers[q.id] === i} disabled={Boolean(result)} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="radio" />
                      <span className="flex-1">
                        {q.options[i]}
                        {review && i === review.correct_index && <span className="flex items-center gap-1 text-sm font-semibold text-link"><Check size={16} aria-hidden="true" />Right answer</span>}
                        {review && answers[q.id] === i && i !== review.correct_index && <span className="flex items-center gap-1 text-sm font-semibold text-danger-text"><X size={16} aria-hidden="true" />Your answer</span>}
                      </span>
                    </label>
                  ))}
                  {review && <p className="text-sm text-muted">{review.correct ? 'Right. ' : 'Not quite. '}{review.explanation}</p>}
                </fieldset>
              )
            })}
            {problem && <p role="alert" className="alert">{problem}</p>}
            {result ? (
              <button type="button" onClick={retake} className="btn-main h-13 sm:w-auto sm:self-start sm:px-10">Try again</button>
            ) : (
              <div className="flex flex-col gap-2">
                <p role="status" className="small text-muted">{Object.keys(picked).length} of {questions.length} answered</p>
                <button type="submit" disabled={Object.keys(picked).length < questions.length} className="btn-main h-13 sm:w-auto sm:self-start sm:px-10">See my score</button>
              </div>
            )}
          </form>
        </>
      )}
    </div>
  )
}
