import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { hot, send, useGet, type Row } from '../api'
import { Avatar, LoadError, Logo } from './Welcome'

// Portfolio. /portfolio is mine (with the public switch). /p/their-name (and the older /portfolio/ID) is the public page.
// The details a learner types are edited in PortfolioForm.tsx (/portfolio/edit).
export default function Portfolio() {
  const { id, slug } = useParams()
  const shared = Boolean(id || slug) // somebody else's view
  const { data: page, error, reload } = useGet(slug ? `/api/p/${slug}` : id ? `/api/portfolio/${id}` : '/api/portfolio')
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState(false)

  if (error) return <div className="page-narrow p-5"><LoadError text={error} retry={reload} /><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!page) return <div className="flex flex-col gap-3 m-5" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
  const link = `${window.location.origin}${page.slug ? `/p/${page.slug}` : `/portfolio/${page.id}`}`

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

  // Copies the public link (says so, or says how to copy it by hand)
  async function copy() {
    setProblem('')
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setProblem(`We couldn't copy it. Copy this link: ${link}`)
    }
  }

  const empty = page.skills.length === 0 && page.projects.length === 0
  const section = 'flex flex-col gap-3 border-t border-line pt-5'

  return (
    <div className={`mx-auto flex w-full max-w-3xl flex-col gap-6 print:max-w-none print:gap-4 ${shared ? 'p-5 lg:py-10' : ''}`}>
      {shared && <Link to="/" aria-label="Skillstair home" className="flex min-h-11 w-fit items-center print:hidden"><Logo /></Link>}

      {/* This part is also what "Save portfolio as PDF" prints. The CV is its own page (CV.tsx). */}
      <article className="card flex flex-col gap-5 lg:p-10 print:border-0 print:p-0">
        <header className="flex items-center gap-4">
          <Avatar name={page.name} url={page.avatar_url} size={72} />
          <div className="min-w-0">
            <h1 className="h1 [overflow-wrap:anywhere]">{page.name}</h1>
            <p className="text-muted">{page.track} learner</p>
          </div>
        </header>
        {page.certificate_id && (
          <p>Skillstair certificate <Link to={`/verify/${page.certificate_id}`} className="font-semibold text-link underline">{page.certificate_id}</Link></p>
        )}
        {empty ? (
          <p className={`${section} text-muted`}>{shared ? 'No finished work to show yet.' : 'Finish a module and your first skill shows up here. Reviewed projects show up too.'}</p>
        ) : (
          <>
            {page.skills.length > 0 && (
              <section className={section}>
                <h2 className="h3">Skills</h2>
                <ul className="flex flex-wrap gap-2">
                  {page.skills.map((skill: string) => <li key={skill} className="rounded-full border border-line px-3 py-1.5 text-sm">{skill}</li>)}
                </ul>
              </section>
            )}
            {page.projects.length > 0 && (
              <section className={section}>
                <h2 className="h3">Projects</h2>
                <ul className="flex flex-col gap-4">
                  {page.projects.map((project: Row) => (
                    <li key={project.title} className="break-inside-avoid">
                      <p className="font-semibold">{project.title}{project.capstone && ' (capstone)'}</p>
                      <p className="text-muted">{project.brief}</p>
                      {project.submission && <p className="mt-1 text-sm break-words">Work: {project.submission}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        <p className="hidden text-sm text-muted print:block">{page.public ? link : 'Made with Skillstair'}</p>
      </article>

      <div className="flex flex-col gap-3 sm:flex-row print:hidden">
        {!shared && <Link to="/cv" {...hot('/cv')} className="btn-main sm:w-auto sm:px-8">Build your CV</Link>}
        {!shared && <Link to="/portfolio/edit" {...hot('/portfolio/edit')} className="btn-outline sm:w-auto sm:px-8">Edit details</Link>}
        <button type="button" onClick={() => window.print()} className={`${shared ? 'btn-main' : 'btn-outline'} sm:w-auto sm:px-8`}>Save portfolio as PDF</button>
        {!shared && empty && <Link to="/learn" className="btn-outline sm:w-auto sm:px-8">Continue learning</Link>}
      </div>

      {!shared && (
        <section className="flex flex-col gap-3 border-t border-line pt-5 print:hidden" aria-label="Public link">
          {page.taken_down && <p role="alert" className="text-sm font-semibold text-danger-text">An admin took your portfolio down, so nobody can see it. Open "Edit details" to read why.</p>}
          <div>
            <h2 className="h3">{page.public ? 'Your portfolio is public' : 'Your portfolio is private'}</h2>
            <p className="text-muted [overflow-wrap:anywhere]">{page.public ? `Anyone with this link can see it: ${link}` : 'Only you can see it. Turn on the public link to share it with employers.'}</p>
          </div>
          {problem && <p role="alert" className="text-sm font-semibold text-danger-text [overflow-wrap:anywhere]">{problem}</p>}
          <div className="flex flex-col gap-3 sm:flex-row">
            {page.public && <button type="button" onClick={copy} className="btn-outline sm:w-auto sm:px-6"><span role="status">{copied ? 'Link copied' : 'Copy link'}</span></button>}
            <button type="button" onClick={toggle} className="btn-outline sm:w-auto sm:px-6">{page.public ? 'Make it private' : 'Turn on public link'}</button>
          </div>
        </section>
      )}
      {shared && <p className="text-center text-sm text-muted print:hidden">Made with Skillstair. <Link to="/signup" className="font-semibold text-link underline">Start learning free</Link></p>}
    </div>
  )
}
