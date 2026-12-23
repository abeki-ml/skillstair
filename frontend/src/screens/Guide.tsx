import { useState } from 'react'
import { Link } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

const chips = ['Which internships fit me?', 'How do I apply?', 'What should I learn next?']

// Guide: chat with the AI career guide (it answers only from our database)
export default function Guide() {
  const { data: history, error } = useGet('/api/guide')
  const { data: me } = useGet('/api/me')
  const [chat, setChat] = useState<Row[]>([])
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!history || !me) return <div className="flex animate-pulse flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /><div className="h-28 rounded-2xl bg-soft" /></div>
  const firstName = me.full_name.split(' ')[0] || 'there'
  const messages = [{ role: 'assistant', content: `Hi ${firstName}. Ask me about your track, your projects or opportunities.` }, ...(history as Row[]), ...chat]

  // Sends a question to the Guide and shows its answer
  async function ask(question: string) {
    if (!question.trim() || busy) return
    setProblem('')
    setBusy(true)
    setText('')
    try {
      const result = await send('POST', '/api/guide', { message: question })
      setChat([...chat, { role: 'user', content: question }, { role: 'assistant', content: result.reply, cards: result.cards }])
    } catch (err) {
      setProblem((err as Error).message)
      setText(question)
    }
    setBusy(false)
  }

  return (
    <div className="page-narrow pb-32">
      <div>
        <p className="eyebrow">Your AI career guide</p>
        <h1 className="heading">Guide</h1>
      </div>

      <div className="flex flex-col gap-3.5" aria-live="polite">
        {messages.map((m: Row, i: number) => (
          <div key={i} className={`max-w-[88%] rounded-3xl px-4 py-3.5 text-base leading-snug ${m.role === 'user' ? 'self-end bg-brand text-white' : 'border border-line bg-white shadow-sm shadow-ink/5'}`}>
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.cards?.map((o: Row) => (
              <div key={o.id} className="mt-3 rounded-2xl border border-line bg-page p-3.5">
                <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">{o.type}{o.location && ` · ${o.location}`}</p>
                <p className="mt-1 text-lg font-semibold">{o.title}</p>
                <div className="flex gap-4">
                  <Link to={`/opportunities/${o.id}`} className="link">See details</Link>
                  <a href={o.official_link} target="_blank" rel="noopener noreferrer" className="link">Official page ↗</a>
                </div>
              </div>
            ))}
            {m.cards?.length > 0 && <p className="mt-3 text-sm text-muted">I only recommend listings from our database, so I never make up jobs, deadlines or links.</p>}
          </div>
        ))}
        {busy && <p className="text-sm text-muted">The Guide is thinking...</p>}
      </div>
      {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}

      <div className="flex flex-wrap gap-2.5">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => ask(c)} disabled={busy} className="min-h-11 rounded-full border-2 border-line-dark bg-white px-4 text-[15px] font-semibold hover:bg-pale disabled:opacity-50">{c}</button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="fixed inset-x-0 bottom-19 border-t border-line bg-white px-4 py-3 lg:bottom-0 lg:left-65">
        <div className="mx-auto flex max-w-2xl gap-3">
          <label htmlFor="ask" className="sr-only">Ask the Guide</label>
          <input id="ask" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the Guide..." className="input flex-1 rounded-2xl" />
          <button type="submit" disabled={busy} aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl border-b-4 border-black/25 bg-brand text-white hover:bg-brand-dark disabled:opacity-50">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
          </button>
        </div>
      </form>
    </div>
  )
}
