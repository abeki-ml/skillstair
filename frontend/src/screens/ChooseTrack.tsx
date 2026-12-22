import { useState } from 'react'
import { Link } from 'react-router-dom'
import { tracks } from '../sampleData'

// Pick one track to learn
export default function ChooseTrack() {
  const [picked, setPicked] = useState('data')
  const title = tracks.find((t) => t.id === picked)?.title

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-3.5 px-5 pt-4 pb-32">
      <div className="flex items-center justify-between">
        <Link to="/signup" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <span className="text-[13px] font-semibold text-muted">Step 1 of 2</span>
      </div>

      <div>
        <h1 className="heading">Choose your track</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">You learn one track at a time. You can change it later.</p>
      </div>

      <div role="group" aria-label="Tracks" className="flex flex-col gap-2.5">
        {tracks.map((t) => {
          const on = t.id === picked
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => setPicked(t.id)} className={`flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left ${on ? 'border-2 border-brand bg-pale' : 'm-px border border-line bg-white'}`}>
              <span className={`flex size-5.5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-line-dark'}`}>
                {on && <span className="size-2.5 rounded-full bg-brand" />}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-semibold">{t.title}</span>
                <span className="text-[13px] text-muted">{t.level} · {t.device}</span>
                <span className="text-[13px] text-muted">{t.skills}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white px-5 pt-3.5 pb-6">
        <div className="mx-auto max-w-md">
          <Link to="/home" className="btn-blue h-13">Start {title}</Link>
        </div>
      </div>
    </div>
  )
}
