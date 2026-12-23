import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// Project: brief, milestones (with your work) and the AI Project Coach
export default function Project() {
  const { id } = useParams()
  const { data: project, error, reload } = useGet(`/api/projects/${id}`)
  const [chat, setChat] = useState<Row[]>([])
  const [text, setText] = useState('')
  const [work, setWork] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  if (error) return <div className="page-narrow"><p role="alert" className="card text-accent-text">{error}</p><Link to="/build" className="link">Back to Build</Link></div>
  if (!project) return <div className="flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>
  const messages = [...project.messages, ...chat]
  const reviewed = project.status === 'reviewed'

  // Saves the work for the current milestone
  async function saveWork(e: React.FormEvent) {
    e.preventDefault()
    setProblem('')
    try {
      await send('PUT', `/api/projects/${id}/milestones/${project?.current}`, { submission: work })
      setWork('')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Sends a message to the coach and shows its answer
  async function ask(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() || busy) return
    const question = text
    setProblem('')
    setBusy(true)
    setText('')
    try {
      const result = await send('POST', `/api/projects/${id}/coach`, { message: question })
      setChat([...chat, { role: 'user', content: question }, { role: 'assistant', content: result.reply }])
    } catch (err) {
      setProblem((err as Error).message)
      setText(question)
    }
    setBusy(false)
  }

  return (
    <div className="page">
      <div className="flex items-center gap-1">
        <Link to="/build" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <span className="text-[15px] font-semibold text-muted">Project {project.position} of 3{project.marking && ' · Capstone'}</span>
      </div>

      <div className="max-w-3xl">
        <h1 className="heading">{project.title}</h1>
        <p className="mt-2 text-base leading-normal text-muted">{project.brief}</p>
        {project.suggested_data && <p className="mt-3 rounded-xl bg-pale p-3 text-sm text-muted"><b className="text-ink">Suggested data:</b> {project.suggested_data}</p>}
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_1fr] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <section className="card">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-heading text-lg font-bold">Milestones</h2>
              <span className="text-[15px] text-muted">{project.steps_done} of {project.steps_total}</span>
            </div>
            <ol className="flex flex-col gap-3.5">
              {project.milestones.map((m: Row, i: number) => (
                <li key={m.title} className="flex items-start gap-3 text-base">
                  <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-white ${m.status !== 'todo' ? 'border-brand bg-brand' : i === project.current ? 'border-accent bg-accent-tint' : 'border-line-dark'}`} aria-hidden="true">
                    {m.status !== 'todo' && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>}
                  </span>
                  <span>
                    <span className={i === project.current && !reviewed ? 'font-semibold' : 'text-muted'}>{m.title}</span>
                    {m.submission && <span className="mt-0.5 block text-sm break-words text-muted">Your work: {m.submission}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {!reviewed && project.status !== 'submitted' && (
              <form onSubmit={saveWork} className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
                <label htmlFor="work" className="text-sm font-semibold">Your work for: {project.milestones[project.current].title}</label>
                <textarea id="work" rows={3} value={work} onChange={(e) => setWork(e.target.value)} placeholder="Write a short note or paste a link" required className="input h-auto py-3" />
                <button type="submit" className="btn-blue">{project.current === project.steps_total - 1 ? 'Submit for review' : 'Save milestone'}</button>
              </form>
            )}
            {project.status === 'submitted' && <p role="status" className="mt-4 rounded-xl bg-sky p-3 text-sm font-semibold text-link">Sent for review. We will mark it soon.</p>}
            {reviewed && <p role="status" className="mt-4 rounded-xl bg-sky p-3 text-sm font-semibold text-link">Reviewed{project.score !== null ? `: ${project.score}%` : ''}.</p>}
          </section>

          {project.marking && (
            <section className="card">
              <h2 className="font-heading text-lg font-bold">How the capstone is marked</h2>
              <p className="text-sm text-muted">You need {project.pass_percent}% to pass.</p>
              <ul className="mt-2 flex flex-col gap-1 text-[15px]">
                {Object.entries(project.marking).map(([part, points]) => <li key={part} className="flex justify-between gap-3"><span>{part}</span><span className="text-muted">{String(points)} points</span></li>)}
              </ul>
            </section>
          )}
        </div>

        <section className="card flex flex-col gap-3 lg:sticky lg:top-10">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-sky text-link" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" /></svg>
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold">Project Coach</h2>
              <p className="text-sm text-muted">Hints and questions, never the full answer</p>
            </div>
          </div>
          {messages.length === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-pale p-4 text-center">
              <img src="/illustrations/empty-feedback.svg" alt="" width="240" height="160" loading="lazy" className="h-28 w-auto" />
              <p className="text-[15px] text-muted">No feedback yet. Ask the coach for a hint, or paste your work to get it checked.</p>
              <button type="button" onClick={() => { setText('Can I have a hint for my current milestone?'); document.getElementById('coach')?.focus() }} className="btn-orange w-auto px-6">Ask for a hint</button>
            </div>
          )}
          <div className="flex max-h-96 flex-col gap-3 overflow-y-auto" aria-live="polite">
            {messages.map((m: Row, i: number) => (
              <p key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 text-base leading-snug whitespace-pre-wrap ${m.role === 'user' ? 'self-end bg-brand text-white' : 'bg-pale'}`}>{m.content}</p>
            ))}
            {busy && <p className="text-sm text-muted">The coach is thinking...</p>}
          </div>
          {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}
          <form onSubmit={ask} className="flex gap-3">
            <label htmlFor="coach" className="sr-only">Message the Project Coach</label>
            <input id="coach" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the coach or paste your work" className="input flex-1 rounded-2xl" />
            <button type="submit" disabled={busy} aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl border-b-4 border-black/25 bg-brand text-white hover:bg-brand-dark disabled:opacity-50">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
