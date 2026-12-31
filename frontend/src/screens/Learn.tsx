import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { Award, Check, ChevronLeft, ClipboardCheck, Download, Layers, Lock, Play, type LucideIcon } from 'lucide-react'
import { glue, hot, send, useDownloads, useGet, type Row } from '../api'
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

// The staircase: one step for each module. Finished steps are orange, the current step glows, the next ones are grey.
// Steppy stands on the current step. If "from" is a lower step, he starts there and hops up to the current one.
export function ModuleStairs({ modules, height = 120, from, remember }: { modules: Row[]; height?: number; from?: number; remember?: string }) {
  const count = modules.length
  const head = 62 // room above the top step for Steppy
  const current = Math.max(modules.findIndex((mod) => mod.status !== 'done'), 0)
  const standing = modules.every((mod) => mod.status === 'done') ? count - 1 : current
  // Where the block was when the learner last looked at this staircase (a finished module makes it hop from there)
  const [start] = useState(() => from ?? (remember ? Number(localStorage.getItem(`stairs:${remember}`) ?? standing) : standing))
  const [at, setAt] = useState(Math.min(start, count - 1))
  const calm = useReducedMotion()
  useEffect(() => {
    const frame = requestAnimationFrame(() => setAt(standing))
    if (remember) localStorage.setItem(`stairs:${remember}`, String(standing))
    return () => cancelAnimationFrame(frame)
  }, [standing, remember])
  if (count === 0) return null
  const stepHeight = (i: number) => Math.round((height - head) * (0.35 + (0.65 * i) / Math.max(count - 1, 1)))
  const move = calm ? 'none' : 'transform 0.55s cubic-bezier(0.3, 1.4, 0.5, 1)'
  const done = modules.filter((mod) => mod.status === 'done').length
  // Only as tall as it needs to be: the top step, or Steppy's head when he stands high
  const tall = Math.max(stepHeight(count - 1) + 4, stepHeight(Math.max(standing, Math.min(start, count - 1))) + head)
  return (
    <div className="relative" style={{ height: tall }} role="img" aria-label={`${done} of ${count} steps climbed`}>
      <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: height - head + 4 }}>
        {modules.map((mod, i) => (
          <div key={i} className={`relative flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-semibold ${mod.status === 'done' ? 'bg-brand text-white' : mod.status === 'current' || i === standing ? 'bg-pale text-link ring-2 ring-brand' : 'bg-soft text-muted'}`} style={{ height: stepHeight(i) }}>
            {i + 1}
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 flex justify-center" style={{ width: `${100 / count}%`, transform: `translateX(${at * 100}%)`, transition: move }}>
        <div style={{ transform: `translateY(${-stepHeight(at) + 2}px)`, transition: move }}>
          <div key={at} className={at !== start && !calm ? 'hop' : ''}><StairMascot /></div>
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
      {why && <p role="status" className="mb-2 rounded-xl bg-sky p-3 text-sm text-accent-text">{chapter.project_first ? <>Send your project <strong>{chapter.project_first}</strong> first, then this one opens.</> : <>Finish <strong>{previousTitle}</strong> first: pass its quick check (2 of 3 right), then this one opens.</>}</p>}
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
  if (!data) return <div className="grid gap-6 lg:grid-cols-[320px_1fr]" role="status" aria-label="Getting things ready..."><div className="h-96 rounded-3xl skeleton" /><div className="flex flex-col gap-4"><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /></div></div>
  if (!data.track) return <Navigate to="/track" replace />

  const rowClass = 'flex items-start gap-4 p-4 lg:p-5'
  return (
    <div className="page lg:grid lg:grid-cols-[320px_1fr] lg:items-start">
      <section className="card flex flex-col gap-4 lg:sticky lg:top-0">
        <div>
          <p className="eyebrow">Your track</p>
          <h1 className="h1">{data.track.title}</h1>
        </div>
        <ModuleStairs modules={data.steps.filter((step: Row) => step.kind === 'module')} height={170} remember={data.track.id} />
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Lessons finished">
            <div className="fill h-full rounded-full bg-accent" style={{ width: `${data.percent}%` }} />
          </div>
          <p className="mt-2 font-semibold">{glue(`${data.done} of ${data.total} lessons`)}</p>
          <p className="text-sm text-muted">{data.needed} lessons needed for your certificate</p>
        </div>
        {data.next && !data.next.project && <Link to={`/lesson/${data.next.id}`} {...hot(`/lesson/${data.next.id}`)} className="btn-main">Continue with Lesson {data.next.position}</Link>}
        {data.next?.project && <Link to={`/project/${data.next.project.id}`} {...hot(`/project/${data.next.project.id}`)} className="btn-main">Start your project</Link>}
        <Link to="/track" {...hot('/track')} className="link justify-center text-sm">Change track</Link>
      </section>

      <ol className="card divide-y divide-line overflow-hidden p-0!">
        {data.steps.map((step: Row) => step.kind === 'project' ? (
          <li key={`project-${step.id}`} className={rowClass}>
            <Dot icon={look.project.icon} circle={look.project.circle} />
            <div>
              <p className="eyebrow">Project {step.position}</p>
              <h2 className="h3">{step.title}</h2>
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
              <details open={step.chapters.some((c: Row) => String(c.id) === justDone)}>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-link hover:text-link-dark">See lessons</summary>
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
            <Link to="/learn/quiz" className="link text-sm">Take the final quiz</Link>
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
  )
}

// The final quiz: answer every question, see your score and the right answers, retake any time
function FinalQuiz() {
  const { data: quiz, error, reload } = useGet('/api/final-quiz')
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<Row | null>(null)
  const [problem, setProblem] = useState('')
  // The score stands at the top: bring it into view when it arrives (the button that was pressed is at the bottom)
  const banner = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result) banner.current?.scrollIntoView({ block: 'center' })
  }, [result])

  if (error) return <LoadError text={error} retry={reload} />
  if (!quiz) return <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>

  // Sends the answers to be marked
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setProblem('')
    try {
      setResult(await send('POST', '/api/final-quiz', { answers }))
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Clears the answers for another try
  function retake() {
    setResult(null)
    setAnswers({})
  }

  return (
    <div className="page-narrow pb-8">
      <Link to="/learn" className="link self-start"><ChevronLeft size={18} aria-hidden="true" />Back to the path</Link>
      <div>
        <p className="eyebrow">Learn</p>
        <h1 className="h1">Final quiz</h1>
      </div>
      {quiz.lessons_left > 0 ? (
        <p className="card text-muted">Finish {quiz.lessons_left} more {quiz.lessons_left === 1 ? 'lesson' : 'lessons'} and the final quiz opens.</p>
      ) : quiz.questions.length === 0 ? (
        <p className="card text-muted">The final quiz is coming soon.</p>
      ) : (
        <>
          <p className="text-base text-muted">{quiz.questions.length} questions. You need {quiz.pass_percent}% to pass. You can try again, and your best score counts.{quiz.best !== null && ` Best score so far: ${quiz.best}%.`}</p>
          {/* Steppy thinks while you answer, then celebrates a pass or cheers you on (one Steppy, so he hops when his mood changes) */}
          <div ref={banner} role="status" className={`flex items-center gap-3 rounded-xl p-4 text-base font-semibold ${!result ? 'bg-pale text-ink' : result.score >= quiz.pass_percent ? 'bg-sky text-accent-text' : 'bg-danger-tint text-danger-text'}`}>
            <Steppy mood={!result ? 'think' : result.score >= quiz.pass_percent ? 'celebrate' : 'encourage'} size={88} decorative />
            <p>
              {!result && 'Take your time and think about each answer. You can try again, so no stress.'}
              {result && `You scored ${result.score}%. ${result.score >= quiz.pass_percent ? 'You passed!' : `You need ${quiz.pass_percent}% to pass. Go back over your lessons, then have another go. You've got this.`}`}
            </p>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4">
            {quiz.questions.map((q: Row, n: number) => {
              const review = result?.review.find((r: Row) => r.id === q.id)
              return (
                <fieldset key={q.id} className="card flex flex-col gap-2.5 p-5">
                  <legend className="float-left text-base leading-snug font-semibold">{n + 1}. {q.question}</legend>
                  {q.options.map((option: string, i: number) => (
                    <label key={option} className={`option ${review && i === review.correct_index ? 'border-brand bg-pale' : ''}`}>
                      <input type="radio" name={`q${q.id}`} checked={answers[q.id] === i} disabled={Boolean(result)} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="radio" />
                      {option}
                    </label>
                  ))}
                  {review && <p className="text-sm text-muted">{review.correct ? 'Right. ' : 'Not quite. '}{review.explanation}</p>}
                </fieldset>
              )
            })}
            {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
            {result ? (
              <button type="button" onClick={retake} className="btn-main h-13">Try again</button>
            ) : (
              <button type="submit" disabled={Object.keys(answers).length < quiz.questions.length} className="btn-main h-13">See my score</button>
            )}
          </form>
        </>
      )}
    </div>
  )
}
