import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { isDemo, send, useGet } from '../api'
import { ThemeToggle } from './Welcome'

// Makes a card lean a little toward the mouse. Only on a laptop with a mouse, and never with "reduce motion".
function lean() {
  const allowed = () => window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches
  return {
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'mouse' || !allowed()) return
      const box = e.currentTarget.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width - 0.5
      const y = (e.clientY - box.top) / box.height - 0.5
      e.currentTarget.style.transform = `perspective(800px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`
    },
    onPointerLeave(e: React.PointerEvent<HTMLElement>) {
      e.currentTarget.style.transform = ''
    },
  }
}

// Pick one track to learn. Tracks that are not open yet say "Coming soon".
export default function ChooseTrack() {
  const navigate = useNavigate()
  const { data: tracks, error: loadError } = useGet('/api/tracks')
  const [picked, setPicked] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loadError) return <p role="alert" className="m-5 rounded-xl bg-accent-tint p-4 text-accent-text">{loadError}</p>
  if (!tracks) return <div className="m-5"><div className="flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-28 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div></div>
  const open = tracks.filter((t: { status: string }) => t.status === 'active')
  const chosen = tracks.find((t: { id: string }) => t.id === (picked || open[0]?.id))

  // Saves the track, then goes Home
  async function start() {
    setBusy(true)
    try {
      if (!isDemo()) await send('PUT', '/api/me/track', { track_id: chosen.id })
      navigate('/home')
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-3.5 px-5 pt-4 pb-32 lg:pt-8">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(-1)} aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <span className="flex items-center gap-1">
          <span className="font-heading text-xl font-extrabold tracking-tighter">skillstair</span>
          <ThemeToggle />
        </span>
      </div>

      <div>
        <p className="eyebrow">Step 1 of 2</p>
        <h1 className="heading">Choose your track</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">You learn one track at a time. You can change it later.</p>
      </div>

      <div role="group" aria-label="Tracks" className="flex flex-col gap-2.5">
        {tracks.map((t: Record<string, string>, n: number) => {
          const on = t.id === chosen?.id
          const soon = t.status !== 'active'
          return (
            <button key={t.id} type="button" disabled={soon} aria-pressed={on} onClick={() => setPicked(t.id)} {...(soon ? {} : lean())} style={{ animationDelay: `${Math.min(n, 2) * 0.05}s` }} className={`tilt rise lift flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left ${on ? 'border-2 border-brand bg-pale' : 'border-2 border-line bg-card hover:border-line-dark'} ${soon ? 'opacity-70' : ''}`}>
              <span className={`flex size-5.5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-line-dark'}`}>
                {on && <span className="size-2.5 rounded-full bg-brand" />}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-semibold">{t.title}</span>
                {soon ? (
                  <span className="text-[13px] font-semibold text-accent-text">Coming soon</span>
                ) : (
                  <>
                    <span className="text-[13px] text-muted">{t.level} · {t.device}</span>
                    <span className="text-[13px] text-muted">{t.summary}</span>
                  </>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {error && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-card px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <button type="button" onClick={start} disabled={busy || !chosen} className="btn-blue h-13">Start {chosen?.title}</button>
        </div>
      </div>
    </div>
  )
}
