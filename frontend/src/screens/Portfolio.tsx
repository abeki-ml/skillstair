import { useEffect, useRef, useState } from 'react'
import { Link, useNavigationType, useParams } from 'react-router-dom'
import { get, hot, isNetworkProblem, send, useGet, type Row } from '../api'
import { Avatar, LoadError } from './Welcome'
import type { Cv } from './CV'

// Portfolio. /portfolio is mine (with the public switch). /p/their-name (and the older /portfolio/ID) is the learner's own website:
// Home, Projects, one page per project, About and Contact. It carries the learner's name only, no Skillstair branding.
// The details a learner types are edited in PortfolioForm.tsx (/portfolio/edit).
export default function Portfolio() {
  const { id, slug } = useParams()
  if (slug) return <Public key={slug} path={`/api/p/${slug}`} />
  if (id) return <Public key={id} path={`/api/portfolio/${id}`} />
  return <Mine />
}

// A grey shape of the page while it loads
function Loading() {
  return <div className="m-5 flex flex-col gap-3" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
}

// The grey shape of somebody's website while it loads: the name bar, the headline and two project rows
export function SiteLoading() {
  return (
    <div className="site" role="status" aria-label="Loading">
      <div className="border-b border-line"><div className="site-wrap flex h-18 items-center"><div className="h-5 w-40 skeleton" /></div></div>
      <div className="site-wrap flex flex-col gap-4 py-14 lg:py-24">
        <div className="h-10 w-4/5 max-w-xl skeleton lg:h-14" />
        <div className="h-5 w-3/5 max-w-md skeleton" />
        <div className="mt-10 flex flex-col gap-8">
          {[0, 1].map((row) => <div key={row} className="grid gap-4 sm:grid-cols-2 sm:gap-10"><div className="aspect-[4/3] skeleton" /><div className="h-24 self-center skeleton" /></div>)}
        </div>
      </div>
    </div>
  )
}

// What the backend says when a portfolio is private, taken down or was never there
const NOT_HERE = "This portfolio is private, or it isn't here."

// The year in the footer
const YEAR = new Date().getFullYear()

// Picture links from the backend work for one hour, so an answer is replaced before then
const PICTURES_LAST_MS = 50 * 60 * 1000

// Somebody's public website. The backend is asked again on every page, so a portfolio made private closes at the next click.
function Public({ path }: { path: string }) {
  const rest = useParams()['*']
  const [shown, setShown] = useState<{ page?: Row; at?: number; error?: string }>({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stopped = false
    get(path)
      .then((fresh: Row) => {
        // The first answer is kept while moving around, so pictures are not downloaded again
        if (!stopped) setShown((old) => (old.page && Date.now() - old.at! < PICTURES_LAST_MS ? old : { page: fresh, at: Date.now() }))
      })
      .catch((err: Error) => {
        // No internet: keep what is on the screen. Anything else (private, taken down): remove it.
        if (!stopped) setShown((old) => (old.page && isNetworkProblem(err) ? old : { error: err.message }))
      })
    return () => {
      stopped = true
    }
  }, [path, rest, attempt])

  if (shown.error === NOT_HERE) {
    return (
      <main className="site site-wrap flex min-h-dvh flex-col items-start justify-center py-16">
        <h1 className="site-title">Page not found</h1>
        <p className="site-lead mt-4">This portfolio is private, or the link is wrong. Check the address, or ask the person who sent it.</p>
      </main>
    )
  }
  if (shown.error) return <div className="page-narrow p-5"><LoadError text={shown.error} retry={() => setAttempt(attempt + 1)} /></div>
  if (!shown.page) return <SiteLoading />
  return <Site page={shown.page} />
}

// The browser tab shows the learner's name and initials. Both are put back when the visitor leaves the website.
function useOwnTab(title: string, name: string) {
  useEffect(() => {
    if (!title) return
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])
  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!icon || !name) return
    const before = icon.href
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0B1533"/><text x="32" y="43" font-family="sans-serif" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">${initials.replace(/[<>&]/g, '')}</text></svg>`
    icon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`
    return () => {
      icon.href = before
    }
  }, [name])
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

// One titled part of a page: a line above, the heading on the left (on a laptop) and the words on the right
function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-line py-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12 lg:py-16">
      <h2 className="site-h2">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

// A link to another page of the website. Inside the builder's preview it only switches the preview.
function To({ to, go, className, label, current, children }: { to: string; go: Go; className?: string; label?: string; current?: boolean; children: React.ReactNode }) {
  const mark = current ? 'page' : undefined
  if (go.preview) return <button type="button" onClick={() => go.preview!(to)} className={className} aria-label={label} aria-current={mark}>{children}</button>
  return <Link to={to ? `${go.base}/${to}` : go.base} className={className} aria-label={label} aria-current={mark}>{children}</Link>
}
type Go = { base: string; preview?: (to: string) => void }

// Projects as large rows: the picture, then the title, one line about the result and the tools. With no picture, the words take the row.
function ProjectRows({ projects, go }: { projects: Row[]; go: Go }) {
  return (
    <ul>
      {projects.map((project) => {
        const line = project.result || project.problem || project.brief
        const picture = project.screenshot
        return (
          <li key={project.key} className="border-t border-line">
            <To to={`projects/${project.key}`} go={go} className={`group grid w-full cursor-pointer gap-5 py-8 text-left lg:py-10 ${picture ? 'sm:grid-cols-2 sm:items-center sm:gap-10' : 'lg:grid-cols-2 lg:gap-10'}`}>
              {picture && (
                <span className="block overflow-hidden rounded-lg border border-line bg-pale">
                  <img src={picture} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.03] motion-safe:group-focus-visible:scale-[1.03]" />
                </span>
              )}
              <span className={picture ? 'flex min-w-0 flex-col gap-3' : 'contents'}>
                <span className="site-row-title group-hover:text-link group-focus-visible:text-link">{project.title || 'Project'}</span>
                <span className="flex min-w-0 flex-col gap-3">
                  {line && <span className="line-clamp-2 max-w-[55ch] text-muted">{line}</span>}
                  {project.tools && <span className="text-sm text-muted">{project.tools}</span>}
                </span>
              </span>
            </To>
          </li>
        )
      })}
    </ul>
  )
}

// The page of one project: the title, the picture, the facts, and a link to the next one
function ProjectPage({ project, next, go }: { project: Row; next: Row; go: Go }) {
  const facts = ([['The brief', project.brief], ['Problem', project.problem], ['Data', project.data], ['Method', project.method], ['Result', project.result], ['Tools', project.tools], ['Work', project.work]] as const)
    .filter(([, value]) => value)
  const links = ([['View code', project.code_link], ['Open live version', project.live_link]] as const).filter(([, value]) => value)
  return (
    <article>
      <div className="flex flex-col items-start gap-6 py-10 lg:py-16">
        <To to="projects" go={go} className="link cursor-pointer text-sm underline-offset-4 hover:underline">All projects</To>
        <h1 className="site-title">{project.title || 'Project'}</h1>
        {links.length > 0 && (
          <p className="flex w-full flex-col gap-3 sm:flex-row">
            {links.map(([label, value], at) => <a key={label} href={value} target="_blank" rel="noreferrer nofollow" className={`${at === 0 ? 'btn-main' : 'btn-outline'} sm:w-auto sm:px-7`}>{label}</a>)}
          </p>
        )}
      </div>
      {project.screenshot && <img src={project.screenshot} alt={`Picture of ${project.title || 'this project'}`} className="mb-10 max-h-[36rem] w-full rounded-lg border border-line bg-pale object-contain lg:mb-16" />}
      {facts.length > 0 && (
        <dl>
          {facts.map(([label, value]) => (
            <div key={label} className="grid gap-3 border-t border-line py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12 lg:py-10">
              <dt className="site-h2">{label}</dt>
              <dd className="max-w-[65ch] whitespace-pre-line">{isWeb(value) ? <a href={value} target="_blank" rel="noreferrer nofollow" className="link break-all underline underline-offset-4">{short(value)}</a> : value}</dd>
            </div>
          ))}
        </dl>
      )}
      {next.key !== project.key && (
        <To to={`projects/${next.key}`} go={go} className="group flex w-full cursor-pointer flex-col items-start gap-2 border-t border-line py-10 text-left lg:py-14">
          <span className="text-sm text-muted">Next project</span>
          <span className="site-row-title group-hover:text-link group-focus-visible:text-link">{next.title || 'Project'}</span>
        </To>
      )}
    </article>
  )
}

// Entries with a title, a quiet line and some words (experience, education, awards...)
function Entries({ items }: { items: { title: string; meta: string; text: string; href?: string }[] }) {
  return (
    <ul className="flex flex-col gap-8">
      {items.map((item, at) => (
        <li key={at} className="flex flex-col gap-1">
          {item.title && <h3 className="text-lg font-semibold">{item.title}</h3>}
          {item.meta && <p className="text-sm text-muted">{item.meta}</p>}
          {item.text && <p className="mt-2 max-w-[65ch] whitespace-pre-line text-muted">{item.text}</p>}
          {item.href && <a href={item.href} target="_blank" rel="noreferrer nofollow" className="link w-fit text-sm underline underline-offset-4">View certificate<span className="sr-only">: {item.title}</span></a>}
        </li>
      ))}
    </ul>
  )
}

// A list of ways to get in touch
function Contacts({ items }: { items: { label: string; value: string; href: string }[] }) {
  return (
    <ul className="-mt-2">
      {items.map((c, at) => (
        <li key={at} className="flex flex-col border-b border-line py-2 last:border-b-0 sm:flex-row sm:items-center sm:gap-6">
          <span className="w-28 shrink-0 text-sm text-muted">{c.label}</span>
          <a href={c.href} target="_blank" rel="noreferrer nofollow" className="inline-flex min-h-11 min-w-0 items-center text-lg break-all underline-offset-4 hover:text-link hover:underline">{c.value}</a>
        </li>
      ))}
    </ul>
  )
}

// The website itself: the public pages, and the preview inside the builder (which passes its "link", the public address).
// The page shown comes from the address (in the preview, from its own menu).
export function Site({ page, link, preview }: { page: Row; link?: string; preview?: boolean }) {
  const { slug, id, '*': rest = '' } = useParams()
  const [previewAt, setPreviewAt] = useState('')
  const [open, setOpen] = useState(false) // the menu on phones
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [broken, setBroken] = useState('') // a photo address that failed to load
  const root = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLElement>(null)
  const moved = useRef('')
  const arrival = useNavigationType()

  const base = slug ? `/p/${slug}` : `/portfolio/${id}`
  // In the builder's preview the address stays the same, so a click changes the page here and starts it at the top, like the real website
  function showInPreview(to: string) {
    setPreviewAt(to)
    setOpen(false)
    root.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    main.current?.focus({ preventScroll: true })
  }
  const go: Go = { base, preview: preview ? showInPreview : undefined }
  const at = (preview ? previewAt : rest).replace(/\/+$/, '')
  const [section, key = ''] = at.split('/')

  const years = (e: Row) => join([e.start, e.end], ' to ')
  const work = (list: Row[]) => list.map((e) => ({ title: e.role || e.organisation, meta: join([e.role ? e.organisation : '', years(e)], ' · '), text: e.details }))
  const experience = work(page.experience)
  const volunteering = work(page.volunteering)
  const education = page.education.map((e: Row) => ({ title: join([e.qualification, e.course], ', ') || e.school, meta: join([e.qualification || e.course ? e.school : '', years(e)], ' · '), text: e.details }))
  const certificates = [
    ...(page.certificate_id ? [{ title: `${page.track} certificate`.trim(), meta: `Skillstair · ${page.certificate_id}`, text: '', href: `/verify/${page.certificate_id}` }] : []),
    ...page.certificates.map((c: Row) => ({ title: c.name, meta: join([c.issuer, c.year], ' · '), text: '', href: c.link })),
  ]
  const awards = page.awards.map((a: Row) => ({ title: a.title, meta: a.year, text: a.details }))
  const direct = [
    { label: 'Email', value: page.email, href: `mailto:${page.email}` },
    { label: 'Phone', value: page.phone, href: `tel:${page.phone.replace(/[^\d+]/g, '')}` },
    { label: 'WhatsApp', value: page.whatsapp, href: whatsappLink(page.whatsapp) },
  ].filter((c) => c.value)
  const others = [
    { label: 'LinkedIn', value: short(page.linkedin), href: page.linkedin },
    { label: 'GitHub', value: short(page.github), href: page.github },
    ...page.links.map((l: Row) => ({ label: l.label || 'Website', value: short(l.address), href: l.address })),
  ].filter((c) => c.value)
  const contacts = [...direct, ...others]
  const wanted = join([page.role_wanted, page.work_types.join(', ')], ' · ')
  const languages = page.languages.map((l: Row) => join([l.name, l.level], ': '))
  const projects: Row[] = page.projects
  const hasAbout = Boolean(page.story) || page.skills.length + languages.length + experience.length + volunteering.length + education.length + certificates.length + awards.length > 0
  const hasContact = contacts.length > 0 || Boolean(wanted)

  // A page with nothing on it is not in the menu and cannot be opened
  const menu = [
    { to: '', label: 'Home', show: true },
    { to: 'projects', label: 'Projects', show: projects.length > 0 },
    { to: 'about', label: 'About', show: hasAbout },
    { to: 'contact', label: 'Contact', show: hasContact },
  ].filter((item) => item.show)
  const here = menu.find((item) => item.to === section)
  const found = key ? projects.findIndex((p) => p.key === key) : -1
  const project = section === 'projects' && found >= 0 ? projects[found] : null
  const missing = !here || (key !== '' && !project)

  const title = missing && !preview ? 'Page not found' : project?.title || (section ? here?.label : '')
  useOwnTab(preview ? '' : join([title ?? '', page.name], ' | '), preview ? '' : page.name)

  // A new page starts at the top (Back keeps your place), the phone menu closes, and screen readers are moved to the new page
  useEffect(() => {
    if (preview || moved.current === at) return
    moved.current = at
    setOpen(false)
    if (arrival !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [at, preview, arrival])

  // Makes the CV PDF from this website's words. The PDF code only loads now.
  async function downloadCv() {
    setBusy(true)
    setProblem('')
    try {
      const { downloadPdf } = await import('./CV')
      await downloadPdf(cvOf(page, link ?? `${window.location.origin}${base}`), 'classic')
    } catch {
      setProblem("We couldn't make the PDF. Check your internet and try again.")
    }
    setBusy(false)
  }

  // One menu entry, used by the laptop bar and the phone list
  const entry = (item: { to: string; label: string }) => (
    <li key={item.to}>
      <To to={item.to} go={go} current={item.to === section} className={`flex min-h-11 w-full cursor-pointer items-center px-4 text-sm font-semibold underline-offset-8 ${item.to === section ? 'text-ink underline decoration-brand decoration-2' : 'text-muted hover:text-ink hover:underline'}`}>{item.label}</To>
    </li>
  )
  // The photo is left out when there is none, or when it cannot load
  const photo = page.avatar_url && broken !== page.avatar_url ? page.avatar_url : ''

  return (
    <div ref={root} className={`site flex flex-col [overflow-wrap:anywhere] ${preview ? '' : 'min-h-dvh'}`}>
      <header className={`border-b border-line bg-page sticky z-10 ${preview ? '-top-6 rounded-t-3xl lg:-top-10' : 'top-0 pt-[env(safe-area-inset-top)]'}`}>
        <div className="site-wrap flex min-h-18 items-center justify-between gap-4">
          <To to="" go={go} className="flex min-h-11 min-w-0 cursor-pointer items-center text-left text-lg font-bold tracking-tight hover:text-link">{page.name}</To>
          {menu.length > 1 && (
            <>
              <nav aria-label="Pages" className="-mr-4 hidden shrink-0 sm:block"><ul className="flex">{menu.map(entry)}</ul></nav>
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="-mr-3 flex min-h-11 shrink-0 cursor-pointer items-center px-3 text-sm font-semibold hover:text-link sm:hidden">
                {open ? 'Close' : 'Menu'}
              </button>
            </>
          )}
        </div>
        {open && <nav aria-label="Pages" className="border-t border-line px-1 py-2 sm:hidden"><ul className="flex flex-col">{menu.map(entry)}</ul></nav>}
      </header>

      <main ref={main} tabIndex={-1} className="site-wrap flex-1 outline-none">
        {missing && !preview && (
          <div className="flex flex-col items-start py-20 lg:py-32">
            <h1 className="site-title">Page not found</h1>
            <p className="site-lead mt-4">There is no page at this address. It may have been renamed or removed.</p>
            <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row">
              <To to="" go={go} className="btn-main cursor-pointer sm:w-auto sm:px-7">Go to the home page</To>
              {projects.length > 0 && <To to="projects" go={go} className="btn-outline cursor-pointer sm:w-auto sm:px-7">See the projects</To>}
            </div>
          </div>
        )}

        {(section === '' || (missing && preview)) && (
          <>
            <div className="flex flex-col-reverse items-start gap-8 py-12 sm:flex-row sm:items-center sm:justify-between sm:gap-12 lg:py-24">
              <div className="flex min-w-0 flex-col items-start">
                <h1 className="site-headline">{page.headline || page.name}</h1>
                {page.story && <p className="site-lead mt-5 line-clamp-4 whitespace-pre-line">{page.story}</p>}
                {page.city && <p className="mt-4 text-sm text-muted">{page.city}</p>}
                <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row">
                  {projects.length > 0 && <To to="projects" go={go} className="btn-main cursor-pointer sm:w-auto sm:px-7">View my projects</To>}
                  <button type="button" onClick={downloadCv} disabled={busy} className={`cursor-pointer ${projects.length > 0 ? 'btn-outline' : 'btn-main'} sm:w-auto sm:px-7`}>
                    {busy ? 'Making your PDF...' : 'Download CV'}
                  </button>
                </div>
                {problem && <p role="alert" className="mt-3 text-sm font-semibold text-danger-text">{problem}</p>}
              </div>
              {photo && <img src={photo} alt={`Photo of ${page.name}`} onError={() => setBroken(photo)} className="aspect-[4/5] w-32 shrink-0 rounded-lg bg-pale object-cover sm:w-52 lg:w-72" />}
            </div>
            {projects.length > 0 && (
              <section className="border-t border-line pt-12 lg:pt-16">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
                  <h2 className="site-h2">Projects</h2>
                  {projects.length > 3 && <To to="projects" go={go} className="link cursor-pointer underline-offset-4 hover:underline">All {projects.length} projects</To>}
                </div>
                <ProjectRows projects={projects.slice(0, 3)} go={go} />
              </section>
            )}
            {hasContact && (
              <Part title="Contact">
                {wanted && <p className="mb-6"><span className="font-semibold">Open to work:</span> <span className="text-muted">{wanted}</span></p>}
                <Contacts items={contacts} />
              </Part>
            )}
          </>
        )}

        {!missing && section === 'projects' && (project
          ? <ProjectPage project={project} next={projects[(found + 1) % projects.length]} go={go} />
          : (
            <div className="pt-12 lg:pt-20">
              <h1 className="site-title mb-10 lg:mb-14">Projects</h1>
              <ProjectRows projects={projects} go={go} />
            </div>
          ))}

        {!missing && section === 'about' && (
          <div className="pt-12 lg:pt-20">
            <h1 className="site-title">About me</h1>
            {page.story && <p className="mt-6 mb-12 max-w-[60ch] text-lg leading-relaxed whitespace-pre-line lg:mb-16 lg:text-xl">{page.story}</p>}
            <div className={page.story ? '' : 'mt-10'}>
              {page.skills.length > 0 && (
                <Part title="Skills">
                  <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                    {page.skills.map((skill: string) => <li key={skill}>{skill}</li>)}
                  </ul>
                </Part>
              )}
              {experience.length > 0 && <Part title="Experience"><Entries items={experience} /></Part>}
              {volunteering.length > 0 && <Part title="Volunteering"><Entries items={volunteering} /></Part>}
              {education.length > 0 && <Part title="Education"><Entries items={education} /></Part>}
              {certificates.length > 0 && <Part title="Certificates"><Entries items={certificates} /></Part>}
              {awards.length > 0 && <Part title="Awards"><Entries items={awards} /></Part>}
              {languages.length > 0 && <Part title="Languages"><p>{languages.join(', ')}</p></Part>}
            </div>
          </div>
        )}

        {!missing && section === 'contact' && (
          <div className="pt-12 lg:pt-20">
            <h1 className="site-title">Contact me</h1>
            {wanted && <p className="site-lead mt-5">Open to work: {wanted}</p>}
            <div className="mt-10 lg:mt-14">
              {direct.length > 0 && <Part title="Contact details"><Contacts items={direct} /></Part>}
              {others.length > 0 && <Part title="Other links"><Contacts items={others} /></Part>}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-line"><p className="site-wrap py-8 text-sm text-muted">{page.name} · {YEAR}</p></footer>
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
