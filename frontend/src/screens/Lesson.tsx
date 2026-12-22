import { useState } from 'react'
import { Link } from 'react-router-dom'
import { lesson, progress } from '../sampleData'

// Lesson: video, practice task and quick check
export default function Lesson() {
  const [watched, setWatched] = useState(false)
  const [done, setDone] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 px-5 pt-4 pb-40">
      <div className="flex items-center gap-1">
        <Link to="/learn" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <span className="text-[15px] font-semibold text-muted">{lesson.module} · Chapter {lesson.number} of {progress.total}</span>
      </div>

      <div className="relative flex aspect-video items-center justify-center rounded-3xl bg-ink">
        <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
        <span className="absolute right-3.5 bottom-3.5 rounded-lg bg-white/15 px-2.5 py-1 text-sm font-semibold text-white">{lesson.duration}</span>
      </div>
      {!watched && (
        <button type="button" onClick={() => setWatched(true)} className="link self-start text-sm">Demo: pretend I watched the video</button>
      )}

      <div>
        <h1 className="heading">{lesson.title}</h1>
        <p className="mt-1 text-base text-muted">{lesson.summary}</p>
      </div>

      <section className="card flex flex-col gap-3 p-5">
        <p className="eyebrow">Practice</p>
        <p className="text-base">{lesson.practice}</p>
        {lesson.practiceFile ? (
          <a href={lesson.practiceFile} download className="link">Download practice file</a>
        ) : (
          <p className="text-sm text-muted">Practice file: to be added</p>
        )}
      </section>

      <section className="card flex flex-col gap-3 p-5">
        <p className="text-xs font-semibold tracking-widest text-muted uppercase">Quick check</p>
        <p className="text-lg leading-snug font-semibold">{lesson.question}</p>
        <div role="radiogroup" aria-label="Answers" className="flex flex-col gap-2.5">
          {lesson.options.map((option, i) => (
            <button key={option} type="button" role="radio" aria-checked={picked === i} onClick={() => setPicked(i)} className={`flex min-h-12 items-center gap-3.5 rounded-xl px-3.5 text-left text-base ${picked === i ? 'border-2 border-brand bg-pale font-semibold' : 'm-px border border-line bg-white'}`}>
              <span className={`flex size-5.5 shrink-0 items-center justify-center rounded-full border-2 ${picked === i ? 'border-brand' : 'border-muted'}`}>
                {picked === i && <span className="size-2.5 rounded-full bg-brand" />}
              </span>
              {option}
            </button>
          ))}
        </div>
        {picked !== null && (
          <p role="status" className={`rounded-xl p-3 text-sm font-semibold ${picked === lesson.answer ? 'bg-sky text-brand' : 'bg-accent-tint text-accent-text'}`}>
            {picked === lesson.answer ? 'Right. ' : 'Not quite. '}{lesson.explanation}
          </p>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white px-5 pt-3 pb-5">
        <div className="mx-auto max-w-2xl">
          {!watched && <p className="mb-2 text-center text-sm text-muted">Watch the video to the end to mark this chapter done</p>}
          <div className="flex gap-3">
            <button type="button" disabled={!watched || done} onClick={() => setDone(true)} className="btn-blue h-13 flex-1">{done ? 'Chapter done' : 'Mark chapter done'}</button>
            <Link to="/learn" aria-label="Next chapter" className="flex size-13 items-center justify-center rounded-2xl border border-line-dark bg-white">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
