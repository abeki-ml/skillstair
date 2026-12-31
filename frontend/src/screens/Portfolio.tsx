import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronDown, Download } from 'lucide-react'
import { hot, send, useGet, type Row } from '../api'
import { Avatar, LoadError, Logo } from './Welcome'
import type { Cv } from './CV'

// Portfolio. /portfolio is mine (with the public switch). /p/their-name (and the older /portfolio/ID) is the public website.
// The details a learner types are edited in PortfolioForm.tsx (/portfolio/edit).
export default function Portfolio() {
  const { id, slug } = useParams()
  if (id || slug) return <Public path={slug ? `/api/p/${slug}` : `/api/portfolio/${id}`} />
  return <Mine />
}

// A grey shape of the page while it loads
function Loading() {
  return <div className="m-5 flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
}

// Somebody's public website
function Public({ path }: { path: string }) {
  const { data: page, error, reload } = useGet(path)
  const name: string = page?.name ?? ''
  useEffect(() => {
    if (!name) return
    const before = document.title
    document.title = `${name} | Portfolio`
    return () => {
      document.title = before
    }
  }, [name])
  if (error) return <div className="page-narrow p-5"><LoadError text={error} retry={reload} /><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!page) return <Loading />
  return (
    <>
      <Site page={page} link={window.location.href.split(/[?#]/)[0]} />
      <footer className="flex flex-wrap items-center justify-center gap-x-4 border-t border-line px-5 py-6 text-sm text-muted">
        <Link to="/" aria-label="Skillstair home" className="flex min-h-11 items-center"><Logo /></Link>
        <Link to="/signup" className="link">Start learning free</Link>
      </footer>
    </>
  )
}

// Is this a web address that may be a link?
const isWeb = (value: string) => value.startsWith('https://')

// A web address without "https://" and the last "/", for reading
const short = (value: string) => value.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')

// The WhatsApp link of a number. A number typed the Nigerian way (starting with 0) gets the country code 234.
function whatsappLink(number: string) {
  const digits = number.replace(/\D/g, '')
  return `https://wa.me/${digits.startsWith('00') ? digits.slice(2) : digits.startsWith('0') ? `234${digits.slice(1)}` : digits}`
}

// Joins the parts that are not empty
const join = (parts: string[], mark: string) => parts.filter(Boolean).join(mark)

// The CV made from what the public page shows, and nothing else
function cvOf(page: Row, link: string): Cv {
  const years = (entry: Row) => join([entry.start, entry.end], ' to ')
  const certificate = page.certificate_id
    ? [{ name: `${page.track} certificate`.trim(), issuer: 'Skillstair', year: '', link: `${window.location.origin}/verify/${page.certificate_id}` }]
    : []
  return {
    contact: { name: page.name, email: page.email, phone: page.phone, location: page.city, linkedin: page.linkedin, github: page.github, portfolio: link },
    summary: join([page.headline, page.story], '\n'),
    nysc: '',
    filled: [],
    education: page.education,
    experience: page.experience,
    projects: page.projects.map((p: Row) => ({
      title: p.title, tools: p.tools, result: p.result, link: p.code_link || p.live_link,
      details: join([p.problem, p.data, p.method], '\n') || p.brief,
    })),
    skills: page.skills.map((name: string) => ({ name })),
    certificates: [...certificate, ...page.certificates],
    awards: page.awards,
    leadership: page.volunteering.map((v: Row) => ({ role: v.role, organisation: join([v.organisation, years(v)], ', '), details: v.details })),
    languages: page.languages,
    links: [...page.links, ...(page.whatsapp ? [{ label: 'WhatsApp', address: page.whatsapp }] : [])],
  }
}

// One part of the website: its name on the left (laptop) or on top (phone)
function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-16 gap-4 border-t border-line py-10 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10 lg:py-14">
      <h2 id={`${id}-title`} className="h2">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

// One project: the picture and the main line are always there, the rest opens
function ProjectEntry({ project }: { project: Row }) {
  const facts = ([['The brief', project.brief], ['Problem', project.problem], ['Data', project.data], ['Method', project.method], ['Result', project.result], ['Work handed in', project.work]] as const)
    .filter(([, value]) => value)
  const links = ([['View code', project.code_link], ['Open live version', project.live_link]] as const).filter(([, value]) => value)
  const line = project.result || project.problem || project.brief
  return (
    <li className={`grid overflow-hidden rounded-3xl border border-line bg-card ${project.screenshot ? 'md:grid-cols-[2fr_3fr] md:items-start' : ''}`}>
      {project.screenshot && <img src={project.screenshot} alt={`Screenshot of ${project.title || 'this project'}`} loading="lazy" decoding="async" className="aspect-video w-full bg-pale object-cover md:h-full" />}
      <div className="flex min-w-0 flex-col items-start gap-2 p-5 lg:p-6">
        <h3 className="h3">{project.title || 'Project'}</h3>
        {project.reviewed && <p className="rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent-text">Reviewed by Skillstair{project.capstone && ' · Capstone'}</p>}
        {line && <p className="line-clamp-3 text-muted">{line}</p>}
        {project.tools && <p className="text-sm text-muted">{project.tools}</p>}
        {(facts.length > 0 || links.length > 0) && (
          <details className="group w-full">
            <summary className="link cursor-pointer list-none gap-1 [&::-webkit-details-marker]:hidden">
              Project details<span className="sr-only"> of {project.title}</span><ChevronDown size={18} aria-hidden="true" className="group-open:rotate-180" />
            </summary>
            <dl className="flex flex-col gap-3 border-t border-line pt-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm font-semibold">{label}</dt>
                  <dd className="whitespace-pre-line text-muted">{isWeb(value) ? <a href={value} target="_blank" rel="noreferrer nofollow" className="link break-all">{short(value)}</a> : value}</dd>
                </div>
              ))}
            </dl>
            {links.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-x-5">
                {links.map(([label, value]) => <a key={label} href={value} target="_blank" rel="noreferrer nofollow" className="link">{label}</a>)}
              </p>
            )}
          </details>
        )}
      </div>
    </li>
  )
}

// Entries with a title, a quiet line and some words (experience, education, awards...)
function Entries({ items }: { items: { title: string; meta: string; text: string; href?: string }[] }) {
  return (
    <ul className="flex flex-col gap-6">
      {items.map((item, at) => (
        <li key={at} className="flex flex-col gap-1">
          {item.title && <h3 className="font-semibold">{item.title}</h3>}
          {item.meta && <p className="text-sm text-muted">{item.meta}</p>}
          {item.text && <p className="max-w-[65ch] whitespace-pre-line text-muted">{item.text}</p>}
          {item.href && <a href={item.href} target="_blank" rel="noreferrer nofollow" className="link w-fit text-sm">Check this certificate</a>}
        </li>
      ))}
    </ul>
  )
}

// The website itself: the public page, and the preview inside the builder. "link" = its public address.
export function Site({ page, link, preview }: { page: Row; link: string; preview?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const years = (e: Row) => join([e.start, e.end], ' to ')
  const work = (list: Row[]) => list.map((e) => ({ title: e.role || e.organisation, meta: join([e.role ? e.organisation : '', years(e)], ' · '), text: e.details }))
  const experience = work(page.experience)
  const volunteering = work(page.volunteering)
  const education = page.education.map((e: Row) => ({ title: join([e.qualification, e.course], ', ') || e.school, meta: join([e.qualification || e.course ? e.school : '', years(e)], ' · '), text: e.details }))
  const certificates = [
    ...(page.certificate_id ? [{ title: `${page.track} certificate`.trim(), meta: `Skillstair · ${page.certificate_id}`, text: '', href: `/verify/${page.certificate_id}` }] : []),
    ...page.certificates.map((c: Row) => ({ title: c.name, meta: join([c.issuer, c.year], ' · '), text: '', href: c.link })),
    ...page.awards.map((a: Row) => ({ title: a.title, meta: join(['Award', a.year], ' · '), text: a.details })),
  ]
  const contacts = [
    { label: 'Email', value: page.email, href: `mailto:${page.email}` },
    { label: 'Phone', value: page.phone, href: `tel:${page.phone.replace(/[^\d+]/g, '')}` },
    { label: 'WhatsApp', value: page.whatsapp, href: whatsappLink(page.whatsapp) },
    { label: 'LinkedIn', value: short(page.linkedin), href: page.linkedin },
    { label: 'GitHub', value: short(page.github), href: page.github },
    ...page.links.filter((l: Row) => l.address).map((l: Row) => ({ label: l.label || 'Website', value: short(l.address), href: l.address })),
  ].filter((c) => c.value)
  const languages = page.languages.map((l: Row) => join([l.name, l.level], ': '))
  const about = Boolean(page.story)
  const skills = page.skills.length > 0 || languages.length > 0
  const background = experience.length + volunteering.length + education.length > 0
  const menu = [
    { id: 'about', label: 'About', show: about },
    { id: 'projects', label: 'Projects', show: page.projects.length > 0 },
    { id: 'skills', label: 'Skills', show: skills },
    { id: 'experience', label: experience.length + volunteering.length > 0 ? 'Experience' : 'Education', show: background },
    { id: 'certificates', label: 'Certificates', show: certificates.length > 0 },
    { id: 'contact', label: 'Contact', show: contacts.length > 0 },
  ].filter((item) => item.show)
  const wanted = join([page.role_wanted, page.work_types.join(', ')], ' · ')

  // Makes the CV PDF from this page's words. The PDF code only loads now.
  async function downloadCv() {
    setBusy(true)
    setProblem('')
    try {
      const { downloadPdf } = await import('./CV')
      await downloadPdf(cvOf(page, link), 'classic')
    } catch {
      setProblem("We couldn't make the PDF. Check your internet and try again.")
    }
    setBusy(false)
  }

  return (
    <div className="[overflow-wrap:anywhere]">
      <header className="mx-auto flex w-full max-w-5xl flex-col-reverse items-start gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between lg:py-20">
        <div className="flex min-w-0 flex-col items-start gap-3">
          <h1 className="display">{page.name}</h1>
          <p className="lead">{page.headline || (page.track && `${page.track} learner`)}</p>
          {page.city && <p className="text-muted">{page.city}</p>}
          {wanted && <p><span className="font-semibold">Open to work:</span> <span className="text-muted">{wanted}</span></p>}
          <div className="mt-3 flex w-full flex-col gap-3 sm:flex-row">
            {contacts.length > 0 && <a href="#contact" className="btn-main sm:w-auto sm:px-8">Contact me</a>}
            <button type="button" onClick={downloadCv} disabled={busy} className={`${contacts.length > 0 ? 'btn-outline' : 'btn-main'} sm:w-auto sm:px-6`}>
              <Download size={18} aria-hidden="true" />{busy ? 'Making your PDF...' : 'Download CV'}
            </button>
          </div>
          {problem && <p role="alert" className="text-sm font-semibold text-danger-text">{problem}</p>}
        </div>
        <span className="shrink-0 sm:hidden"><Avatar name={page.name} url={page.avatar_url} size={96} /></span>
        <span className="hidden shrink-0 sm:block"><Avatar name={page.name} url={page.avatar_url} size={176} /></span>
      </header>

      {menu.length > 1 && (
        <nav aria-label="Sections" className={`border-t border-line bg-page ${preview ? '' : 'sticky top-0 z-10 border-b'}`}>
          <ul className="mx-auto flex w-full max-w-5xl overflow-x-auto px-2">
            {menu.map((item) => (
              <li key={item.id}><a href={`#${item.id}`} className="flex min-h-12 items-center px-3 text-sm font-semibold whitespace-nowrap text-muted hover:text-ink">{item.label}</a></li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mx-auto w-full max-w-5xl px-5">
        {about && <Part id="about" title="About"><p className="max-w-[65ch] text-lg leading-relaxed whitespace-pre-line">{page.story}</p></Part>}
        {page.projects.length > 0 && (
          <Part id="projects" title="Projects">
            <ul className="flex flex-col gap-5">{page.projects.map((project: Row, at: number) => <ProjectEntry key={at} project={project} />)}</ul>
          </Part>
        )}
        {skills && (
          <Part id="skills" title="Skills">
            <ul className="flex flex-wrap gap-2">
              {page.skills.map((skill: string) => <li key={skill} className="rounded-full border border-line-dark px-3 py-1.5 text-sm">{skill}</li>)}
            </ul>
            {languages.length > 0 && <p className={page.skills.length > 0 ? 'mt-4 text-muted' : 'text-muted'}><span className="font-semibold text-ink">Languages:</span> {languages.join(', ')}</p>}
          </Part>
        )}
        {background && (
          <Part id="experience" title={experience.length + volunteering.length > 0 ? (education.length > 0 ? 'Experience and education' : 'Experience') : 'Education'}>
            <div className="flex flex-col gap-10">
              {experience.length > 0 && <Entries items={experience} />}
              {([['Volunteering', volunteering], ['Education', education]] as const).filter(([, items]) => items.length > 0).map(([label, items]) => (
                <div key={label} className="flex flex-col gap-4">
                  <p className="eyebrow">{label}</p>
                  <Entries items={items} />
                </div>
              ))}
            </div>
          </Part>
        )}
        {certificates.length > 0 && <Part id="certificates" title="Certificates"><Entries items={certificates} /></Part>}
        {contacts.length > 0 && (
          <Part id="contact" title="Contact">
            <ul className="flex flex-col divide-y divide-line">
              {contacts.map((c, at) => (
                <li key={at} className="flex flex-col py-2 first:pt-0 sm:flex-row sm:items-center sm:gap-6">
                  <span className="w-28 shrink-0 text-sm text-muted">{c.label}</span>
                  <a href={c.href} target="_blank" rel="noreferrer nofollow" className="link min-w-0 break-all">{c.value}</a>
                </li>
              ))}
            </ul>
          </Part>
        )}
      </div>
    </div>
  )
}

// My own portfolio: what Skillstair filled in, and the public link
function Mine() {
  const { data: page, error, reload } = useGet('/api/portfolio')
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState(false)

  if (error) return <div className="page-narrow p-5"><LoadError text={error} retry={reload} /><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!page) return <Loading />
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

  // Opens the phone's share sheet; where there is none, copies the link
  async function share() {
    if (!navigator.share) return copy()
    await navigator.share({ url: link }).catch(() => undefined)
  }

  const empty = page.skills.length === 0 && page.projects.length === 0
  const section = 'flex flex-col gap-3 border-t border-line pt-5'

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 print:max-w-none print:gap-4">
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
          <p className={`${section} text-muted`}>Finish a module and your first skill shows up here. Reviewed projects show up too.</p>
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
        <Link to="/portfolio/edit" {...hot('/portfolio/edit')} className="btn-main sm:w-auto sm:px-8">{page.published ? 'Edit portfolio' : 'Create portfolio'}</Link>
        <Link to="/cv" {...hot('/cv')} className="btn-outline sm:w-auto sm:px-8">Build your CV</Link>
        <button type="button" onClick={() => window.print()} className="btn-outline sm:w-auto sm:px-8">Save portfolio as PDF</button>
        {empty && <Link to="/learn" className="btn-outline sm:w-auto sm:px-8">Continue learning</Link>}
      </div>

      <section className="flex flex-col gap-3 border-t border-line pt-5 print:hidden" aria-label="Public link">
          {page.taken_down && <p role="alert" className="text-sm font-semibold text-danger-text">An admin took your portfolio down, so nobody can see it. Open "Edit portfolio" to read why.</p>}
          <div>
            <h2 className="h3">{page.public ? 'Your portfolio is public' : 'Your portfolio is private'}</h2>
            <p className="text-muted [overflow-wrap:anywhere]">{page.public ? `Anyone with this link can see it: ${link}` : 'Only you can see it. Turn on the public link to share it with employers.'}</p>
          </div>
          {problem && <p role="alert" className="text-sm font-semibold text-danger-text [overflow-wrap:anywhere]">{problem}</p>}
          <div className="flex flex-col gap-3 sm:flex-row">
            {page.public && <button type="button" onClick={copy} className="btn-outline sm:w-auto sm:px-6"><span role="status">{copied ? 'Link copied' : 'Copy link'}</span></button>}
            {page.public && <button type="button" onClick={share} className="btn-outline sm:w-auto sm:px-6">Share</button>}
            {page.public && !page.taken_down && <Link to={link.slice(window.location.origin.length)} className="btn-outline sm:w-auto sm:px-6">View</Link>}
            <button type="button" onClick={toggle} className="btn-outline sm:w-auto sm:px-6">{page.public ? 'Make it private' : 'Turn on public link'}</button>
          </div>
      </section>
    </div>
  )
}
