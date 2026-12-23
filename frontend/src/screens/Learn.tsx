import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { hot, send, useGet, type Row } from '../api'
import { StairBlock } from './Welcome'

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
// The orange block stands on the current step. If "from" is a lower step, the block starts there and hops up to the current one.
export function ModuleStairs({ modules, height = 120, from, remember }: { modules: Row[]; height?: number; from?: number; remember?: string }) {
  const count = modules.length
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
  const stepHeight = (i: number) => Math.round((height - 28) * (0.35 + (0.65 * i) / Math.max(count - 1, 1)))
  const move = calm ? 'none' : 'transform 0.55s cubic-bezier(0.3, 1.4, 0.5, 1)'
  const done = modules.filter((mod) => mod.status === 'done').length
  return (
    <div className="relative" style={{ height }} role="img" aria-label={`${done} of ${count} steps climbed`}>
      <div className="absolute inset-x-0 bottom-0 flex items-end gap-1" style={{ height: height - 28 + 4 }}>
        {modules.map((mod, i) => (
          <div key={i} className={`relative flex flex-1 items-start justify-center rounded-t-lg pt-1.5 font-heading text-sm font-bold ${mod.status === 'done' ? 'bg-accent text-accent-ink' : mod.status === 'current' || i === standing ? 'step-glow bg-accent-tint text-accent-text ring-2 ring-accent' : 'bg-soft text-muted'}`} style={{ height: stepHeight(i) }}>
            {i + 1}
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 flex justify-center" style={{ width: `${100 / count}%`, transform: `translateX(${at * 100}%)`, transition: move }}>
        <div style={{ transform: `translateY(${-stepHeight(at) - 3}px)`, transition: move }}>
          <div key={at} className={at !== start && !calm ? 'hop' : ''}><StairBlock /></div>
        </div>
      </div>
    </div>
  )
}

// How each step looks: icon and circle colours
const look: Record<string, { icon: string; circle: string }> = {
  project: { icon: 'm12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5', circle: 'bg-accent-tint text-accent-text' },
  done: { icon: 'M20 6 9 17l-5-5', circle: 'bg-brand text-white' },
  locked: { icon: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z', circle: 'bg-soft text-muted' },
  quiz: { icon: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11', circle: 'bg-soft text-muted' },
  certificate: { icon: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 14 7 22l5-3 5 3-1.2-8', circle: 'bg-soft text-muted' },
}

// Learn: the learning path, or the final quiz (at /learn/quiz)
export default function Learn() {
  return useLocation().pathname === '/learn/quiz' ? <FinalQuiz /> : <Path />
}

// One round icon for a step of the path
function Dot({ d, circle }: { d: string; circle: string }) {
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${circle}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
    </span>
  )
}

// A round progress ring that fills smoothly (it draws the circle line from 0 to the percent)
function Ring({ percent }: { percent: number }) {
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 100 100" className="size-24 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="#E1E6F0" strokeWidth="10" />
        <m.circle cx="50" cy="50" r="42" fill="none" stroke="#F97316" strokeWidth="10" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: percent / 100 }} transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-heading text-xl font-extrabold">{percent}%</span>
    </div>
  )
}

// The learning path: a summary on the left (laptop) and the steps on the right
function Path() {
  const { data, error } = useGet('/api/learn')
  // The chapter the learner has just finished (saved by the lesson page); its tick pops in and its module opens
  const [justDone] = useState(() => sessionStorage.getItem('justDone'))
  useEffect(() => {
    sessionStorage.removeItem('justDone')
  }, [])

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!data) return <div className="flex animate-pulse flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /></div>
  if (!data.track) return <Navigate to="/track" replace />

  return (
    <div className="page lg:grid lg:grid-cols-[320px_1fr] lg:items-start">
      <section className="card flex flex-col gap-4 lg:sticky lg:top-10">
        <div>
          <p className="eyebrow">Your track</p>
          <h1 className="heading">{data.track.title}</h1>
        </div>
        <div className="flex items-center gap-4">
          <Ring percent={data.percent} />
          <div>
            <p className="text-[15px] font-semibold">{data.done} of {data.total} chapters</p>
            <p className="mt-1 text-sm text-muted">{data.needed} chapters needed for the certificate</p>
          </div>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Chapters finished">
          <div className="fill h-full rounded-full bg-brand" style={{ width: `${data.percent}%` }} />
        </div>
        <ModuleStairs modules={data.steps.filter((step: Row) => step.kind === 'module')} height={130} remember={data.track.id} />
        {data.next && <Link to={`/lesson/${data.next.id}`} {...hot(`/lesson/${data.next.id}`)} className="btn-orange">Continue chapter {data.next.position}</Link>}
        <Link to="/track" {...hot('/track')} className="link text-sm">Change track</Link>
      </section>

      <ol className="flex flex-col gap-3">
        {data.steps.map((step: Row, n: number) => step.kind === 'project' ? (
          <li key={`project-${step.id}`} className="card rise flex items-start gap-4" style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }}>
            <Dot d={look.project.icon} circle={look.project.circle} />
            <div>
              <p className="eyebrow">Project {step.position}</p>
              <h2 className="font-heading text-lg font-bold">{step.title}</h2>
              <p className="text-[15px] text-muted">{step.unlocked ? (step.status === 'reviewed' ? 'Done' : 'Ready to build') : step.unlock_text}</p>
              {step.unlocked && <Link to={`/project/${step.id}`} {...hot(`/project/${step.id}`)} className="link text-sm">Open project</Link>}
            </div>
          </li>
        ) : (
          <li key={step.title} className={`card rise flex items-start gap-4 ${step.status === 'current' ? 'border-2 border-brand' : ''}`} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }}>
            {step.status === 'current' ? <Dot d="M7 4v16l13-8z" circle="bg-accent text-accent-ink" /> : <Dot d={look[step.status].icon} circle={look[step.status].circle} />}
            <div className="min-w-0 flex-1">
              {step.status === 'current' && <p className="eyebrow text-link">In progress</p>}
              <h2 className="font-heading text-lg font-bold">{step.title}</h2>
              <p className="text-[15px] text-muted">
                {step.status === 'current' && data.next ? `Chapter ${data.next.position} · ${data.next.title}` : `${step.done} of ${step.total} chapters${step.status === 'done' ? ' · Completed' : ''}`}
              </p>
              <details open={step.chapters.some((c: Row) => String(c.id) === justDone)}>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-link">See chapters</summary>
                <ul className="flex flex-col">
                  {step.chapters.map((c: Row) => (
                    <li key={c.id}>
                      {c.open ? (
                        <Link to={`/lesson/${c.id}`} {...hot(`/lesson/${c.id}`)} className="flex min-h-11 items-center gap-2 text-[15px] hover:text-link">
                          <span className={`w-5 text-link ${String(c.id) === justDone ? 'pop' : ''}`}>{c.done ? '✓' : ''}</span>{c.position}. {c.title}
                        </Link>
                      ) : (
                        <span className="flex min-h-11 items-center gap-2 text-[15px] text-muted"><span className="w-5">🔒</span>{c.position}. {c.title}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </li>
        ))}
        <li className="card flex items-start gap-4">
          <Dot d={look.quiz.icon} circle={look.quiz.circle} />
          <div>
            <h2 className="font-heading text-lg font-bold">Final quiz</h2>
            <Link to="/learn/quiz" className="link text-sm">Take the final quiz</Link>
          </div>
        </li>
        <li className="card flex items-start gap-4">
          <Dot d={look.certificate.icon} circle={look.certificate.circle} />
          <div>
            <h2 className="font-heading text-lg font-bold">Certificate</h2>
            <p className="text-[15px] text-muted">Your chapters, final quiz and capstone</p>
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

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!quiz) return <div className="flex animate-pulse flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /></div>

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
      <Link to="/learn" className="link self-start">← Back to the path</Link>
      <div>
        <p className="eyebrow">Learn</p>
        <h1 className="heading">Final quiz</h1>
      </div>
      {quiz.questions.length === 0 ? (
        <p className="card text-muted">The final quiz is coming soon.</p>
      ) : (
        <>
          <p className="text-base text-muted">{quiz.questions.length} questions. You need {quiz.pass_percent}% to pass. You can try again, and your best score counts.{quiz.best !== null && ` Best score so far: ${quiz.best}%.`}</p>
          {result && (
            <p role="status" className={`rounded-xl p-4 text-lg font-semibold ${result.score >= quiz.pass_percent ? 'bg-sky text-link' : 'bg-accent-tint text-accent-text'}`}>
              You scored {result.score}%. {result.score >= quiz.pass_percent ? 'You passed!' : `You need ${quiz.pass_percent}% to pass. Try again.`}
            </p>
          )}
          <form onSubmit={submit} className="flex flex-col gap-4">
            {quiz.questions.map((q: Row, n: number) => {
              const review = result?.review.find((r: Row) => r.id === q.id)
              return (
                <fieldset key={q.id} className="card flex flex-col gap-2.5 p-5">
                  <legend className="text-lg leading-snug font-semibold">{n + 1}. {q.question}</legend>
                  {q.options.map((option: string, i: number) => (
                    <label key={option} className={`option ${review && i === review.correct_index ? 'border-brand bg-pale' : ''}`}>
                      <input type="radio" name={`q${q.id}`} checked={answers[q.id] === i} disabled={Boolean(result)} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="size-5 accent-brand" />
                      {option}
                    </label>
                  ))}
                  {review && <p className="text-sm text-muted">{review.correct ? 'Right. ' : 'Not quite. '}{review.explanation}</p>}
                </fieldset>
              )
            })}
            {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}
            {result ? (
              <button type="button" onClick={retake} className="btn-blue h-13">Try again</button>
            ) : (
              <button type="submit" disabled={Object.keys(answers).length < quiz.questions.length} className="btn-blue h-13">See my score</button>
            )}
          </form>
        </>
      )}
    </div>
  )
}
