import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// Lesson: video, quick check (2 of 3 to pass) and practice task. The key restarts the page for every lesson.
export default function Lesson() {
  const { id } = useParams()
  return <LessonPage key={id} id={id} />
}

// A small outline button with an icon, used under the video
function Tool({ label, onClick, disabled, path }: { label: string; onClick: () => void; disabled?: boolean; path: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-line bg-white text-xs font-semibold hover:bg-pale disabled:opacity-50">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
      {label}
    </button>
  )
}

// The lesson page itself
function LessonPage({ id }: { id?: string }) {
  const navigate = useNavigate()
  const { data: lesson, error, reload } = useGet(`/api/chapters/${id}`)
  const video = useRef<HTMLVideoElement>(null)
  const [ended, setEnded] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [retry, setRetry] = useState(false)
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')

  if (error) return <div className="page-narrow p-5"><p role="alert" className="card text-accent-text">{error}</p><Link to="/learn" className="link">Back to the path</Link></div>
  if (!lesson) return <p className="p-5 text-muted">Loading...</p>

  const hasVideo = Boolean(lesson.video_url)
  const questions: Row[] = lesson.questions
  const hasQuiz = questions.length > 0
  const { need, right, total } = lesson.quiz
  const attempted = right !== null
  const reviewing = attempted && !retry
  const unlocked = !hasVideo || ended || lesson.done || attempted
  const passed = hasQuiz && lesson.done

  // Jumps the video forward or back by some seconds
  function skip(seconds: number) {
    if (video.current) video.current.currentTime = Math.max(0, video.current.currentTime + seconds)
  }

  // Fetches the MP4 and saves it on the learner's device (needs CORS on the R2 bucket)
  async function download() {
    setProblem('')
    setNote('Downloading the video...')
    try {
      const response = await fetch(lesson?.video_url)
      if (!response.ok) throw new Error('bad answer')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await response.blob())
      link.download = `${lesson?.title.replace(/[^a-z0-9]+/gi, '-')}.mp4`
      link.click()
      URL.revokeObjectURL(link.href)
      setNote('Saved to your device.')
    } catch {
      setNote('')
      setProblem('We could not download the video. Check your internet and try again.')
    }
  }

  // Opens the phone share menu, or copies the lesson link on a laptop
  async function share() {
    setProblem('')
    if (navigator.share) {
      await navigator.share({ title: lesson?.title, url: window.location.href }).catch(() => undefined)
    } else {
      await navigator.clipboard?.writeText(window.location.href)
      setNote('Link copied. Paste it to share this lesson.')
    }
  }

  // Sends all answers to be marked, then loads the result
  async function check() {
    try {
      setProblem('')
      await send('POST', `/api/chapters/${id}/quiz`, { answers })
      setRetry(false)
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Clears the answers for another try (nothing is shuffled)
  function tryAgain() {
    setAnswers({})
    setRetry(true)
  }

  // Marks a chapter without a quick check as done
  async function markDone() {
    try {
      setProblem('')
      await send('POST', `/api/chapters/${id}/done`)
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // The one main button at the bottom: what to do next, and a hint
  let action = { label: 'Next lesson', disabled: false, run: () => navigate(lesson.next_id ? `/lesson/${lesson.next_id}` : '/learn'), hint: '' }
  if (hasQuiz && !reviewing && !passed) {
    action = { label: 'Check my answers', disabled: !unlocked || Object.keys(answers).length < total, run: check, hint: unlocked ? `Get ${need} of ${total} right to unlock the next lesson.` : 'Watch the video to the end. The quick check appears when it ends.' }
  } else if (hasQuiz && !reviewing) {
    action = { ...action, label: 'Check my answers', disabled: Object.keys(answers).length < total, run: check }
  } else if (hasQuiz && !passed) {
    action = { label: 'Try again', disabled: false, run: tryAgain, hint: `You got ${right} of ${total}. You need ${need} to unlock the next lesson.` }
  } else if (!hasQuiz && !lesson.done) {
    action = { label: 'Mark chapter done', disabled: !(hasVideo && ended), run: markDone, hint: hasVideo ? 'Watch the video to the end to mark this chapter done.' : 'This chapter can be marked done when its video is ready.' }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 px-5 pt-4 pb-44 lg:gap-6 lg:pt-8">
      <div className="flex items-center gap-1">
        <Link to="/learn" aria-label="Back to the path" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <span className="text-[15px] font-semibold text-muted">{lesson.module} · Chapter {lesson.position} of {lesson.total}</span>
      </div>

      {hasVideo ? (
        <video ref={video} controls playsInline preload="metadata" controlsList="nodownload" src={lesson.video_url} onEnded={() => setEnded(true)} className="aspect-video w-full rounded-3xl bg-ink" />
      ) : (
        <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-3xl bg-ink text-white">
          <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <p className="font-semibold">Video coming soon</p>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Video tools">
        <Tool label="Back 10s" onClick={() => skip(-10)} disabled={!hasVideo} path="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
        <Tool label="Forward 10s" onClick={() => skip(10)} disabled={!hasVideo} path="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
        <Tool label="Download" onClick={download} disabled={!hasVideo} path="M12 3v12m0 0-4-4m4 4 4-4M4 21h16" />
        <Tool label="Share" onClick={share} path="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
      </div>
      <p role="status" className="-mt-2 min-h-5 text-center text-sm text-muted lg:-mt-4">{note}</p>

      <div>
        <h1 className="heading">{lesson.title}</h1>
        {lesson.duration_min && <p className="mt-1 text-base text-muted">{lesson.duration_min} min video</p>}
      </div>

      {hasQuiz && !unlocked && <p className="rounded-2xl bg-pale p-4 text-base text-muted">The quick check appears here when the video ends.</p>}

      {hasQuiz && unlocked && (
        <section className="card flex flex-col gap-5 lg:p-6" aria-label="Quick check">
          <div>
            <p className="eyebrow">Quick check</p>
            <p className="text-sm text-muted">{questions.length} questions. Get {need} right to pass. You can try again as many times as you like.</p>
          </div>
          {reviewing && (
            <p role="status" className={`rounded-xl p-4 text-lg font-semibold ${passed ? 'bg-sky text-brand' : 'bg-accent-tint text-accent-text'}`}>
              You got {right} of {total}. {passed ? 'You passed! The next lesson is open.' : `You need ${need} to pass. Read the answers and try again.`}
            </p>
          )}
          {questions.map((q, n) => (
            <fieldset key={q.id} className="flex flex-col gap-2.5">
              <legend className="mb-1 text-lg leading-snug font-semibold">{n + 1}. {q.question}</legend>
              {q.options.map((option: string, i: number) => {
                const picked = reviewing ? q.chosen === i : answers[q.id] === i
                const style = !reviewing ? 'option' : i === q.correct_index ? 'flex min-h-12 items-center gap-3 rounded-xl border-2 border-brand bg-pale px-4 py-2 text-base' : picked ? 'flex min-h-12 items-center gap-3 rounded-xl border-2 border-accent bg-accent-tint px-4 py-2 text-base' : 'flex min-h-12 items-center gap-3 rounded-xl border-2 border-line bg-white px-4 py-2 text-base opacity-70'
                return (
                  <label key={option} className={style}>
                    <input type="radio" name={`q${q.id}`} checked={picked} disabled={reviewing} onChange={() => setAnswers({ ...answers, [q.id]: i })} className="size-5 shrink-0 accent-brand" />
                    <span className="flex-1">{option}</span>
                    {reviewing && i === q.correct_index && <span className="text-sm font-semibold text-brand">✓ Right answer</span>}
                    {reviewing && picked && i !== q.correct_index && <span className="text-sm font-semibold text-accent-text">✗ Your answer</span>}
                  </label>
                )
              })}
              {reviewing && <p className="text-sm text-muted"><b className="text-ink">{q.chosen === q.correct_index ? 'Right. ' : 'Not quite. '}</b>{q.explanation}</p>}
            </fieldset>
          ))}
          {reviewing && passed && <button type="button" onClick={tryAgain} className="link self-start text-sm">Try the quick check again</button>}
        </section>
      )}

      {unlocked && lesson.practice_task && (
        <section className="card flex flex-col gap-3 lg:p-6">
          <p className="eyebrow">Practice</p>
          <p className="text-base">{lesson.practice_task}</p>
        </section>
      )}
      {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white px-5 pt-3 pb-5">
        <div className="mx-auto max-w-3xl">
          {action.hint && <p className="mb-2 text-center text-sm text-muted">{action.hint}</p>}
          <button type="button" disabled={action.disabled} onClick={action.run} className={`${action.label === 'Next lesson' ? 'btn-orange' : 'btn-blue'} h-13`}>{action.label}</button>
        </div>
      </div>
    </div>
  )
}
