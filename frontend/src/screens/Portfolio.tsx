import { useEffect, useRef, useState } from 'react'
import { Link, useNavigationType, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { getShared, hot, isNetworkProblem, send, useGet, type Row } from '../api'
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
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:gap-6" role="status" aria-label="Loading"><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
}

// The grey shape of somebody's website while it loads: the name bar, the big name and some lines of text
export function SiteLoading() {
  return (
    <div className="site" role="status" aria-label="Loading">
      <div className="site-wrap flex h-16 items-center"><div className="h-4 w-40 skeleton" /></div>
      <div className="site-wrap flex flex-col gap-6 pt-10 pb-10 @4xl:pt-16 @4xl:pb-16">
        <div className="h-12 w-4/5 max-w-xl skeleton @4xl:h-18" />
        <div className="h-6 w-3/5 max-w-md skeleton" />
        <div className="h-16 w-full max-w-xl skeleton" />
        <div className="mt-10 h-24 w-full border-t border-line" />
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
    getShared(path)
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
      <main className="site">
        <div className="site-wrap py-10 @4xl:py-16">
          <h1 className="site-title">Page not found</h1>
          <p className="site-text mt-4">This portfolio is private, or the link is wrong. Check the address, or ask the person who sent it.</p>
        </div>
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

// The first one or two sentences of a text, for the places that only introduce it. It never stops in the middle of a word.
function intro(text: string) {
  const sentences = text.split(/\n+/).flatMap((line) => line.match(/.+?(?:[.!?]+(?=\s+\p{Lu})|$)/gu) ?? []).map((sentence) => sentence.trim()).filter(Boolean)
  const two = sentences.slice(0, 2).join(' ')
  const chosen = two.length <= 240 ? two : (sentences[0] ?? '')
  if (chosen.length <= 240) return chosen
  const cut = chosen.slice(0, 240)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : 240).replace(/[\s,;:.]+$/, '')}...`
}

// One full-width band of a page. The bands take turns between white and warm off-white by themselves (see .site-band in index.css).
function Band({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <section className="site-band"><div className={`site-wrap ${className}`}>{children}</div></section>
}

// A band with its heading on the left (on a laptop) and the words on the right. Every page is built from these.
// "big" = a main section of the home page; "kicker" = a small label above the heading.
function Part({ title, kicker, big, children }: { title: string; kicker?: string; big?: boolean; children: React.ReactNode }) {
  return (
    <Band className={`site-grid ${big ? 'py-10 @4xl:py-16' : 'py-10'}`}>
      <div>
        {kicker && <p className="site-label mb-4">{kicker}</p>}
        <h2 className={`site-rule ${big ? 'site-title' : 'site-sub'}`}>{title}</h2>
      </div>
      <div className="min-w-0">{children}</div>
    </Band>
  )
}

// The number of a project: 01, 02, 03 ... (decoration, so screen readers skip it)
function ProjectNumber({ at }: { at: number }) {
  return <span aria-hidden="true" className="site-number">{String(at + 1).padStart(2, '0')}</span>
}

// A title that is a link: its arrow always shows. The arrow stays on the line of the last word (unless that word is very long).
function Arrowed({ text }: { text: string }) {
  const words = text.trim().split(/\s+/)
  const last = words.pop() ?? ''
  return (
    <>
      {words.length > 0 && `${words.join(' ')} `}
      <span className={last.length <= 16 ? 'whitespace-nowrap' : ''}>{last}<ArrowRight aria-hidden="true" className="site-arrow ml-2" /></span>
    </>
  )
}

// A link to another page of the website. Inside the builder's preview it only switches the preview.
function To({ to, go, className, current, children }: { to: string; go: Go; className?: string; current?: boolean; children: React.ReactNode }) {
  const mark = current ? 'page' : undefined
  if (go.preview) return <button type="button" onClick={() => go.preview!(to)} className={`cursor-pointer text-left ${className}`} aria-current={mark}>{children}</button>
  return <Link to={to ? `${go.base}/${to}` : go.base} className={className} aria-current={mark}>{children}</Link>
}
type Go = { base: string; preview?: (to: string) => void }

// Projects as full-width rows with a thin line between them: the words on the left, the picture on the right. With no picture, only the words.
// The whole row is one link.
function ProjectRows({ projects, go, onBroken }: { projects: Row[]; go: Go; onBroken: (picture: string) => void }) {
  return (
    <ul>
      {projects.map((project, at) => {
        const line = intro(project.result || project.problem || project.brief)
        return (
          <li key={project.key} className="border-t border-line first:border-t-0">
            <To to={`projects/${project.key}`} go={go} className="group flex w-full items-center gap-10 py-10">
              <span className={`grid min-w-0 flex-1 gap-6 ${project.screenshot ? '@2xl:grid-cols-2 @2xl:items-center @2xl:gap-10' : ''}`}>
              <span className="flex min-w-0 items-baseline gap-4">
                <ProjectNumber at={at} />
                <span className="flex min-w-0 flex-col gap-4">
                  <span className="site-sub underline-offset-4 group-hover:text-link group-hover:underline"><Arrowed text={project.title || 'Project'} /></span>
                  {line && <span className="site-text">{line}</span>}
                  {project.tools && <span className="site-label site-text">{project.tools}</span>}
                </span>
              </span>
              {project.screenshot && <img src={project.screenshot} alt="" loading="lazy" decoding="async" onError={() => onBroken(project.screenshot)} className="order-first aspect-[4/3] w-full object-cover object-top @2xl:order-none" />}
              </span>
              <ChevronRight size={32} aria-hidden="true" className="hidden shrink-0 text-link transition-transform group-hover:translate-x-1 @4xl:block" />
            </To>
          </li>
        )
      })}
    </ul>
  )
}

// The page of one project: the picture and what came out of it first, then how it was done, the links, and the way to the next page
function ProjectPage({ project, at, next, go, onBroken }: { project: Row; at: number; next: { to: string; label: string; title: string }; go: Go; onBroken: (picture: string) => void }) {
  const facts = ([['The brief', project.brief], ['Problem', project.problem], ['Data', project.data], ['Method', project.method], ['Result', project.result], ['Work', isWeb(project.work) ? '' : project.work]] as const)
    .filter(([, value]) => value)
  const links = ([['View code', project.code_link], ['Open live version', project.live_link], ['See the work', isWeb(project.work) ? project.work : '']] as const).filter(([, value]) => value)
  const name = project.title || 'this project'
  return (
    <>
      <Band className="flex flex-col items-start pt-6 pb-10 @4xl:pt-10">
        <To to="projects" go={go} className="site-link"><ArrowLeft size={18} aria-hidden="true" className="mr-2 shrink-0" />All projects</To>
        {/* The picture fills a fixed shape and is cut at the bottom if it is taller, never stretched. A click opens the whole picture. */}
        {project.screenshot && (
          <a href={project.screenshot} target="_blank" rel="noreferrer" aria-label={`Open the whole picture of ${name}`} className="group mt-6 block w-full">
            <img src={project.screenshot} alt={`Picture of ${name}`} onError={() => onBroken(project.screenshot)} className="aspect-[16/10] w-full border border-line object-cover object-top group-hover:border-muted" />
            <span className="site-link mt-2">Open the whole picture</span>
          </a>
        )}
        <div className="mt-10 flex min-w-0 items-baseline gap-4">
          <ProjectNumber at={at} />
          <h1 className="site-title min-w-0">{project.title || 'Project'}</h1>
        </div>
        {project.result && <p className="site-text mt-4">{intro(project.result)}</p>}
        {project.tools && <p className="site-label site-text mt-6">{project.tools}</p>}
      </Band>
      {facts.map(([label, value]) => <Part key={label} title={label}><p className="site-text whitespace-pre-line">{value}</p></Part>)}
      {links.length > 0 && (
        <Part title="Links">
          <p className="flex flex-col gap-4 @2xl:flex-row @2xl:flex-wrap">
            {links.map(([label, value], n) => <a key={label} href={value} target="_blank" rel="noreferrer nofollow" className={`${n === 0 ? 'btn-main' : 'btn-outline'} @2xl:w-auto @2xl:px-6`}>{label}</a>)}
          </p>
        </Part>
      )}
      <Band>
        <To to={next.to} go={go} className="group flex w-full flex-col items-start gap-4 py-10 @4xl:py-16">
          <span className="site-label">{next.label}</span>
          <span className="site-title underline-offset-8 group-hover:text-link group-hover:underline"><Arrowed text={next.title} /></span>
        </To>
      </Band>
    </>
  )
}

// Entries with a title, a quiet line and some words (experience, education, awards...)
function Entries({ items }: { items: { title: string; meta: string; dates: string; text: string; href?: string }[] }) {
  return (
    <ul className="flex flex-col gap-10">
      {items.map((item, at) => (
        <li key={at} className="flex flex-col items-start gap-2">
          {item.dates && <p className="site-label">{item.dates}</p>}
          {item.title && <h3 className="font-semibold">{item.title}</h3>}
          {item.meta && <p className="text-muted">{item.meta}</p>}
          {item.text && <p className="site-text whitespace-pre-line">{item.text}</p>}
          {item.href && <a href={item.href} target="_blank" rel="noreferrer nofollow" className="site-link">View certificate<span className="sr-only">: {item.title}</span></a>}
        </li>
      ))}
    </ul>
  )
}

// A list of ways to get in touch
function Contacts({ items }: { items: { label: string; value: string; href: string }[] }) {
  return (
    <ul className="flex flex-col gap-2 @2xl:gap-3">
      {items.map((c, at) => (
        <li key={at} className="flex flex-col items-start @2xl:flex-row @2xl:items-center @2xl:gap-6">
          <span className="site-label w-28 shrink-0">{c.label}</span>
          <a href={c.href} target={isWeb(c.href) ? '_blank' : undefined} rel="noreferrer nofollow" className="site-link min-w-0">{c.value}</a>
        </li>
      ))}
    </ul>
  )
}

// The closing navy band at the bottom of Home, Projects and About: the ways to get in touch. "cv" is the Download CV button.
// "more" = the Contact page has something that is not in this band.
function ContactBand({ wanted, items, more, go, cv }: { wanted: string; items: { label: string; value: string; href: string }[]; more: boolean; go: Go; cv: React.ReactNode }) {
  const first = items.find((item) => item.label === 'Email') ?? items.find((item) => item.label === 'Phone')
  const reachable = items.length > 0 || more
  return (
    <aside aria-label="Contact" className="site-navy">
      <div className="site-wrap site-grid py-10 @4xl:py-16">
        <div>
          {wanted && reachable && <p className="site-label mb-4">Open to work</p>}
          <h2 className="site-title site-rule">{reachable ? 'Contact me' : wanted ? 'Open to work' : 'My CV'}</h2>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-10">
          {wanted && <p className="site-sub">{wanted}</p>}
          {items.length > 0 && <Contacts items={items} />}
          <div className="flex w-full flex-col gap-4 @2xl:flex-row">
            {first ? <a href={first.href} className="btn-main @2xl:w-auto @2xl:px-6">{first.label === 'Email' ? 'Email me' : 'Call me'}</a>
              : more && <To to="contact" go={go} className="btn-main @2xl:w-auto @2xl:px-6">See contact details</To>}
            {cv}
          </div>
          {first && more && <To to="contact" go={go} className="site-link">All contact details</To>}
        </div>
      </div>
    </aside>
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
  const [broken, setBroken] = useState<string[]>([]) // picture addresses that failed to load: the page is drawn without them
  const [scrolled, setScrolled] = useState(false) // the header has a thin line under it once the page is scrolled
  const root = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  const moved = useRef<string | null>(null)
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
  const work = (list: Row[]) => list.map((e) => ({ title: e.role || e.organisation, meta: e.role ? e.organisation : '', dates: years(e), text: e.details }))
  const experience = work(page.experience)
  const volunteering = work(page.volunteering)
  const education = page.education.map((e: Row) => ({ title: join([e.qualification, e.course], ', ') || e.school, meta: e.qualification || e.course ? e.school : '', dates: years(e), text: e.details }))
  const certificates = [
    ...(page.certificate_id ? [{ title: `${page.track} certificate`.trim(), meta: `Skillstair · ${page.certificate_id}`, dates: '', text: '', href: `/verify/${page.certificate_id}` }] : []),
    ...page.certificates.map((c: Row) => ({ title: c.name, meta: c.issuer, dates: c.year, text: '', href: c.link })),
  ]
  const awards = page.awards.map((a: Row) => ({ title: a.title, meta: '', dates: a.year, text: a.details }))
  const direct = [
    { label: 'Email', value: page.email, href: `mailto:${page.email}` },
    { label: 'Phone', value: page.phone, href: `tel:${page.phone.replace(/[^\d+]/g, '')}` },
    { label: 'WhatsApp', value: page.whatsapp, href: whatsappLink(page.whatsapp) },
  ].filter((c) => c.value)
  const profiles = [
    { label: 'LinkedIn', value: short(page.linkedin), href: page.linkedin },
    { label: 'GitHub', value: short(page.github), href: page.github },
  ].filter((c) => c.value)
  const otherLinks = page.links.map((l: Row) => ({ label: l.label || 'Website', value: short(l.address), href: l.address })).filter((c: Row) => c.value)
  const contacts = [...direct, ...profiles, ...otherLinks]
  const wanted = join([page.role_wanted, page.work_types.join(', ')], ' · ')
  const languages = page.languages.map((l: Row) => join([l.name, l.level], ': '))
  const projects: Row[] = page.projects.map((p: Row) => (broken.includes(p.screenshot) ? { ...p, screenshot: '' } : p))
  const markBroken = (picture: string) => setBroken((old) => [...old, picture])
  const hasAbout = Boolean(page.story || page.city) || page.skills.length + languages.length + experience.length + volunteering.length + education.length + certificates.length + awards.length > 0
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
    const first = moved.current === null
    moved.current = at
    if (first) return // the first page a visitor opens is at the top already
    setOpen(false)
    if (arrival !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [at, preview, arrival])

  // Has the header left its place at the top? (True for the page itself and for the scrolling area around the preview.)
  useEffect(() => {
    function look() {
      if (bar.current && root.current) setScrolled(bar.current.getBoundingClientRect().top - root.current.getBoundingClientRect().top > 1)
    }
    look()
    document.addEventListener('scroll', look, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', look, true)
  }, [])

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
      <To to={item.to} go={go} current={item.to === section} className={`flex min-h-11 w-full min-w-11 items-center font-semibold underline underline-offset-8 hover:text-link hover:decoration-2 ${item.to === section ? 'decoration-brand decoration-3' : 'text-muted decoration-1'}`}>{item.label}</To>
    </li>
  )
  // The photo is left out when there is none, or when it cannot load
  const photo = broken.includes(page.avatar_url) ? '' : page.avatar_url
  const cv = (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={downloadCv} disabled={busy} className="btn-outline cursor-pointer @2xl:w-auto @2xl:px-6">{busy ? 'Making your PDF...' : 'Download CV'}<Download size={18} aria-hidden="true" /></button>
      {problem && <p role="alert" className="text-danger-text">{problem}</p>}
    </div>
  )
  // The contact band shows the email, the phone, LinkedIn and GitHub; WhatsApp and other links are on the Contact page
  const quick = [...direct.filter((c) => c.label !== 'WhatsApp'), ...profiles]
  const band = <ContactBand wanted={wanted} items={quick} more={contacts.length > quick.length} go={go} cv={cv} />
  const based = page.city ? `Based in ${page.city}` : ''
  const rows = (list: Row[]) => <ProjectRows projects={list} go={go} onBroken={markBroken} />
  // The few facts of the "About me" strip on the home page
  const facts = [
    { label: 'Skills', value: page.skills.slice(0, 6).join(', ') },
    { label: 'Experience', value: experience[0] ? join([experience[0].title, experience[0].meta, experience[0].dates], ', ') : '' },
    { label: 'Education', value: education[0] ? join([education[0].title, education[0].meta, education[0].dates], ', ') : '' },
  ].filter((fact) => fact.value)
  // Where a project page leads: the next project, or (when there is only one) the contact page or the home page
  const follow = projects.length > 1 ? projects[(found + 1) % projects.length] : null
  const next = follow ? { to: `projects/${follow.key}`, label: 'Next project', title: follow.title || 'Project' }
    : hasContact ? { to: 'contact', label: 'Next', title: 'Contact me' } : { to: '', label: 'Back to', title: 'Home' }

  return (
    <div ref={root} className={`site flex flex-col ${preview ? '' : 'min-h-dvh'}`}>
      <header ref={bar} className={`sticky z-10 border-b site-top transition-colors ${scrolled || open ? 'border-line' : 'border-transparent'} ${preview ? '-top-6 lg:-top-10' : 'top-0 pt-[env(safe-area-inset-top)]'}`}>
        <div className="site-wrap flex min-h-16 items-center justify-between gap-6">
          <To to="" go={go} className="flex min-h-11 min-w-11 items-center font-semibold underline decoration-1 underline-offset-8 hover:text-link hover:decoration-2">{page.name}</To>
          {menu.length > 1 && (
            <>
              <nav aria-label="Pages" className="hidden shrink-0 @2xl:block"><ul className="flex gap-6">{menu.map(entry)}</ul></nav>
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn-outline w-auto shrink-0 cursor-pointer @2xl:hidden">
                {open ? 'Close' : 'Menu'}
              </button>
            </>
          )}
        </div>
        {open && <nav aria-label="Pages" className="site-wrap pt-2 pb-4 @2xl:hidden"><ul className="flex flex-col gap-2">{menu.map(entry)}</ul></nav>}
      </header>

      <main ref={main} tabIndex={-1} className="flex flex-1 flex-col">
        {missing && !preview && (
          <Band className="flex flex-col items-start py-10 @4xl:py-16">
            <h1 className="site-title site-rule">Page not found</h1>
            <p className="site-text mt-6">There is no page at this address. It may have been renamed or removed.</p>
            <div className="mt-6 flex w-full flex-col gap-4 @2xl:flex-row">
              <To to="" go={go} className="btn-main @2xl:w-auto @2xl:px-6">Go to the home page</To>
              {projects.length > 0 && <To to="projects" go={go} className="btn-outline @2xl:w-auto @2xl:px-6">See the projects</To>}
            </div>
          </Band>
        )}

        {(section === '' || (missing && preview)) && (
          <>
            <Band className="flex flex-col gap-10 pt-10 pb-10 @2xl:flex-row @2xl:items-center @2xl:justify-between @4xl:gap-16 @4xl:pt-16 @4xl:pb-16">
              <div className="flex min-w-0 flex-col items-start">
                <h1 className="site-hero">{page.name}</h1>
                {page.headline && <p className="site-sub mt-6 max-w-[32ch]">{page.headline}</p>}
                {page.story && <p className="site-text mt-4">{intro(page.story)}</p>}
                {(projects.length > 0 || hasContact) && (
                  <To to={projects.length > 0 ? 'projects' : 'contact'} go={go} className="btn-main mt-10 @2xl:w-auto @2xl:px-6">{projects.length > 0 ? 'View my projects' : 'Contact me'}</To>
                )}
              </div>
              {photo && <img src={photo} alt={`Photo of ${page.name}`} onError={() => markBroken(photo)} className="aspect-[4/5] w-40 shrink-0 object-cover @2xl:w-56 @4xl:w-80" />}
            </Band>
            {projects.length > 0 && (
              <Band className="pt-10 pb-6 @4xl:pt-16 @4xl:pb-6">
                <p className="site-label mb-4">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
                <div className="flex flex-wrap items-start justify-between gap-x-6">
                  <h2 className="site-title site-rule">Projects</h2>
                  {projects.length > 3 && <To to="projects" go={go} className="site-link">All {projects.length} projects<ArrowRight size={18} aria-hidden="true" className="ml-2 shrink-0" /></To>}
                </div>
                {rows(projects.slice(0, 3))}
              </Band>
            )}
            {hasAbout && (
              <Part title="About me" kicker={based} big>
                {facts.length > 0 && (
                  <dl className="mb-6 flex flex-col gap-4">
                    {facts.map((fact) => (
                      <div key={fact.label} className="flex flex-col gap-x-6 @2xl:flex-row @2xl:items-baseline">
                        <dt className="site-label w-28 shrink-0">{fact.label}</dt>
                        <dd className="site-text min-w-0">{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <To to="about" go={go} className="site-link">More about me</To>
              </Part>
            )}
            {band}
          </>
        )}

        {!missing && section === 'projects' && (project
          ? <ProjectPage project={project} at={found} next={next} go={go} onBroken={markBroken} />
          : (
            <>
              <Band className="py-10">
                <p className="site-label mb-4">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
                <h1 className="site-title site-rule">Projects</h1>
              </Band>
              <Band className="py-6">{rows(projects)}</Band>
              {band}
            </>
          ))}

        {!missing && section === 'about' && (
          <>
            <Band className="py-10">
              {based && <p className="site-label mb-4">{based}</p>}
              <h1 className="site-title site-rule">About me</h1>
              {page.story && <p className="site-text mt-10 whitespace-pre-line">{page.story}</p>}
            </Band>
            {page.skills.length > 0 && (
              <Part title="Skills">
                <ul className="grid gap-x-10 gap-y-2 @2xl:grid-cols-2">
                  {page.skills.map((skill: string) => <li key={skill}>{skill}</li>)}
                </ul>
              </Part>
            )}
            {experience.length > 0 && <Part title="Experience"><Entries items={experience} /></Part>}
            {volunteering.length > 0 && <Part title="Volunteering"><Entries items={volunteering} /></Part>}
            {education.length > 0 && <Part title="Education"><Entries items={education} /></Part>}
            {certificates.length > 0 && <Part title="Certificates"><Entries items={certificates} /></Part>}
            {awards.length > 0 && <Part title="Awards"><Entries items={awards} /></Part>}
            {languages.length > 0 && <Part title="Languages"><p className="site-text">{languages.join(', ')}</p></Part>}
            {band}
          </>
        )}

        {!missing && section === 'contact' && (
          <>
            <Band className="py-10"><h1 className="site-title site-rule">Contact me</h1></Band>
            {direct.length > 0 && <Part title="Contact details"><Contacts items={direct} /></Part>}
            {wanted && <Part title="Open to work"><p className="site-text">{wanted}</p></Part>}
            {profiles.length > 0 && <Part title="Profiles"><Contacts items={profiles} /></Part>}
            {otherLinks.length > 0 && <Part title="Other links"><Contacts items={otherLinks} /></Part>}
            <Part title="CV"><div className="flex flex-col @2xl:flex-row">{cv}</div></Part>
          </>
        )}
      </main>

      <footer className="site-navy"><p className="site-wrap py-6 text-muted">{page.name} · {YEAR}</p></footer>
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:gap-6 print:max-w-none print:gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <Link to="/build" {...hot('/build')} className="back"><ChevronLeft size={18} aria-hidden="true" />Back to Build</Link>
          <h1 className="h1">Your portfolio</h1>
          <p className="mt-1 text-muted">Filled in from your finished modules and approved projects.</p>
        </div>
        <Link to="/portfolio/edit" {...hot('/portfolio/edit')} className="btn-main shrink-0 whitespace-nowrap sm:w-auto sm:px-6">{page.published ? 'Edit portfolio' : 'Create portfolio'}</Link>
      </div>
      {page.taken_down && <p role="alert" className="alert print:hidden">An admin took your portfolio down, so nobody can see it. Open "Edit portfolio" to read why.</p>}

      {/* This part is also what "Save portfolio as PDF" prints. The CV is its own page (CV.tsx). */}
      <article className="card flex flex-col gap-5 lg:p-8 print:border-0 print:p-0">
        <header className="flex items-center gap-4">
          <Avatar name={page.name} url={page.avatar_url} size={64} />
          <div className="min-w-0">
            <h2 className="h2 [overflow-wrap:anywhere] print:text-title">{page.name}</h2>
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
                <h3 className="h3">Skills</h3>
                <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {page.skills.map((skill: string) => <li key={skill}>{skill}</li>)}
                </ul>
              </section>
            )}
            {page.projects.length > 0 && (
              <section className={section}>
                <h3 className="h3">Projects</h3>
                <ul className="flex flex-col gap-4">
                  {page.projects.map((project: Row) => (
                    <li key={project.title} className="break-inside-avoid">
                      <p className="font-medium">{project.title}{project.capstone && ' (capstone)'}</p>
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

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap print:hidden">
        <Link to="/cv" {...hot('/cv')} className="btn-outline whitespace-nowrap sm:w-auto sm:px-6">Build your CV</Link>
        <button type="button" onClick={() => window.print()} className="btn-outline whitespace-nowrap sm:w-auto sm:px-6">Save portfolio as PDF</button>
        {empty && <Link to="/learn" className="btn-outline whitespace-nowrap sm:w-auto sm:px-6">Continue learning</Link>}
      </div>

      <section className="card flex flex-col gap-4 print:hidden" aria-label="Public link">
          <div>
            <h2 className="h2">{page.public ? 'Your portfolio is public' : 'Your portfolio is private'}</h2>
            <p className="mt-1 text-muted [overflow-wrap:anywhere]">{page.public ? `Anyone with this link can see it: ${link}` : 'Only you can see it. Turn on the public link to share it with employers.'}</p>
          </div>
          {problem && <p role="alert" className="alert [overflow-wrap:anywhere]">{problem}</p>}
          <div className="grid grid-cols-2 gap-3 sm:flex">
            {page.public && <button type="button" onClick={copy} className="btn-outline sm:w-auto sm:px-6"><span role="status">{copied ? 'Link copied' : 'Copy link'}</span></button>}
            {page.public && <button type="button" onClick={share} className="btn-outline sm:w-auto sm:px-6">Share</button>}
            {page.public && !page.taken_down && <Link to={link.slice(window.location.origin.length)} className="btn-outline sm:w-auto sm:px-6">View</Link>}
            <button type="button" onClick={toggle} className={`btn-outline ${page.public && !page.taken_down ? '' : 'col-span-2'} sm:w-auto sm:px-6`}>{page.public ? 'Make it private' : 'Turn on public link'}</button>
          </div>
      </section>
    </div>
  )
}
