import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// The Skillstair logo (blocks and word) for the certificate
function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" width="30" height="30" role="img" aria-label="Skillstair logo">
        <g fill="#1E3A8A">
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className="font-heading text-2xl font-bold tracking-tighter">skillstair</span>
    </div>
  )
}

// Certificate: your progress towards it, the certificate itself, and the public check page (/verify/ID)
export default function Certificate() {
  const { id } = useParams()
  const { data, error, reload } = useGet(id ? `/api/verify/${id}` : '/api/certificate')
  const [problem, setProblem] = useState('')

  if (error) return <div className="mx-auto max-w-xl p-5"><p role="alert" className="card text-accent-text">{error}</p><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!data) return <p className="p-5 text-muted">Loading...</p>
  const cert = id ? { id: id.toUpperCase(), date: data.date } : data.certificate

  // Gets the certificate once every rule is met
  async function claim() {
    try {
      setProblem('')
      await send('POST', '/api/certificate')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 p-5 lg:p-0">
      {!id && (
        <div className="flex items-center gap-1 print:hidden">
          <Link to="/build" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </Link>
          <h1 className="font-heading text-2xl font-bold">Your certificate</h1>
        </div>
      )}
      {id && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-brand print:hidden">This certificate is real. It was checked on the Skillstair verify page.</p>}

      {cert && (
        <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
          <div className="flex flex-col gap-3 p-5.5">
            <Logo />
            <p className="eyebrow mt-3">Certificate of completion</p>
            <p className="font-heading text-[40px] leading-tight font-bold tracking-tight">{data.name}</p>
            <p className="text-lg leading-normal text-muted">has completed the <b className="text-ink">{data.track}</b> track and built 3 portfolio projects.</p>
            <div className="mt-3 flex justify-between text-base text-muted">
              <span>{cert.date}</span>
              <span>ID: {cert.id}</span>
            </div>
          </div>
          <div className="h-3 bg-accent" />
        </section>
      )}

      {!id && (
        <>
          <section className="card p-4.5 print:hidden">
            <h2 className="mb-3 text-lg font-semibold">How you earn it</h2>
            <ul className="flex flex-col gap-3">
              {data.checks.map((c: Row) => (
                <li key={c.label} className="flex items-center gap-3 text-lg">
                  <span className={c.value !== null && c.value >= c.need ? 'text-brand' : 'text-line-dark'} aria-hidden="true">{c.value !== null && c.value >= c.need ? '✓' : '○'}</span>
                  <span className="flex-1">{c.label}</span>
                  <span className="text-right text-base text-muted">{c.value === null ? 'Not yet' : `${c.value}%`} · {c.need}% needed</span>
                </li>
              ))}
            </ul>
          </section>
          {problem && <p role="alert" className="rounded-xl bg-accent-tint p-3 text-sm font-semibold text-accent-text">{problem}</p>}
          {!cert && (data.earned
            ? <button type="button" onClick={claim} className="btn-orange h-13">Get my certificate</button>
            : <p className="text-base leading-normal text-muted print:hidden">Keep going. When all three rules are met, your certificate appears here.</p>)}
          {cert && (
            <div className="flex flex-col gap-3 print:hidden">
              <p className="text-base leading-normal text-muted">Anyone can check this certificate is real with its ID: {window.location.origin}/verify/{cert.id}</p>
              <button type="button" onClick={() => window.print()} className="btn-blue h-13">Download PDF</button>
              <Link to="/portfolio" className="btn-outline">Add to my portfolio</Link>
            </div>
          )}
        </>
      )}
    </div>
  )
}
