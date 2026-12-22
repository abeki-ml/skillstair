import { Link } from 'react-router-dom'
import { certificate, user } from '../sampleData'

// Certificate: what you need, and the certificate itself
export default function Certificate() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <div className="flex items-center gap-1">
        <Link to="/build" aria-label="Back" className="-ml-2.5 flex size-11 items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <h1 className="font-heading text-2xl font-bold">Your certificate</h1>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-3 p-5.5">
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
          <p className="eyebrow mt-3">Certificate of completion</p>
          <p className="font-heading text-[40px] leading-tight font-bold tracking-tight">{user.name}</p>
          <p className="text-lg leading-normal text-muted">has completed the <b className="text-ink">{user.track}</b> track and built 3 portfolio projects.</p>
          <div className="mt-3 flex justify-between text-base text-muted">
            <span>{certificate.date || '[Date]'}</span>
            <span>ID: {certificate.id || '[Certificate ID]'}</span>
          </div>
        </div>
        <div className="h-3 bg-accent" />
      </section>

      <section className="card p-4.5">
        <h2 className="mb-3 text-lg font-semibold">How you earned it</h2>
        <ul className="flex flex-col gap-3">
          {certificate.rules.map((r) => (
            <li key={r.label} className="flex items-center gap-3 text-lg">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#1E3A8A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              <span className="flex-1">{r.label}</span>
              <span className="text-muted">{r.need}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-base leading-normal text-muted">Anyone can check this certificate is real with its ID on the Skillstair verify page.</p>
      <button type="button" onClick={() => window.print()} className="btn-blue h-13">Download PDF</button>
      <Link to="/portfolio" className="btn-outline">Add to my portfolio</Link>
    </div>
  )
}
