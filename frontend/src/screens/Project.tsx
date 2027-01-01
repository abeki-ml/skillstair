import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Check, ChevronLeft } from 'lucide-react'
import { askCoach, hot, send, useGet, useTitle, type Row } from '../api'
import { Steppy } from '../components/Steppy'
import { LoadError } from './Welcome'

// Which coach messages to show. The server's list and our own copy of it are never added together, so nothing shows twice.
function chatToShow(saved: Row[], answered: Row[], pending: { before: Row[]; question: string; reply: string } | null): Row[] {
  if (pending) return [...pending.before, { role: 'user', content: pending.question }, ...(pending.reply ? [{ role: 'assistant', content: pending.reply }] : [])]
  return saved.length >= answered.length ? saved : answered
}

// Project: brief, milestones (with your work) and the AI Project Coach
export default function Project() {
  const { id } = useParams()
  const { data: project, error, reload } = useGet(`/api/projects/${id}`)
  useTitle(project?.title ?? 'Project')
  const [chat, setChat] = useState<Row[]>([]) // the whole chat as it was after the last answer
  const [text, setText] = useState('')
  const [work, setWork] = useState('')
  const [problem, setProblem] = useState('')
  const [pending, setPending] = useState<{ before: Row[]; question: string; reply: string } | null>(null) // the message being answered now
  const busy = pending !== null
  const [saving, setSaving] = useState(false)
  // The coach's chat box scrolls to the newest message (only the box moves, not the page)
  const box = useRef<HTMLDivElement>(null)
  const messages = chatToShow(project?.messages ?? [], chat, pending)
  const count = messages.length
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [count, pending])

  if (error) return <div className="page-narrow"><LoadError text={error} retry={reload} /><Link to="/build" className="link">Back to Build</Link></div>
  if (!project) return <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>
  const approved = project.status === 'reviewed'
  const rejected = project.status === 'rejected'
  const sent = approved || rejected || project.status === 'submitted'
  const lessonsTo = project.next_lesson_id ? `/lesson/${project.next_lesson_id}` : '/learn'

  // Saves the work for the current milestone
  async function saveWork(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setProblem('')
    setSaving(true)
    try {
      await send('PUT', `/api/projects/${id}/milestones/${project?.current}`, { submission: work })
      setWork('')
      await reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
    setSaving(false)
  }

  // Sends a message to the coach and shows its answer
  async function ask(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() || busy) return
    const question = text
    setProblem('')
    const before = messages
    setPending({ before, question, reply: '' })
    setText('')
    try {
      const reply = await askCoach(id!, question, (piece) => setPending((p) => (p ? { ...p, reply: p.reply + piece } : p)))
      setChat([...before, { role: 'user', content: question }, { role: 'assistant', content: reply }])
    } catch (err) {
      setProblem((err as Error).message)
      setText(question)
    }
    setPending(null)
  }

  return (
    <div className="page">
      <div className="flex items-center gap-1">
        <Link to="/build" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft size={22} aria-hidden="true" />
        </Link>
        <span className="text-base font-semibold text-muted">Project {project.position}{project.marking && ' · Capstone'}</span>
      </div>

      <div className="max-w-3xl">
        <h1 className="h1">{project.title}</h1>
        <p className="mt-2 text-base leading-normal text-muted">{project.brief}</p>
        {project.suggested_data && <p className="mt-3 rounded-xl bg-pale p-3 text-sm text-muted"><b className="text-ink">Suggested data:</b> {project.suggested_data}</p>}
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_1fr] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <section className="card">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="h3">Milestones</h2>
              <span className="text-base text-muted">{project.steps_done} of {project.steps_total}</span>
            </div>
            <ol className="flex flex-col gap-3.5">
              {project.milestones.map((m: Row, i: number) => (
                <li key={m.title} className="flex items-start gap-3 text-base">
                  <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-white ${m.status !== 'todo' ? 'border-brand bg-brand' : i === project.current ? 'border-brand bg-pale' : 'border-line-dark'}`} aria-hidden="true">
                    {m.status !== 'todo' && <Check size={16} aria-hidden="true" />}
                  </span>
                  <span>
                    <span className={i === project.current && !approved ? 'font-semibold' : 'text-muted'}>{m.title}</span>
                    {m.submission && <span className="mt-0.5 block text-sm break-words text-muted">Your work: {m.submission}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {project.status === 'submitted' && <p role="status" className="mt-4 rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">Pending. We're reviewing your project. You can carry on with your lessons.</p>}
            {approved && <p role="status" className="mt-4 rounded-xl bg-sky p-3 text-sm font-semibold text-accent-text">Completed{project.score !== null ? `. Score: ${project.score}%` : ''}. It's on your CV and portfolio now.</p>}
            {rejected && (
              <div role="status" className="mt-4 rounded-xl bg-danger-tint p-3 text-sm text-danger-text">
                <p className="font-semibold">Changes needed{project.score !== null ? `. Score: ${project.score}%` : ''}</p>
                <p className="mt-1 break-words whitespace-pre-wrap">{project.reason || `You need ${project.pass_percent}% to pass. Improve your work and send it again.`}</p>
                {project.tries_left === 0 && <p className="mt-1 font-semibold">You've used all 3 tries for the capstone.</p>}
              </div>
            )}
            {project.capstone && project.can_submit && <p className="mt-4 text-sm text-muted">You can send the capstone 3 times. Tries left: {project.tries_left}.</p>}
            {project.can_submit && (
              <form onSubmit={saveWork} className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
                <label htmlFor="work" className="text-sm font-semibold">Your work for: {project.milestones[project.current].title}</label>
                <textarea id="work" rows={3} value={work} onChange={(e) => setWork(e.target.value)} placeholder="Write a short note or paste a link" required className="input h-auto py-3" />
                <button type="submit" disabled={saving} className="btn-main">{saving ? 'Saving...' : rejected ? 'Send again' : project.current === project.steps_total - 1 ? 'Submit for review' : 'Save milestone'}</button>
              </form>
            )}
            {(sent || (project.capstone && project.unlocked)) && <Link to={lessonsTo} {...hot(lessonsTo)} className={`mt-3 ${project.can_submit ? 'btn-outline' : 'btn-main'}`}>Continue lessons</Link>}
          </section>

          {project.marking && (
            <section className="card">
              <h2 className="h3">How the capstone is marked</h2>
              <p className="text-sm text-muted">You need {project.pass_percent}% to pass.</p>
              <ul className="mt-2 flex flex-col gap-1 text-base">
                {Object.entries(project.marking).map(([part, points]) => <li key={part} className="flex justify-between gap-3"><span>{part}</span><span className="text-muted">{String(points)} points</span></li>)}
              </ul>
            </section>
          )}
        </div>

        <section className="card flex flex-col gap-3 lg:sticky lg:top-10">
          <div>
            <h2 className="h3">Project Coach</h2>
            <p className="text-sm text-muted">Hints and questions, never the full answer</p>
          </div>
          {messages.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <Steppy mood="think" size={104} />
              <p className="text-base text-muted">Nothing to review yet. Ask the coach for a hint, or paste your work and we'll look at it together.</p>
              <button type="button" onClick={() => { setText('Can I have a hint for my current milestone?'); document.getElementById('coach')?.focus() }} className="btn-outline mt-2 w-auto px-6">Ask for a hint</button>
            </div>
          )}
          <div ref={box} className="flex max-h-96 flex-col gap-3 overflow-y-auto" aria-live="polite" aria-busy={busy}>
            {messages.map((m: Row, i: number) => (
              <p key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 text-base leading-snug whitespace-pre-wrap [overflow-wrap:anywhere] ${m.role === 'user' ? 'self-end bg-brand text-white' : 'bg-pale'}`}>{m.content}</p>
            ))}
            {pending && !pending.reply && <p className="text-sm text-muted">The coach is thinking...</p>}
          </div>
          {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
          <form onSubmit={ask} className="flex gap-3">
            <label htmlFor="coach" className="sr-only">Message the Project Coach</label>
            <input id="coach" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask or paste your work" className="input flex-1 rounded-2xl" />
            <button type="submit" disabled={busy} aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-brand text-white hover:bg-brand-dark disabled:opacity-50">
              <ArrowRight size={22} aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
