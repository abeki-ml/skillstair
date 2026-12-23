import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// Lesson: video, practice task and quick check
export default function Lesson() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: lesson, error, reload } = useGet(`/api/chapters/${id}`)
  const [ended, setEnded] = useState(false)
  const [problem, setProblem] = useState('')
  const watched = useRef(0)

  if (error) return <div className="mx-auto max-w-2xl p-5"><p role="alert" className="card text-accent-text">{error}</p><Link to="/learn" className="link">Back to the path</Link></div>
  if (!lesson) return <p className="p-5 text-muted">Loading...</p>

  const finished = ended || lesson.done
  const hasVideo = Boolean(lesson.video_url)

  // Remembers how far the learner has watched
  function onTime(e: React.SyntheticEvent<HTMLVideoElement>) {
    if (!e.currentTarget.seeking) watched.current = Math.max(watched.current, e.currentTarget.currentTime)
  }

  // Sends the learner back if they jump ahead in the video
  function onSeek(e: React.SyntheticEvent<HTMLVideoElement>) {
    if (e.currentTarget.currentTime > watched.current + 1) e.currentTarget.currentTime = watched.current
  }

  // Saves one quick-check answer, then reloads the lesson to show the result
  async function answer(questionId: number, chosen: number) {
    try {
      setProblem('')
      await send('POST', `/api/chapters/${id}/answer`, { question_id: questionId, chosen })
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // Marks the chapter done
  async function markDone() {
    try {
      setProblem('')
      await send('POST', `/api/chapters/${id}/done`)
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 px-5 pt-4 pb-40">
      <div className="flex items-center gap-1">
        <Link to="/learn" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <span className="text-[15px] font-semibold text-muted">{lesson.module} · Chapter {lesson.position} of {lesson.total}</span>
      </div>

      {hasVideo ? (
        <video controls playsInline controlsList="nodownload" src={lesson.video_url} onTimeUpdate={onTime} onSeeking={onSeek} onEnded={() => setEnded(true)} className="aspect-video w-full rounded-3xl bg-ink" />
      ) : (
        <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-3xl bg-ink text-white">
          <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <p className="font-semibold">Video coming soon</p>
        </div>
      )}

      <div>
        <h1 className="heading">{lesson.title}</h1>
        {lesson.duration_min && <p className="mt-1 text-base text-muted">{lesson.duration_min} min video</p>}
      </div>

      {(finished || !hasVideo) && lesson.practice_task && (
        <section className="card flex flex-col gap-3 p-5">
          <p className="eyebrow">Practice</p>
          <p className="text-base">{lesson.practice_task}</p>
        </section>
      )}

      {(finished || !hasVideo) && lesson.questions.length > 0 && (
        <section className="card flex flex-col gap-5 p-5">
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">Quick check</p>
          {lesson.questions.map((q: Row) => (
            <div key={q.id} className="flex flex-col gap-3">
              <p className="text-lg leading-snug font-semibold">{q.question}</p>
              <div role="radiogroup" aria-label={q.question} className="flex flex-col gap-2.5">
                {q.options.map((option: string, i: number) => {
                  const answered = q.chosen !== null
                  const style = !answered ? 'm-px border border-line bg-white' : i === q.correct_index ? 'border-2 border-brand bg-pale font-semibold' : i === q.chosen ? 'border-2 border-accent bg-accent-tint' : 'm-px border border-line bg-white opacity-70'
                  return (
                    <button key={option} type="button" role="radio" aria-checked={q.chosen === i} disabled={answered} onClick={() => answer(q.id, i)} className={`flex min-h-12 items-center gap-3.5 rounded-xl px-3.5 py-2 text-left text-base ${style}`}>
                      <span className={`flex size-5.5 shrink-0 items-center justify-center rounded-full border-2 ${q.chosen === i ? 'border-brand' : 'border-muted'}`}>
                        {q.chosen === i && <span className="size-2.5 rounded-full bg-brand" />}
                      </span>
                      {option}
                    </button>
                  )
                })}
              </div>
              {q.chosen !== null && (
                <p role="status" className={`rounded-xl p-3 text-sm font-semibold ${q.chosen === q.correct_index ? 'bg-sky text-brand' : 'bg-accent-tint text-accent-text'}`}>
                  {q.chosen === q.correct_index ? 'Right. ' : 'Not quite. '}{q.explanation}
                </p>
              )}
            </div>
          ))}
        </section>
      )}
      {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white px-5 pt-3 pb-5">
        <div className="mx-auto max-w-2xl">
          {!finished && <p className="mb-2 text-center text-sm text-muted">{hasVideo ? 'Watch the video to the end to mark this chapter done' : 'This chapter can be marked done when its video is ready'}</p>}
          <div className="flex gap-3">
            <button type="button" disabled={!finished || !hasVideo || lesson.done} onClick={markDone} className="btn-blue h-13 flex-1">{lesson.done ? 'Chapter done ✓' : 'Mark chapter done'}</button>
            <button type="button" aria-label="Next chapter" disabled={!lesson.done} onClick={() => navigate(lesson.next_id ? `/lesson/${lesson.next_id}` : '/learn')} className="flex size-13 items-center justify-center rounded-2xl border border-line-dark bg-white disabled:opacity-50">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
