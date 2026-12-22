import { useState } from 'react'
import { Link } from 'react-router-dom'
import { project } from '../sampleData'

// Project: milestones and the AI Project Coach chat
export default function Project() {
  const [chat, setChat] = useState(project.chat)
  const [text, setText] = useState('')

  // Add the learner's message (the real coach replies in Stage 5)
  function send(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setChat([...chat, { from: 'me', text }, { from: 'coach', text: 'This is a demo. Create an account to chat with the real Project Coach.' }])
    setText('')
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-24">
      <div className="flex items-center gap-1">
        <Link to="/build" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <span className="text-[15px] font-semibold text-muted">Project 2 of 3</span>
      </div>

      <div>
        <h1 className="heading">{project.title}</h1>
        <p className="mt-1 text-base text-muted">{project.brief}</p>
      </div>

      <section className="card p-4.5">
        <div className="mb-3 flex justify-between">
          <h2 className="text-lg font-semibold">Milestones</h2>
          <span className="text-[15px] text-muted">{project.current + 1} of {project.milestones.length}</span>
        </div>
        <ol className="flex flex-col gap-3.5">
          {project.milestones.map((m, i) => (
            <li key={m} className="flex items-center gap-3 text-base">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-white ${i < project.current ? 'border-brand bg-brand' : i === project.current ? 'border-accent bg-accent-tint' : 'border-line-dark'}`} aria-hidden="true">
                {i < project.current && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>}
              </span>
              <span className={i === project.current ? 'font-semibold' : 'text-muted'}>{m}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex items-center gap-2.5">
        <span className="flex size-10 items-center justify-center rounded-full bg-sky text-brand" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12z" /></svg>
        </span>
        <h2 className="text-lg font-semibold">Project Coach</h2>
      </div>

      <div className="flex flex-col gap-3" aria-live="polite">
        {chat.map((m, i) => (
          <p key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 text-base leading-snug ${m.from === 'me' ? 'self-end bg-brand text-white' : 'border border-line bg-white'}`}>{m.text}</p>
        ))}
      </div>

      <form onSubmit={send} className="fixed inset-x-0 bottom-0 border-t border-line bg-white px-4 pt-3 pb-5 lg:left-65">
        <div className="mx-auto flex max-w-2xl gap-3">
          <label htmlFor="coach" className="sr-only">Message the Project Coach</label>
          <input id="coach" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the coach or paste your work" className="input flex-1 rounded-2xl" />
          <button type="submit" aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-ink hover:brightness-95">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </button>
        </div>
      </form>
    </div>
  )
}
