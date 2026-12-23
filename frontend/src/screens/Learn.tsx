import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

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

// The learning path: a summary on the left (laptop) and the steps on the right
function Path() {
  const { data, error } = useGet('/api/learn')

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!data) return <p className="text-muted">Loading...</p>
  if (!data.track) return <Navigate to="/track" replace />

  return (
    <div className="page lg:grid lg:grid-cols-[320px_1fr] lg:items-start">
      <section className="card flex flex-col gap-4 lg:sticky lg:top-10">
        <div>
          <p className="eyebrow">Your track</p>
          <h1 className="heading">{data.track.title}</h1>
        </div>
        <div>
          <div className="mb-2 flex justify-between text-[15px]">
            <span className="font-semibold">{data.done} of {data.total} chapters</span>
            <span className="text-muted">{data.percent}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Chapters finished">
            <div className="h-full rounded-full bg-brand" style={{ width: `${data.percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">{data.needed} chapters needed for the certificate</p>
        </div>
        {data.next && <Link to={`/lesson/${data.next.id}`} className="btn-orange">Continue chapter {data.next.position}</Link>}
        <Link to="/track" className="link text-sm">Change track</Link>
      </section>

      <ol className="flex flex-col gap-3">
        {data.steps.map((step: Row) => step.kind === 'project' ? (
          <li key={`project-${step.id}`} className="card flex items-start gap-4">
            <Dot d={look.project.icon} circle={look.project.circle} />
            <div>
              <p className="eyebrow">Project {step.position}</p>
              <h2 className="font-heading text-lg font-bold">{step.title}</h2>
              <p className="text-[15px] text-muted">{step.unlocked ? (step.status === 'reviewed' ? 'Done' : 'Ready to build') : step.unlock_text}</p>
              {step.unlocked && <Link to={`/project/${step.id}`} className="link text-sm">Open project</Link>}
            </div>
          </li>
        ) : (
          <li key={step.title} className={`card flex items-start gap-4 ${step.status === 'current' ? 'border-2 border-brand' : ''}`}>
            {step.status === 'current' ? <Dot d="M7 4v16l13-8z" circle="bg-accent text-accent-ink" /> : <Dot d={look[step.status].icon} circle={look[step.status].circle} />}
            <div className="min-w-0 flex-1">
              {step.status === 'current' && <p className="eyebrow text-brand">In progress</p>}
              <h2 className="font-heading text-lg font-bold">{step.title}</h2>
              <p className="text-[15px] text-muted">
                {step.status === 'current' && data.next ? `Chapter ${data.next.position} · ${data.next.title}` : `${step.done} of ${step.total} chapters${step.status === 'done' ? ' · Completed' : ''}`}
              </p>
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand">See chapters</summary>
                <ul className="flex flex-col">
                  {step.chapters.map((c: Row) => (
                    <li key={c.id}>
                      {c.open ? (
                        <Link to={`/lesson/${c.id}`} className="flex min-h-11 items-center gap-2 text-[15px] hover:text-brand">
                          <span className="w-5 text-brand">{c.done ? '✓' : ''}</span>{c.position}. {c.title}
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
  if (!quiz) return <p className="text-muted">Loading...</p>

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
            <p role="status" className={`rounded-xl p-4 text-lg font-semibold ${result.score >= quiz.pass_percent ? 'bg-sky text-brand' : 'bg-accent-tint text-accent-text'}`}>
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
