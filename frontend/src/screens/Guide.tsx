import { useState } from 'react'
import { Link } from 'react-router-dom'
import { guideChat, guideChips, opportunities } from '../sampleData'

// Guide: chat with the AI career guide
export default function Guide() {
  const [chat, setChat] = useState<{ from: string; text: string; opportunityId?: number }[]>(guideChat)
  const [text, setText] = useState('')

  // Add a question (the real Guide answers in Stage 7)
  function ask(question: string) {
    if (!question.trim()) return
    setChat([...chat, { from: 'me', text: question }, { from: 'bot', text: 'This is a demo. Create an account to chat with the real Guide.' }])
    setText('')
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-32">
      <div>
        <p className="text-[15px] text-muted">Your AI career guide</p>
        <h1 className="heading">Guide</h1>
      </div>

      <div className="flex flex-col gap-3.5" aria-live="polite">
        {chat.map((m, i) => {
          const o = opportunities.find((x) => x.id === m.opportunityId)
          return (
            <div key={i} className={`max-w-[88%] rounded-3xl px-4 py-3.5 text-base leading-snug ${m.from === 'me' ? 'self-end bg-brand text-white' : 'border border-line bg-white'}`}>
              <p>{m.text}</p>
              {o && (
                <>
                  <Link to={`/opportunities/${o.id}`} className="mt-3 block rounded-2xl border border-line bg-page p-3.5">
                    <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">{o.type} · {o.place}</p>
                    <p className="mt-1 text-lg font-semibold">{o.title}</p>
                    <p className="mt-1 font-semibold text-brand">See details</p>
                  </Link>
                  <p className="mt-3 text-sm text-muted">I only recommend listings from our database, so I never make up jobs, deadlines or links.</p>
                </>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {guideChips.map((c) => (
          <button key={c} type="button" onClick={() => ask(c)} className="min-h-11 rounded-full border border-line-dark bg-white px-3.5 text-[15px]">{c}</button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="fixed inset-x-0 bottom-19 border-t border-line bg-page px-4 py-3 lg:bottom-0 lg:left-65">
        <div className="mx-auto flex max-w-2xl gap-3">
          <label htmlFor="ask" className="sr-only">Ask the Guide</label>
          <input id="ask" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the Guide..." className="input flex-1 rounded-2xl" />
          <button type="submit" aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-brand text-white hover:bg-brand-dark">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
          </button>
        </div>
      </form>
    </div>
  )
}
