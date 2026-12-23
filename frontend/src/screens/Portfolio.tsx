import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'

// Portfolio + CV. /portfolio is mine (with the public switch). /portfolio/ID is the public page.
export default function Portfolio() {
  const { id } = useParams()
  const { data: page, error, reload } = useGet(id ? `/api/portfolio/${id}` : '/api/portfolio')
  const [problem, setProblem] = useState('')

  if (error) return <p role="alert" className="m-5 rounded-xl bg-accent-tint p-4 text-accent-text">{error}</p>
  if (!page) return <p className="m-5 text-muted">Loading...</p>
  const link = `${window.location.origin}/portfolio/${page.id}`

  // Turns the public link on or off
  async function toggle() {
    try {
      setProblem('')
      await send('PUT', '/api/me', { portfolio_public: !page?.public })
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  return (
    <div className={`mx-auto grid w-full max-w-270 gap-4 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-6 ${id ? 'p-5 lg:py-12' : ''}`}>
      <div className="flex flex-col gap-4 lg:sticky lg:top-10 lg:gap-6">
        <section className="card flex flex-col items-start gap-3">
          <div className="flex size-20 items-center justify-center rounded-full bg-sky font-heading text-3xl font-extrabold text-link" aria-hidden="true">{page.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <h1 className="heading">{page.name}</h1>
            <p className="mt-1 text-lg text-muted">{page.track} learner</p>
          </div>
          {page.certificate_id && <span className="rounded-full bg-accent-tint px-3.5 py-2 text-base font-semibold text-accent-text">Skillstair certified · ID {page.certificate_id}</span>}
          <button type="button" onClick={() => window.print()} className="btn-blue mt-1 print:hidden">Download CV</button>
        </section>

        {!id && (
          <section className="card flex flex-col gap-2 print:hidden">
            <p className="font-semibold">{page.public ? 'Your portfolio is public' : 'Your portfolio is private'}</p>
            <p className="text-sm [overflow-wrap:anywhere] text-muted">{page.public ? `Anyone with this link can see it: ${link}` : 'Only you can see it. Turn it on to share a link with employers.'}</p>
            {problem && <p role="alert" className="text-sm font-semibold text-accent-text">{problem}</p>}
            <button type="button" onClick={toggle} className="btn-outline min-h-11">{page.public ? 'Make it private' : 'Turn on public link'}</button>
          </section>
        )}
      </div>

      <div className="flex flex-col gap-4 lg:gap-6">
        {!id && page.skills.length === 0 && page.projects.length === 0 && (
          <div className="card flex flex-col items-center gap-3 py-8 text-center print:hidden">
            <img src="/illustrations/empty-progress.svg" alt="" width="240" height="160" loading="lazy" className="h-32 w-auto" />
            <p className="max-w-sm text-base text-muted">Your portfolio is waiting for its first step. Finish a module and your first skill appears here.</p>
            <Link to="/learn" className="btn-orange w-auto px-6">Continue learning</Link>
          </div>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-bold">Skills</h2>
          {page.skills.length === 0 ? <p className="text-muted">Skills appear here when you finish a whole module.</p> : (
            <ul className="flex flex-wrap gap-2.5">
              {page.skills.map((s: string) => <li key={s} className="rounded-full border border-line bg-card px-4 py-2 text-base">{s}</li>)}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-bold">Projects</h2>
          {page.projects.length === 0 ? <p className="text-muted">Finished and reviewed projects appear here.</p> : (
            <ul className="flex flex-col gap-3">
              {page.projects.map((p: Row) => (
                <li key={p.title} className="card">
                  <p className="eyebrow">{p.capstone ? 'Capstone project' : 'Project'}</p>
                  <p className="font-heading text-lg font-bold">{p.title}</p>
                  <p className="mt-1 text-base text-muted">{p.brief}</p>
                  {p.submission && <p className="mt-2 text-sm break-words">Work: {p.submission}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="text-center text-[15px] text-muted">Portfolio made with Skillstair</p>
      </div>
    </div>
  )
}
