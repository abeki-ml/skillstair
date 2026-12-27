import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { Play, Send, X } from 'lucide-react'
import { askGuide, changeAll, clockOf, hot, jumpVideoTo, momentOf, useGet, useOnline, type Row } from '../api'
import { Steppy } from '../components/Steppy'
import { Avatar } from './Welcome'

// The four starter questions. "code" opens the box with a template, because the Guide needs the code to help.
const chips = [
  { text: 'Which track should I start?', code: false },
  { text: 'Explain this lesson simply', code: false },
  { text: "What's wrong with my code?", code: true },
  { text: 'Any grants or tech events now?', code: false },
]
const codeTemplate = "What's wrong with my code?\n\n```\nPaste your code and the error message here\n```"

// A code block with a Copy button
function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  // The first line may name the language (```python); it becomes the label
  const first = code.split('\n')[0]
  const named = /^[a-zA-Z0-9+#.-]{1,20}$/.test(first.trim()) && code.includes('\n')
  const body = (named ? code.slice(code.indexOf('\n') + 1) : code).replace(/\n$/, '')

  // Copies the code to the clipboard and says so for a moment
  async function copy() {
    await navigator.clipboard?.writeText(body).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="my-2 overflow-hidden rounded-2xl bg-night text-white">
      <div className="flex items-center justify-between gap-2 border-b border-white/15 pl-4">
        <span className="text-xs font-semibold tracking-widest uppercase">{named ? first.trim() : 'Code'}</span>
        <button type="button" onClick={copy} className="min-h-11 px-4 text-sm font-semibold hover:bg-white/10">
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed"><code>{body}</code></pre>
    </div>
  )
}

// Plain text with `inline code`, **bold** and [jump 3:20] (which becomes a "Jump to 3:20" button when the video is on screen)
function Inline({ text, onJump }: { text: string; onJump?: (seconds: number) => void }) {
  return (
    <>
      {text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\[jump \d{1,3}:\d{2}\])/).map((part, i) => {
        const jump = /^\[jump (\d{1,3}):(\d{2})\]$/.exec(part)
        if (jump) {
          const seconds = Number(jump[1]) * 60 + Number(jump[2])
          return onJump
            ? <button key={i} type="button" onClick={() => onJump(seconds)} className="mx-1 my-1 inline-flex min-h-11 items-center gap-1.5 rounded-full border-b-4 border-black/25 bg-accent px-4 text-[15px] font-bold text-accent-ink hover:brightness-95"><Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />Jump to {clockOf(seconds)}</button>
            : <b key={i}>{clockOf(seconds)}</b>
        }
        return part.startsWith('`') && part.endsWith('`') && part.length > 2 ? <code key={i} className="rounded bg-soft px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>
          : part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <b key={i}>{part.slice(2, -2)}</b> : part
      })}
    </>
  )
}

// The text of one message: paragraphs, and code blocks (the parts between ``` marks)
function MessageText({ text, onJump }: { text: string; onJump?: (seconds: number) => void }) {
  return (
    <>
      {text.split('```').map((part, i) => (i % 2 === 1 ? <CodeBlock key={i} code={part} /> : part.trim() ? <p key={i} className="whitespace-pre-wrap"><Inline text={part.trim()} onJump={onJump} /></p> : null))}
    </>
  )
}

// A card for one opportunity the Guide named: it links to our own details page
function OpportunityCard({ o }: { o: Row }) {
  return (
    <div className="mt-3 rounded-2xl border border-line bg-page p-3.5">
      <p className="text-xs font-semibold tracking-widest text-accent-text uppercase">{o.type}{o.location && ` · ${o.location}`}</p>
      <p className="mt-1 text-lg leading-snug font-semibold">{o.title}</p>
      <p className="text-sm text-muted">{o.organisation}{o.event_text ? ` · ${o.event_text}` : o.deadline_text ? ` · Closes ${o.deadline_text}` : ''}</p>
      <Link to={`/opportunities/${o.id}`} {...hot(`/opportunities/${o.id}`)} className="link mt-1 inline-flex">See details</Link>
    </div>
  )
}

// Three dots that bounce while Steppy is getting ready to answer
function Typing() {
  return (
    <div role="status" aria-label="Steppy is typing" className="flex w-fit items-center gap-1.5 rounded-3xl border border-line bg-card px-4 py-4 shadow-sm shadow-night/5">
      {[0, 1, 2].map((i) => <span key={i} className="size-2.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />)}
    </div>
  )
}

// The chat itself (used on the Guide screen and in the "Ask Steppy" panel).
// lessonId = the lesson that is open on screen (the Guide then knows what the learner is looking at).
// prefill = text to put in the box ("About 3:20: ", from the button next to the video). onJump = what "Jump to 3:20" does (only when a lesson video is open).
function GuideChat({ variant, lessonId, prefill, onJump }: { variant: 'page' | 'panel'; lessonId: number | null; prefill?: { text: string; n: number }; onJump?: (seconds: number) => void }) {
  const { data: history, error } = useGet('/api/guide')
  const { data: me } = useGet('/api/me')
  const online = useOnline()
  const [pending, setPending] = useState<{ id: number; question: string; text: string } | null>(null)
  const [text, setText] = useState(prefill?.text ?? '')
  // A new prefill (the button next to the video pressed again) replaces what is in the box. State is set while rendering, the allowed way to follow a prop.
  const [seenPrefill, setSeenPrefill] = useState(prefill)
  if (prefill !== seenPrefill) {
    setSeenPrefill(prefill)
    if (prefill) setText(prefill.text)
  }
  const [problem, setProblem] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()
  const busy = pending !== null

  // A question started from the video ("About 3:20: ") goes in the box and the cursor waits at its end, ready for the learner to type
  const focusedFor = useRef(0)
  const ready = Boolean(history && me)
  useEffect(() => {
    const box_ = box.current
    if (!prefill || !ready || !box_ || focusedFor.current === prefill.n) return
    focusedFor.current = prefill.n
    box_.focus()
    box_.setSelectionRange(prefill.text.length, prefill.text.length)
  }, [prefill, ready, text])

  // Keep the newest message in view
  const count = (history?.length ?? 0) + (pending ? 2 : 0)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: calm || variant === 'panel' ? 'auto' : 'smooth' })
  }, [count, pending?.text.length, calm, variant])

  // No internet and nothing remembered yet: say so plainly (with answers already remembered, the chat opens and sending says it)
  if ((!history || !me) && !online) return <p role="alert" className="card m-4 text-accent-text">You're offline. Connect to ask Steppy.</p>
  if (error) return <p role="alert" className="card text-accent-text">{error}</p>
  if (!history || !me) return <div className="flex flex-col gap-3 p-1" role="status" aria-label="Loading"><div className="h-16 w-3/4 rounded-3xl skeleton" /><div className="h-24 rounded-3xl skeleton" /></div>
  const firstName = (me.full_name ?? '').split(' ')[0] || 'there'
  const greeting = `Hi ${firstName}! I'm Steppy. I can explain lessons, help with your code, suggest where to start, and find grants, internships and tech events from our own list. What do you need?`
  const shown = new Set((history as Row[]).map((h) => h.mine))
  const messages: Row[] = [{ role: 'assistant', content: greeting }, ...(history as Row[])]

  // Sends a question: the answer appears word by word
  async function ask(question: string) {
    const clean = question.trim()
    if (!clean || busy) return
    const id = Date.now()
    setProblem('')
    setText('')
    setPending({ id, question: clean, text: '' })
    try {
      const result = await askGuide(clean, lessonId, (piece) => setPending((p) => (p ? { ...p, text: p.text + piece } : p)), lessonId ? momentOf(clean) : null)
      changeAll('/api/guide', (list) => [...(list as Row[]), { role: 'user', content: clean, mine: id }, { role: 'assistant', content: result.reply, cards: result.cards, mine: id }])
    } catch (err) {
      setProblem((err as Error).message)
      setText(clean)
    }
    setPending(null)
  }

  // A starter chip: most send at once; the code one fills the box so the learner can paste their code
  function pick(chip: (typeof chips)[number]) {
    if (!chip.code) return ask(chip.text)
    setText(codeTemplate)
    box.current?.focus()
  }

  const bubble = (role: string) => `max-w-[92%] px-4 py-3.5 text-base leading-snug shadow-card ${role === 'user' ? 'self-end rounded-3xl rounded-br-md bg-linear-to-br from-[#2447b0] to-brand text-white' : 'min-w-0 max-w-full rounded-3xl rounded-bl-md border border-line bg-card'}`

  // A message from Steppy: his face stands next to the bubble (he is thinking while an answer is being written)
  const fromSteppy = (key: string | number, thinking: boolean, body: React.ReactNode) => (
    <div key={key} className="flex max-w-[96%] items-end gap-2 self-start">
      <Steppy mood={thinking ? 'think' : 'avatar'} size={thinking ? 52 : 36} still={!thinking} decorative className="mb-1" />
      {body}
    </div>
  )

  // A message from the learner: their photo (or initials) stands next to the bubble
  const fromMe = (key: string | number, body: React.ReactNode) => (
    <div key={key} className="flex max-w-[96%] items-end gap-2 self-end">
      {body}
      <Avatar name={me.full_name ?? ''} url={me.avatar_url} size={32} decorative className="mb-1" />
    </div>
  )

  return (
    <div className={variant === 'panel' ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-1 flex-col gap-4'}>
      <div className={`flex flex-col gap-3.5 ${variant === 'panel' ? 'flex-1 overflow-y-auto px-4 py-3' : 'flex-1'}`} aria-live="polite" aria-label="Conversation">
        {messages.map((m: Row, i: number) => {
          const body = (
            <div className={bubble(m.role)}>
              <MessageText text={m.content} onJump={m.role === 'assistant' ? onJump : undefined} />
              {m.cards?.map((o: Row) => <OpportunityCard key={o.id} o={o} />)}
              {m.cards?.length > 0 && <p className="mt-3 text-sm text-muted">These come from our own checked list. I never make up opportunities.</p>}
            </div>
          )
          return m.role === 'user' ? fromMe(i, body) : fromSteppy(i, false, body)
        })}
        {pending && !shown.has(pending.id) && (
          <>
            {fromMe('pending-question', <div className={bubble('user')}><MessageText text={pending.question} /></div>)}
            {fromSteppy('pending', true, pending.text ? <div className={bubble('assistant')}><MessageText text={pending.text} onJump={onJump} /></div> : <Typing />)}
          </>
        )}
        <div ref={end} className={variant === 'page' ? 'scroll-mb-56' : ''} />
      </div>

      <div className={variant === 'panel' ? 'border-t border-line bg-card p-3' : 'sticky -bottom-21 z-10 flex flex-col gap-3 rounded-3xl border border-line bg-card/95 p-3 shadow-lg backdrop-blur-sm lg:-bottom-16'}>
        {problem && <p role="alert" className="mb-2 rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}
        <div className="mb-2.5 flex gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible" role="group" aria-label="Starter questions">
          {chips.map((c) => (
            <button key={c.text} type="button" onClick={() => pick(c)} disabled={busy} className="min-h-11 shrink-0 rounded-full border border-line-dark bg-card px-4 text-[15px] font-semibold shadow-card hover:bg-pale active:translate-y-px disabled:opacity-50">{c.text}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="flex items-end gap-2.5">
          <label htmlFor={`ask-${variant}`} className="sr-only">Ask Steppy</label>
          <textarea ref={box} id={`ask-${variant}`} value={text} rows={text.includes('\n') ? 4 : 1} maxLength={6000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text) } }}
            placeholder="Ask about a lesson, your code, or opportunities..." className="input max-h-48 min-h-13 flex-1 resize-none rounded-2xl" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl border-b-4 border-black/20 bg-accent text-accent-ink shadow-(--glow-accent) hover:brightness-95 active:translate-y-0.5 disabled:opacity-50 disabled:shadow-none">
            <Send size={22} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  )
}

// The floating "Ask Steppy" panel (opened by the button in App.tsx)
export function GuidePanel({ onClose, lessonId, prefill }: { onClose: () => void; lessonId: number | null; prefill?: { text: string; n: number } }) {
  // Escape closes it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <m.div className="fixed inset-0 z-40 bg-night/50 lg:hidden" onClick={onClose} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />
      <m.div role="dialog" aria-label="Ask Steppy" className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col rounded-t-3xl bg-card shadow-pop lg:inset-x-auto lg:right-6 lg:bottom-6 lg:h-170 lg:max-h-[calc(100dvh-3rem)] lg:w-110 lg:rounded-3xl lg:border lg:border-line" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
        <div className="flex items-center justify-between gap-3 rounded-t-3xl border-b border-line bg-linear-to-br from-pale to-card px-4 py-3">
          <div className="flex items-center gap-3">
            <Steppy mood="avatar" size={52} decorative />
            <div>
              <p className="h3 font-extrabold">Ask Steppy</p>
              <p className="text-xs text-muted">{lessonId ? 'I can see the lesson you have open.' : 'Lessons, code, where to start, opportunities'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Ask Steppy" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-pale">
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <GuideChat variant="panel" lessonId={lessonId} prefill={prefill} onJump={lessonId ? (seconds) => { jumpVideoTo(seconds); onClose() } : undefined} />
      </m.div>
    </>
  )
}

// Guide: the same helper as a full screen
export default function Guide() {
  return (
    <div className="page-narrow flex-1 -mb-20 lg:-mb-16">
      <div className="flex items-center gap-4">
        <Steppy mood="avatar" size={56} decorative />
        <div>
          <p className="eyebrow">Ask Steppy</p>
          <h1 className="h1">Guide</h1>
          <p className="mt-1 text-base text-muted">Your helper for lessons, code, where to start and real opportunities.</p>
        </div>
      </div>
      <GuideChat variant="page" lessonId={null} />
    </div>
  )
}
