import { useState } from 'react'
import { Check } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// The Skillstair logo (blocks and word) for the certificate; "light" is the white version for the blue header
function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" width="30" height="30" className="text-link" role="img" aria-label="Skillstair logo">
        <g fill={light ? '#FFFFFF' : 'currentColor'}>
          <rect x="16" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="64" width="20" height="20" rx="5" />
          <rect x="64" y="64" width="20" height="20" rx="5" />
          <rect x="40" y="40" width="20" height="20" rx="5" />
          <rect x="64" y="40" width="20" height="20" rx="5" />
        </g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className={`font-heading text-2xl font-extrabold tracking-tighter ${light ? 'text-white' : ''}`}>skillstair</span>
    </div>
  )
}

// Certificate: your progress towards it, the certificate itself, and the public check page (/verify/ID)
export default function Certificate() {
  const { id } = useParams()
  const { data, error, reload } = useGet(id ? `/api/verify/${id}` : '/api/certificate')
  const [problem, setProblem] = useState('')

  if (error) return <div className="page-narrow p-5"><p role="alert" className="card text-danger-text">{error}</p><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!data) return <div className="flex flex-col gap-3 p-5" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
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
    <div className={`page-narrow ${id ? 'p-5 lg:py-12' : ''}`}>
      {!id && (
        <div className="print:hidden">
          <p className="eyebrow">Proof of your work</p>
          <h1 className="h1">Your certificate</h1>
        </div>
      )}
      {id && <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-link print:hidden">This certificate is real. It was checked on the Skillstair verify page.</p>}

      {cert && (
        <section className="shine rise overflow-hidden rounded-3xl border-2 border-line-dark bg-card shadow-sm shadow-night/5">
          {/* The blue gradient header (print-color-adjust keeps it when the certificate is printed) */}
          <div className="fluid text-white [print-color-adjust:exact] flex items-center justify-between gap-3 px-6 py-5 lg:px-10 lg:py-7">
            <Logo light />
            <p className="hidden text-xs font-bold tracking-widest text-onblue uppercase sm:block">Certificate of completion</p>
          </div>
          <div className="flex flex-col gap-3 p-6 lg:p-10">
            <p className="eyebrow"><span className="sm:hidden">Certificate of completion · </span>This certifies that</p>
            <p className="font-heading text-4xl leading-tight font-extrabold tracking-tight lg:text-5xl">{data.name}</p>
            <p className="text-lg leading-normal text-muted">has completed the <b className="text-ink">{data.track}</b> track and built 3 portfolio projects.</p>
            <div className="mt-3 flex justify-between text-base text-muted">
              <span>{cert.date}</span>
              <span>ID: {cert.id}</span>
            </div>
          </div>
        </section>
      )}

      {!id && (
        <>
          <section className="card print:hidden">
            <h2 className="mb-3 h3">How you earn it</h2>
            <ul className="flex flex-col gap-3">
              {data.checks.map((c: Row) => (
                <li key={c.label} className="flex items-center gap-3 text-base lg:text-lg">
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm ${c.value !== null && c.value >= c.need ? 'bg-brand text-white' : 'bg-soft text-muted'}`} aria-hidden="true">{c.value !== null && c.value >= c.need ? <Check size={16} /> : null}</span>
                  <span className="flex-1">{c.label}</span>
                  <span className="text-right text-base text-muted">{c.value === null ? 'Not yet' : `${c.value}%`} · {c.need}% needed</span>
                </li>
              ))}
            </ul>
          </section>
          {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
          {!cert && (data.earned
            ? <button type="button" onClick={claim} className="btn-blue h-13">Get my certificate</button>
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
