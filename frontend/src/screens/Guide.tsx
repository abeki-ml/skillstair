import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { Mic, Pause, Play, Send, X } from 'lucide-react'
import { askGuide, changeAll, clockOf, hot, jumpVideoTo, momentOf, transcribeVoice, useGet, useOnline, userNow, type Row } from '../api'
import { Steppy } from '../components/Steppy'
import { Avatar, LoadError, MentorLink } from './Welcome'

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
        <span className="text-xs font-semibold">{named ? first.trim() : 'Code'}</span>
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
            ? <button key={i} type="button" onClick={() => onJump(seconds)} className="mx-1 my-1 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-4 text-base font-bold text-white hover:bg-brand-dark"><Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />Jump to {clockOf(seconds)}</button>
            : <b key={i}>{clockOf(seconds)}</b>
        }
        return part.startsWith('`') && part.endsWith('`') && part.length > 2 ? <code key={i} className="rounded bg-soft px-1.5 py-0.5 text-sm">{part.slice(1, -1)}</code>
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
      <p className="text-xs font-semibold text-link">{o.type}{o.location && ` · ${o.location}`}</p>
      <p className="mt-1 text-base leading-snug font-semibold">{o.title}</p>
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

// A recording the learner sent: who made it, the words heard in it, and its sound (kept in this page's memory only, gone after a refresh)
type Note = { owner: string; words: string; url: string; seconds: number }
const voiceNotes = new Map<string, Note>() // "user:place in the chat" -> the voice note shown there
let unsent: Note | null = null // the last voice note Steppy has not answered yet, so its words are not lost
const MAX_SECONDS = 60

// A voice note in the chat: a play button and how long it is
function VoicePlayer({ note }: { note: Note }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  return (
    <div className="mb-2 flex items-center gap-3 border-b border-white/25 pb-2">
      <audio ref={audio} src={note.url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <button type="button" aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        onClick={() => (playing ? audio.current?.pause() : audio.current?.play().catch(() => undefined))}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-[#9A3412]">
        {playing ? <Pause size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" /> : <Play size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />}
      </button>
      <span className="text-sm font-semibold">Voice note · {clockOf(note.seconds)}</span>
    </div>
  )
}

// Records from the microphone. state: off, asking (for permission), recording, ready (stopped, not sent yet) or sending.
// The microphone is turned off as soon as recording stops, is cancelled, or the chat is closed.
function useRecorder(onProblem: (message: string) => void) {
  const [state, setState] = useState<'off' | 'asking' | 'recording' | 'ready' | 'sending'>('off')
  const [seconds, setSeconds] = useState(0)
  const recorder = useRef<MediaRecorder | null>(null)
  const clip = useRef<Promise<Blob> | null>(null)
  const timer = useRef(0)
  const open = useRef(true)

  // Stops the recording and switches the microphone off
  function stop() {
    window.clearInterval(timer.current)
    if (recorder.current?.state !== 'inactive') recorder.current?.stop()
    recorder.current?.stream.getTracks().forEach((track) => track.stop())
  }

  // When the chat closes, nothing keeps listening
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
      stop()
    }
  }, [])

  // Asks for the microphone and starts recording
  async function start() {
    onProblem('')
    if (!navigator.onLine) return onProblem("You're offline right now. Voice notes need the internet.")
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return onProblem('This browser cannot record. You can still type your question.')
    setState('asking')
    let stream: MediaStream | null = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!open.current) return stream.getTracks().forEach((track) => track.stop())
      // Android Chrome records webm, iPhone Safari records mp4: take the first one this browser can make
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const made = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 })
      const chunks: Blob[] = []
      made.ondataavailable = (e) => chunks.push(e.data)
      clip.current = new Promise((resolve) => {
        made.onstop = () => {
          stop() // the phone can end a recording by itself (a call, for example)
          setState((s) => (s === 'recording' ? 'ready' : s))
          resolve(new Blob(chunks, { type: made.mimeType || chunks[0]?.type }))
        }
      })
      recorder.current = made
      made.start()
      const began = Date.now()
      setSeconds(0)
      setState('recording')
      timer.current = window.setInterval(() => {
        const passed = Math.min(MAX_SECONDS, Math.floor((Date.now() - began) / 1000))
        setSeconds(passed)
        if (passed >= MAX_SECONDS) stop()
      }, 250)
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop())
      setState('off')
      const name = (err as Error).name
      onProblem(name === 'NotAllowedError' || name === 'SecurityError' ? 'The microphone is blocked. Allow it in your browser settings, or type your question.'
        : name === 'NotFoundError' ? 'We could not find a microphone. You can type your question instead.'
        : 'We could not start the microphone. Try again, or type your question.')
    }
  }

  // Throws the recording away
  function cancel() {
    setState('off')
    stop()
    clip.current = null
    onProblem('')
  }

  // Stops (if still recording) and turns the recording into words. If that fails, the recording stays so it can be sent again.
  async function send(): Promise<Note | null> {
    setState('sending')
    stop()
    onProblem('')
    try {
      const audio = await clip.current!
      const words = await transcribeVoice(audio)
      setState('off')
      return { owner: userNow(), words, url: URL.createObjectURL(audio), seconds }
    } catch (err) {
      onProblem((err as Error).message)
      setState('ready')
      return null
    }
  }

  return { state, seconds, start, cancel, send }
}

// The chat itself (used on the Guide screen and in the "Ask Steppy" panel).
// lessonId = the lesson that is open on screen (the Guide then knows what the learner is looking at).
// prefill = text to put in the box ("About 3:20: ", from the button next to the video). onJump = what "Jump to 3:20" does (only when a lesson video is open).
function GuideChat({ variant, lessonId, prefill, onJump }: { variant: 'page' | 'panel'; lessonId: number | null; prefill?: { text: string; n: number }; onJump?: (seconds: number) => void }) {
  const { data: history, error, reload } = useGet('/api/guide')
  const { data: me } = useGet('/api/me')
  const online = useOnline()
  const [pending, setPending] = useState<{ id: number; question: string; text: string; note: Note | null } | null>(null)
  // Words from a voice note that never got an answer come back into the box
  const [text, setText] = useState(prefill?.text ?? (unsent?.owner === userNow() ? unsent.words : ''))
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
  const recorder = useRecorder(setProblem)
  const busy = pending !== null || recorder.state === 'sending'
  const recording = recorder.state !== 'off' && recorder.state !== 'asking'
  const mic = useRef<HTMLButtonElement>(null)
  const sendVoice = useRef<HTMLButtonElement>(null)
  // Keyboard and screen reader users land on Send while recording
  useEffect(() => {
    if (recorder.state === 'recording') sendVoice.current?.focus()
  }, [recorder.state])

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
  if ((!history || !me) && !online) return <p role="alert" className="card m-4 text-danger-text">You're offline. Connect to ask Steppy.</p>
  if (error) return <LoadError text={error} retry={reload} />
  if (!history || !me) return <div className="flex flex-col gap-3 p-1" role="status" aria-label="Getting things ready..."><div className="h-16 w-3/4 rounded-3xl skeleton" /><div className="h-24 rounded-3xl skeleton" /></div>
  const firstName = (me.full_name ?? '').split(' ')[0] || 'there'
  const greeting = `Hi ${firstName}! I'm Steppy. I can explain lessons, help with your code, suggest where to start, and find grants, internships and tech events from our own list. What do you need?`
  const shown = new Set((history as Row[]).map((h) => h.mine))
  const messages: Row[] = [{ role: 'assistant', content: greeting }, ...(history as Row[])]

  // Sends a question: the answer appears word by word
  async function ask(question: string) {
    const clean = question.trim()
    if (!clean || busy) return
    const id = Date.now()
    const note = unsent?.owner === userNow() && unsent.words === clean ? unsent : null
    setProblem('')
    // A voice note leaves whatever was typed in the box alone
    setText((typed) => (note && typed.trim() !== clean ? typed : ''))
    setPending({ id, question: clean, text: '', note })
    try {
      const result = await askGuide(clean, lessonId, (piece) => setPending((p) => (p ? { ...p, text: p.text + piece } : p)), lessonId ? momentOf(clean) : null)
      changeAll('/api/guide', (saved) => {
        // The server saves a question as soon as it starts, so a fresh list may hold it already: don't show it twice
        const last = (saved as Row[]).at(-1)
        const list = last?.role === 'user' && last.content === clean ? (saved as Row[]).slice(0, -1) : (saved as Row[])
        if (note) voiceNotes.set(`${note.owner}:${list.length}`, note)
        return [...list, { role: 'user', content: clean, mine: id }, { role: 'assistant', content: result.reply, cards: result.cards, mine: id }]
      })
      if (note && unsent === note) unsent = null
    } catch (err) {
      setProblem((err as Error).message)
      setText((typed) => (typed.trim() && typed.trim() !== clean ? `${typed}\n${clean}` : clean))
    }
    setPending(null)
  }

  // Sends the recording: first it becomes words, then the words go to Steppy like a typed question
  async function askByVoice() {
    const note = await recorder.send()
    if (!note) return
    // "About 3:20: " in the box (from the button next to the video) belongs to this question too
    const moment = /^About \d{1,3}:\d{2}:?\s*/.exec(text)
    if (moment) {
      note.words = `${moment[0].trim()} ${note.words}`
      setText(text.slice(moment[0].length))
    }
    unsent = note
    await ask(note.words)
  }

  // A starter chip: most send at once; the code one fills the box so the learner can paste their code
  function pick(chip: (typeof chips)[number]) {
    if (!chip.code) return ask(chip.text)
    setText(codeTemplate)
    box.current?.focus()
  }

  const bubble = (role: string) => `max-w-[92%] px-4 py-3.5 text-base leading-snug [overflow-wrap:anywhere] ${role === 'user' ? 'self-end rounded-3xl rounded-br-md bg-brand text-white' : 'min-w-0 max-w-full rounded-3xl rounded-bl-md border border-line bg-card'}`

  // The learner's bubble: the voice note (when there is one) with the words under it
  const mine = (words: string, note: Note | null | undefined) => (
    <div className={bubble('user')}>
      {note && <VoicePlayer note={note} />}
      <MessageText text={words} />
    </div>
  )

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
          if (m.role === 'user') {
            const note = voiceNotes.get(`${userNow()}:${i - 1}`) // minus the greeting at the top
            return fromMe(i, mine(m.content, note?.words === m.content ? note : null))
          }
          const body = (
            <div className={bubble(m.role)}>
              <MessageText text={m.content} onJump={m.role === 'assistant' ? onJump : undefined} />
              {m.cards?.map((o: Row) => <OpportunityCard key={o.id} o={o} />)}
              {m.cards?.length > 0 && <p className="mt-3 text-sm text-muted">These come from our own checked list. I never make up opportunities.</p>}
            </div>
          )
          return fromSteppy(i, false, body)
        })}
        {pending && !shown.has(pending.id) && (
          <>
            {fromMe('pending-question', mine(pending.question, pending.note))}
            {fromSteppy('pending', true, pending.text ? <div className={bubble('assistant')}><MessageText text={pending.text} onJump={onJump} /></div> : <Typing />)}
          </>
        )}
        <div ref={end} className={variant === 'page' ? 'scroll-mb-56' : ''} />
      </div>

      <div className={`group/ask ${variant === 'panel' ? 'border-t border-line bg-card p-3' : 'sticky -bottom-21 z-10 flex flex-col gap-3 rounded-3xl border border-line bg-card p-3 lg:-bottom-16'}`}>
        {problem && <p role="alert" className="mb-2 rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
        {/* On the Ask Steppy page the suggestions are only there to start a chat */}
        {(variant === 'panel' || (history?.length === 0 && !pending)) && <div className="mb-2.5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] max-sm:group-focus-within/ask:hidden sm:flex-wrap" role="group" aria-label="Starter questions">
          {chips.map((c) => (
            <button key={c.text} type="button" onClick={() => pick(c)} disabled={busy} className="min-h-11 shrink-0 rounded-full border border-line-dark bg-card px-4 text-sm font-semibold hover:bg-pale disabled:opacity-50">{c.text}</button>
          ))}
        </div>}
        {recording ? (
          <div role="group" aria-label="Voice note" className="flex flex-wrap items-center justify-end gap-2.5">
            <p role="status" className="mr-auto flex min-h-11 items-center gap-2 font-semibold">
              {recorder.state === 'recording' && <span className="size-3 rounded-full bg-danger-text" aria-hidden="true" />}
              {recorder.state === 'recording' ? 'Recording' : recorder.state === 'sending' ? 'Turning your voice into words...' : 'Ready to send'}
              {recorder.state !== 'sending' && <span role="timer" aria-live="off" className="tabular-nums">{clockOf(recorder.seconds)} / {clockOf(MAX_SECONDS)}</span>}
            </p>
            {recorder.state !== 'sending' && (
              <>
                <button type="button" onClick={() => { recorder.cancel(); window.setTimeout(() => mic.current?.focus(), 0) }} className="min-h-11 rounded-2xl border border-line-dark bg-card px-4 font-semibold hover:bg-pale">Cancel</button>
                <button ref={sendVoice} type="button" onClick={askByVoice} disabled={pending !== null} className="min-h-11 rounded-2xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Send</button>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="flex items-end gap-2.5">
            <label htmlFor={`ask-${variant}`} className="sr-only">Ask Steppy</label>
            <textarea ref={box} id={`ask-${variant}`} value={text} rows={text.includes('\n') ? 4 : 1} maxLength={6000} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text) } }}
              placeholder="Type your question" className="input max-h-48 min-h-13 flex-1 resize-none py-3 rounded-2xl" />
            <button ref={mic} type="button" onClick={recorder.start} disabled={busy || recorder.state === 'asking'} aria-label="Record a voice note" aria-describedby={`voice-note-${variant}`}
              className="flex size-13 shrink-0 items-center justify-center rounded-2xl border border-line-dark bg-card hover:bg-pale disabled:opacity-50">
              <Mic size={22} aria-hidden="true" />
            </button>
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-brand text-white hover:bg-brand-dark disabled:opacity-50">
              <Send size={22} aria-hidden="true" />
            </button>
          </form>
        )}
        <p id={`voice-note-${variant}`} className="mt-1.5 text-xs text-muted">Your recording is turned into text and not saved.</p>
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
        <div className="flex items-center justify-between gap-3 rounded-t-3xl border-b border-line px-4 py-3">
          <div className="flex items-center gap-3">
            <Steppy mood="avatar" size={52} decorative />
            <div>
              <p className="h3 font-semibold">Ask Steppy</p>
              <p className="text-xs text-muted">{lessonId ? 'I can see the lesson you have open.' : 'Lessons, code, where to start, opportunities'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Ask Steppy" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-pale">
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <MentorLink lessonId={lessonId} className="border-b border-line px-4 py-1.5" />
        <GuideChat variant="panel" lessonId={lessonId} prefill={prefill} onJump={lessonId ? (seconds) => { jumpVideoTo(seconds); onClose() } : undefined} />
      </m.div>
    </>
  )
}

// Guide: the same helper as a full screen
export default function Guide() {
  return (
    <div className="page-narrow flex-1 -mb-20 lg:-mb-16">
      <div>
        <h1 className="h1">Ask Steppy</h1>
        <p className="mt-1 text-muted">Lessons, code, where to start and real opportunities.</p>
        <MentorLink lessonId={null} className="mt-2" />
      </div>
      <GuideChat variant="page" lessonId={null} />
    </div>
  )
}
