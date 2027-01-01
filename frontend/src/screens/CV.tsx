import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronLeft, Plus, Trash2 } from 'lucide-react'
import regularFont from '@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url'
import boldFont from '@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url'
import { get, reviewCv, send, userNow, type Row } from '../api'
import { LoadError } from './Welcome'

// CV builder (/cv). Private: only the signed-in learner can load or save it.
// Only the name, the Skillstair certificate and approved projects are filled in for the learner, and they can reword or delete them.
// Free libraries for the download: jsPDF (MIT) and the Noto Sans font (SIL Open Font Licence).

type Field = { name: string; label: string; max: number; hint: string; type?: 'email' | 'tel' | 'url' | 'long' } // hint = the example shown in the empty box
type Section = { key: string; title: string; one: string; most: number; empty: string; fields: Field[] }
type Entry = Record<string, string>
export type Cv = { contact: Entry; summary: string; nysc: string; filled: string[]; [list: string]: Entry[] | Entry | string | string[] }

// The contact boxes
const CONTACT: Field[] = [
  { name: 'name', label: 'Full name', max: 80, hint: 'e.g. Amina Bello' },
  { name: 'email', label: 'Email', max: 120, type: 'email', hint: 'e.g. amina@example.com' },
  { name: 'phone', label: 'Phone', max: 40, type: 'tel', hint: 'e.g. 0800 000 0000' },
  { name: 'location', label: 'City', max: 100, hint: 'e.g. Kano' },
  { name: 'linkedin', label: 'LinkedIn', max: 300, type: 'url', hint: 'e.g. linkedin.com/in/your-name' },
  { name: 'github', label: 'GitHub', max: 300, type: 'url', hint: 'e.g. github.com/your-name' },
  { name: 'portfolio', label: 'Portfolio link', max: 300, type: 'url', hint: 'e.g. your-site.com' },
]

const details = (label: string, hint: string): Field => ({ name: 'details', label, max: 600, type: 'long', hint })
const dates: Field[] = [
  { name: 'start', label: 'Start year', max: 30, hint: 'e.g. 2022' },
  { name: 'end', label: 'End year', max: 30, hint: 'e.g. 2025' },
]

// The lists of the CV, in the fixed order of the CV. The limits are the same as in the backend (main.py).
const SECTIONS: Section[] = [
  { key: 'education', title: 'Education', one: 'education', most: 20, empty: 'Schools, courses and training you have done.',
    fields: [{ name: 'school', label: 'School or provider', max: 120, hint: 'e.g. Bayero University Kano' }, { name: 'course', label: 'Course', max: 120, hint: 'e.g. Economics' },
      { name: 'qualification', label: 'Qualification', max: 120, hint: 'e.g. BSc' }, ...dates, details('Details', 'e.g. Final year project on market prices')] },
  { key: 'experience', title: 'Experience', one: 'experience', most: 20, empty: 'Jobs, internships and volunteer work.',
    fields: [{ name: 'role', label: 'Role', max: 120, hint: 'e.g. Volunteer tutor' }, { name: 'organisation', label: 'Organisation', max: 120, hint: 'e.g. Community library' }, ...dates, details('What you did', 'e.g. Taught basic computer skills every Saturday')] },
  { key: 'projects', title: 'Projects', one: 'project', most: 20, empty: 'Work you made and can talk about.',
    fields: [{ name: 'title', label: 'Project title', max: 120, hint: 'e.g. Shop sales tracker' }, { name: 'tools', label: 'Tools', max: 200, hint: 'e.g. Excel, Google Forms' },
      details('What you did', 'e.g. Built a sheet that records daily sales'), { name: 'result', label: 'Result', max: 300, hint: 'e.g. The owner now sees weekly totals' },
      { name: 'link', label: 'Link', max: 300, type: 'url', hint: 'e.g. your-site.com/project' }] },
  { key: 'skills', title: 'Skills', one: 'skill', most: 40, empty: 'Things you can do, one in each box.',
    fields: [{ name: 'name', label: 'Skill', max: 60, hint: 'e.g. Data cleaning' }] },
  { key: 'certificates', title: 'Certificates', one: 'certificate', most: 20, empty: 'Certificates you have earned.',
    fields: [{ name: 'name', label: 'Certificate', max: 120, hint: 'e.g. First aid certificate' }, { name: 'issuer', label: 'Given by', max: 120, hint: 'e.g. Nigerian Red Cross' },
      { name: 'year', label: 'Year', max: 30, hint: 'e.g. 2025' }, { name: 'link', label: 'Link', max: 300, type: 'url', hint: 'e.g. example.com/check' }] },
  { key: 'awards', title: 'Awards', one: 'award', most: 20, empty: 'Prizes, scholarships and other recognition.',
    fields: [{ name: 'title', label: 'Award', max: 120, hint: 'e.g. Best student in mathematics' }, { name: 'year', label: 'Year', max: 30, hint: 'e.g. 2024' }, details('Details', 'e.g. Chosen from the whole year group')] },
  { key: 'leadership', title: 'Leadership', one: 'leadership role', most: 20, empty: 'Times you led people or a project.',
    fields: [{ name: 'role', label: 'Role', max: 120, hint: 'e.g. Class representative' }, { name: 'organisation', label: 'Group or organisation', max: 120, hint: 'e.g. Economics students group' }, details('What you did', 'e.g. Organised a study group of 10 people')] },
  { key: 'languages', title: 'Languages', one: 'language', most: 20, empty: 'Languages you speak or write.',
    fields: [{ name: 'name', label: 'Language', max: 60, hint: 'e.g. Hausa' }, { name: 'level', label: 'How well', max: 40, hint: 'e.g. Fluent' }] },
  { key: 'links', title: 'Links', one: 'link', most: 20, empty: 'Any other pages you want to show.',
    fields: [{ name: 'label', label: 'Name of the link', max: 60, hint: 'e.g. My writing' }, { name: 'address', label: 'Address', max: 300, type: 'url', hint: 'e.g. example.com/my-page' }] },
]

// A name for one entry on this screen only, so React keeps each box with its entry when the order changes (the backend does not keep it)
const newId = () => Math.random().toString(36).slice(2)

// Gives every entry of a loaded CV its screen name
function withIds(cv: Cv): Cv {
  const copy: Cv = { ...cv }
  for (const section of SECTIONS) copy[section.key] = (cv[section.key] as Entry[]).map((entry) => ({ ...entry, id: newId() }))
  return copy
}

// Has the learner written anything in this entry?
const filled = (entry: Entry) => Object.entries(entry).some(([name, value]) => name !== 'id' && value.trim())

// Adds what the learner earned on Skillstair (name, certificate, approved projects) that was never added before.
// "filled" remembers what was added, so a deleted or reworded item does not come back. Gives back null when there is nothing new.
function fillIn(cv: Cv, earned: Row): Cv | null {
  const next: Cv = { ...cv, filled: [...cv.filled] }
  // Is this the first time this item is offered? Then remember it.
  const fresh = (key: string) => !next.filled.includes(key) && Boolean(next.filled.push(key))
  // Adds an entry at the end of a list, unless one with the same wording is there or the list is full
  const add = (list: string, field: string, entry: Entry) => {
    const entries = next[list] as Entry[]
    if (entries.length < 20 && !entries.some((other) => other[field].trim() === entry[field])) next[list] = [...entries, { id: newId(), ...entry }]
  }
  const https = (value: string) => (/^https:\/\/\S{1,292}$/.test(value) ? value : '')

  const name = String(earned.name ?? '').trim().slice(0, 80)
  if (name && fresh('name') && !next.contact.name.trim()) next.contact = { ...next.contact, name }
  if (earned.certificate_id && fresh(`certificate:${earned.certificate_id}`)) {
    add('certificates', 'name', { name: `${earned.track} certificate`.trim().slice(0, 120), issuer: 'Skillstair', year: '', link: https(`${window.location.origin}/verify/${earned.certificate_id}`) })
  }
  for (const project of (earned.projects ?? []) as Row[]) {
    const title = String(project.title).trim().slice(0, 120)
    if (fresh(`project:${title}`)) add('projects', 'title', { title, tools: '', details: '', result: '', link: https(String(project.submission ?? '').trim()) })
  }
  return next.filled.length > cv.filled.length ? next : null
}

// Changes not saved yet are kept while the app is open, so going to another screen does not lose them (only for the same learner)
let unsaved: { user: string; cv: Cv } | null = null

// Puts "https://" in front of a web address that was typed without it. Anything else stays as it is. (main.py does the same.)
function withHttps(value: string) {
  const text = value.trim()
  const bare = text.replace(/^https?:\/\//i, '')
  return bare !== text || /^[^\s/:@?#]+\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text) ? `https://${bare}` : value
}

// One labelled box (a bigger one for long text)
function Box({ field, id, value, onChange, focus }: { field: Field; id: string; value: string; onChange: (value: string) => void; focus?: boolean }) {
  const long = field.type === 'long'
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${long ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={id} className="text-sm font-semibold">{field.label}</label>
      {long ? (
        <textarea id={id} placeholder={field.hint} value={value} maxLength={field.max} rows={3} onChange={(e) => onChange(e.target.value)} className="input h-auto py-3" />
      ) : (
        <input id={id} type={field.type ?? 'text'} placeholder={field.hint} value={value} maxLength={field.max} autoFocus={focus} onChange={(e) => onChange(e.target.value)} className="input"
          onBlur={() => field.type === 'url' && withHttps(value) !== value && onChange(withHttps(value))} />
      )}
    </div>
  )
}

// One list of the CV with its boxes and the buttons to add, move and delete entries
function EntryList({ section, entries, onChange, extra }: { section: Section; entries: Entry[]; onChange: (entries: Entry[]) => void; extra?: { label: string; add: Entry[] } }) {
  const [added, setAdded] = useState('')
  const full = entries.length >= section.most
  const icon = 'flex size-11 items-center justify-center rounded-xl border border-line-dark hover:bg-pale disabled:border-line disabled:text-line-dark disabled:hover:bg-transparent'

  // Adds an empty entry at the end and puts the cursor in its first box
  function add() {
    const id = newId()
    setAdded(id)
    onChange([...entries, { id, ...Object.fromEntries(section.fields.map((field) => [field.name, ''])) }])
  }

  // Swaps an entry with the one above (-1) or below (+1)
  function move(at: number, step: number) {
    const next = [...entries]
    ;[next[at], next[at + step]] = [next[at + step], next[at]]
    onChange(next)
  }

  // Deletes an entry (asks first when something is written in it)
  function remove(at: number) {
    if (filled(entries[at]) && !window.confirm(`Delete this ${section.one}?`)) return
    onChange(entries.filter((_, n) => n !== at))
  }

  return (
    <section className="card flex flex-col gap-4" aria-labelledby={`cv-${section.key}`}>
      <h2 id={`cv-${section.key}`} className="h3">{section.title}</h2>
      {entries.length === 0 && <p className="text-muted">{section.empty}</p>}
      <ol className="flex flex-col divide-y divide-line">
        {entries.map((entry, at) => (
          <li key={entry.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
            <div className={`grid gap-3 ${section.fields.length > 1 ? 'sm:grid-cols-2' : ''}`}>
              {section.fields.map((field, n) => (
                <Box key={field.name} field={field} id={`${entry.id}-${field.name}`} value={entry[field.name]} focus={n === 0 && entry.id === added}
                  onChange={(value) => onChange(entries.map((other) => (other.id === entry.id ? { ...other, [field.name]: value } : other)))} />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => move(at, -1)} disabled={at === 0} aria-label={`Move ${section.one} ${at + 1} up`} className={icon}><ArrowUp size={18} aria-hidden="true" /></button>
              <button type="button" onClick={() => move(at, 1)} disabled={at === entries.length - 1} aria-label={`Move ${section.one} ${at + 1} down`} className={icon}><ArrowDown size={18} aria-hidden="true" /></button>
              <button type="button" onClick={() => remove(at)} aria-label={`Delete ${section.one} ${at + 1}`} className="ml-auto flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-danger-text hover:bg-danger-tint">
                <Trash2 size={18} aria-hidden="true" />Delete
              </button>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={add} disabled={full} className="btn-outline sm:w-auto sm:px-5"><Plus size={18} aria-hidden="true" />Add {section.one}</button>
        {extra && extra.add.length > 0 && (
          <button type="button" onClick={() => onChange([...entries, ...extra.add.slice(0, section.most - entries.length)])} disabled={full} className="btn-outline sm:w-auto sm:px-5">{extra.label}</button>
        )}
      </div>
    </section>
  )
}

// The three CV designs. All are one column of real text with standard headings, so hiring software can read them.
// Sizes are in PDF points. The same numbers draw the preview and the PDF.
const TEMPLATES = {
  classic: { label: 'Classic', about: 'Centred name, lines between sections', centred: true, rule: true, accent: '#0B1533', name: 22, heading: 12.5, text: 10.5, gap: 14, margin: 50 },
  modern: { label: 'Modern', about: 'Left aligned, orange headings', centred: false, rule: false, accent: '#C2410C', name: 26, heading: 12.5, text: 10.5, gap: 18, margin: 56 },
  compact: { label: 'Compact', about: 'Smaller text, fits more on a page', centred: false, rule: true, accent: '#0B1533', name: 18, heading: 11, text: 9.5, gap: 9, margin: 40 },
}
type TemplateName = keyof typeof TEMPLATES
const INK = '#0B1533'
const GREY = '#475467'
const RULE = '#CBD2E0'
const LINK = '#1D4ED8' // links are blue and underlined, the sign everybody knows (6.7:1 on white; asked for by Faridat, only on the CV)

// One paragraph of the CV. An entry (one job, one school) is a few of these.
type Piece = { text: string; href?: string }
type Line = { text: string; bold?: boolean; muted?: boolean; pieces?: Piece[] } // pieces = the same text cut up, when some of it is a link
type Part = { title: string; entries: Line[][] }

// Joins the parts that are not empty
const join = (parts: string[], mark: string) => parts.map((part) => part.trim()).filter(Boolean).join(mark)

// A value that opens when tapped: a web address (https only), an email (starts a message) or a phone number (starts a call). Anything else stays plain text.
function linked(value: string): Piece {
  const text = value.trim()
  if (/^https:\/\/\S+$/.test(text)) return { text, href: text }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { text, href: `mailto:${text}` }
  if (/^\+?[\d\s().-]{7,}$/.test(text)) return { text, href: `tel:${text.replace(/[^\d+]/g, '')}` }
  return { text }
}

// A line made of pieces, some of them links
const withLinks = (pieces: Piece[]): Line => ({ text: pieces.map((piece) => piece.text).join(''), pieces })

// A line with an address, and maybe a word in front of it ("GitHub: ")
const address = (value: string, before = ''): Line => withLinks([{ text: before }, linked(value)])

// Turns the CV into its name, contact lines and sections. Empty boxes and empty sections are left out.
function content(cv: Cv) {
  const list = (key: string) => (cv[key] as Entry[]).filter(filled)
  const lines = (all: Line[]) => all.filter((line) => line.text.trim())
  const one = (text: string) => (text ? [[{ text }]] : [])
  const label = (word: string, value: string) => (value.trim() ? `${word}: ${value.trim()}` : '')
  const parts: Part[] = [
    { title: 'Summary', entries: one(cv.summary.trim()) },
    { title: 'Education', entries: list('education').map((e) => lines([{ text: join([e.qualification, e.course, e.school], ', '), bold: true }, { text: join([e.start, e.end], ' to '), muted: true }, { text: e.details.trim() }])) },
    { title: 'Experience', entries: list('experience').map((e) => lines([{ text: join([e.role, e.organisation], ', '), bold: true }, { text: join([e.start, e.end], ' to '), muted: true }, { text: e.details.trim() }])) },
    { title: 'Projects', entries: list('projects').map((p) => lines([{ text: p.title.trim(), bold: true }, { text: label('Tools', p.tools), muted: true }, { text: p.details.trim() }, { text: label('Result', p.result) }, address(p.link)])) },
    { title: 'Skills', entries: one(join(list('skills').map((s) => s.name), ', ')) },
    { title: 'Certificates', entries: list('certificates').map((c) => lines([{ text: c.name.trim(), bold: true }, { text: join([c.issuer, c.year], ', '), muted: true }, address(c.link)])) },
    { title: 'Awards', entries: list('awards').map((w) => lines([{ text: join([w.title, w.year], ', '), bold: true }, { text: w.details.trim() }])) },
    { title: 'Leadership', entries: list('leadership').map((l) => lines([{ text: join([l.role, l.organisation], ', '), bold: true }, { text: l.details.trim() }])) },
    { title: 'Languages', entries: one(join(list('languages').map((l) => join([l.name, l.level], ': ')), ', ')) },
    { title: 'NYSC status', entries: one(cv.nysc.trim()) },
    { title: 'Links', entries: list('links').map((l) => [address(l.address, l.label.trim() ? `${l.label.trim()}: ` : '')]) },
  ]
  const { contact } = cv
  return {
    name: contact.name.trim(),
    contact: lines([
      withLinks([linked(contact.email), linked(contact.phone), { text: contact.location.trim() }].filter((piece) => piece.text).flatMap((piece, at) => (at > 0 ? [{ text: ' | ' }, piece] : [piece]))),
      ...([['LinkedIn: ', contact.linkedin], ['GitHub: ', contact.github], ['Portfolio: ', contact.portfolio]] as const).map(([before, value]) => (value.trim() ? address(value, before) : { text: '' })),
    ]),
    parts: parts.filter((part) => part.entries.length > 0),
  }
}

// The live preview: an A4 sheet that looks like the PDF (line breaks can differ a little)
function Paper({ cv, template }: { cv: Cv; template: TemplateName }) {
  const t = TEMPLATES[template]
  const { name, contact, parts } = content(cv)
  // A PDF point as a share of the sheet's width (A4 is 595 points wide), never smaller than 1px so phones can read it
  const pt = (points: number) => `calc(${points} * max(100cqw / 595, 1px))`
  const align = t.centred ? 'text-center' : ''
  // The words of a line, with its links in blue and underlined
  const words = (line: Line) => (line.pieces ?? [line]).map((piece: Piece, at) => (piece.href
    ? <a key={at} href={piece.href} target={piece.href.startsWith('https://') ? '_blank' : undefined} rel="noreferrer" className="underline" style={{ color: LINK }}>{piece.text}</a>
    : <span key={at}>{piece.text}</span>))

  if (!name && contact.length === 0 && parts.length === 0) return <p className="card text-muted">Your CV is empty. Fill in a few boxes and it appears here.</p>
  return (
    <div className="@container">
      <article className="flex aspect-[210/297] flex-col border border-line bg-white [overflow-wrap:anywhere] print:aspect-auto print:border-0" style={{ padding: `calc(${t.margin} * 100cqw / 595)`, gap: pt(t.gap), color: INK, fontSize: pt(t.text), lineHeight: 1.4 }}>
        <header className={align}>
          {name && <h2 className="font-bold" style={{ fontSize: pt(t.name), lineHeight: 1.4 }}>{name}</h2>}
          {contact.map((line) => (
            <p key={line.text} style={{ color: GREY }}>
              {words(line)}
            </p>
          ))}
        </header>
        {parts.map((part) => (
          <section key={part.title} className="flex flex-col" style={{ gap: pt(t.gap / 2) }}>
            <h3 className={`font-bold ${align}`} style={{ fontSize: pt(t.heading), color: t.accent, borderBottom: t.rule ? `1px solid ${RULE}` : undefined }}>{part.title}</h3>
            {part.entries.map((entry, at) => (
              <div key={at} className="break-inside-avoid">
                {entry.map((line, n) => (
                  <p key={n} className={`whitespace-pre-line ${line.bold ? 'font-bold' : ''}`} style={line.muted ? { color: GREY } : undefined}>
                    {words(line)}
                  </p>
                ))}
              </div>
            ))}
          </section>
        ))}
      </article>
    </div>
  )
}

// Fetches a font file and turns it into the text form jsPDF needs
async function fontData(url: string) {
  const reply = await fetch(url)
  if (!reply.ok) throw new Error('Font did not load')
  const bytes = new Uint8Array(await reply.arrayBuffer())
  let binary = ''
  for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode(...bytes.subarray(at, at + 8192))
  return btoa(binary)
}

// Draws the CV as an A4 PDF with real (selectable) text and saves it. The PDF library and fonts only load here.
// The public portfolio page uses it too, for "Download CV".
// oxlint-disable-next-line react/only-export-components
export async function downloadPdf(cv: Cv, template: TemplateName) {
  const t = TEMPLATES[template]
  const { name, contact, parts } = content(cv)
  const [{ jsPDF }, regular, bold] = await Promise.all([import('jspdf'), fontData(regularFont), fontData(boldFont)])
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  pdf.addFileToVFS('regular.ttf', regular)
  pdf.addFont('regular.ttf', 'noto', 'normal')
  pdf.addFileToVFS('bold.ttf', bold)
  pdf.addFont('bold.ttf', 'noto', 'bold')
  pdf.setProperties({ title: name ? `${name} - CV` : 'CV' })

  const width = pdf.internal.pageSize.getWidth() - t.margin * 2
  const bottom = pdf.internal.pageSize.getHeight() - t.margin
  const middle = t.margin + width / 2
  let y = t.margin // the top of the next line

  // Starts a new page when this much height does not fit on the current one
  function room(height: number) {
    if (y + height <= bottom) return
    pdf.addPage()
    y = t.margin
  }

  // Writes one paragraph, wrapped to the page width. Links are blue, underlined and open when tapped, also when they run over two rows.
  function write(line: Line, size: number, colour: string, centred = false) {
    pdf.setFont('noto', line.bold ? 'bold' : 'normal')
    pdf.setFontSize(size)
    const text = line.text.normalize('NFC')
    let from = 0 // where this row starts in the text
    for (const row of pdf.splitTextToSize(text, width) as string[]) {
      room(size * 1.4)
      let x = centred ? middle - pdf.getTextWidth(row) / 2 : t.margin
      from = Math.max(from, text.indexOf(row, from))
      let start = 0 // where this piece starts in the text
      for (const piece of line.pieces ?? [{ text }]) {
        const whole = piece.text.normalize('NFC')
        const part = row.slice(Math.max(0, start - from), Math.max(0, start + whole.length - from))
        start += whole.length
        if (!part) continue
        const long = pdf.getTextWidth(part)
        pdf.setTextColor(piece.href ? LINK : colour)
        pdf.text(part, x, y, { baseline: 'top' })
        if (piece.href) {
          pdf.setDrawColor(LINK).line(x, y + size, x + long, y + size)
          pdf.link(x, y, long, size * 1.4, { url: piece.href })
        }
        x += long
      }
      from += row.length
      y += size * 1.4
    }
  }

  if (name) write({ text: name, bold: true }, t.name, INK, t.centred)
  for (const line of contact) write(line, t.text, GREY, t.centred)
  for (const part of parts) {
    y += t.gap
    // A heading is never left alone at the bottom of a page
    room(t.heading * 1.4 + t.text * 1.4 * 3)
    write({ text: part.title, bold: true }, t.heading, t.accent, t.centred)
    if (t.rule) pdf.setDrawColor(RULE).line(t.margin, y, t.margin + width, y)
    y += t.gap / 2
    part.entries.forEach((entry, at) => {
      if (at > 0) y += t.gap / 2
      // The first lines of an entry stay together
      room(t.text * 1.4 * Math.min(entry.length, 3))
      for (const line of entry) write(line, t.text, line.muted ? GREY : INK)
    })
  }

  const file = name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
  pdf.save(file ? `${file}-CV.pdf` : 'CV.pdf')
}

// One thing the reviewer suggests: a better sentence for one box, or a skill the job advert asks for
type Idea = { key: string; section: string; entry: string; field: string; original: string; better: string; why: string; state: 'new' | 'used' | 'ignored'; added?: string }

// Puts an AI suggestion (or takes it back) into the CV. Gives back null when the box no longer has that text, or the result would not fit.
function applyIdea(cv: Cv, idea: Idea, undo: boolean): Cv | null {
  const [from, to] = undo ? [idea.better, idea.original] : [idea.original, idea.better]
  const max = idea.section === 'summary' ? 1000 : SECTIONS.find((s) => s.key === idea.section)!.fields.find((f) => f.name === idea.field)!.max
  const swap = (value: string) => (value.includes(from) && value.replace(from, () => to).length <= max ? value.replace(from, () => to) : null)
  if (idea.section === 'summary') {
    const summary = swap(cv.summary)
    return summary === null ? null : { ...cv, summary }
  }
  const entries = cv[idea.section] as Entry[]
  const entry = entries.find((other) => other.id === idea.entry)
  const value = entry ? swap(entry[idea.field]) : null
  return value === null ? null : { ...cv, [idea.section]: entries.map((other) => (other === entry ? { ...other, [idea.field]: value } : other)) }
}

// "Check my CV": code checks and AI wording ideas. Nothing on the CV changes until the learner presses Use, and nothing is saved.
function Reviewer({ cv, onChange }: { cv: Cv; onChange: (cv: Cv) => void }) {
  const [advert, setAdvert] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [result, setResult] = useState<{ checks: string[]; aiProblem: string; advert: boolean } | null>(null)
  const [ideas, setIdeas] = useState<Idea[]>([])
  const small = 'min-h-11 rounded-xl px-4 text-sm font-semibold'

  // Sends the CV as it is on the screen now. The entry ids are remembered, so a suggestion still finds its box after reordering.
  async function check() {
    setBusy(true)
    setProblem('')
    try {
      const answer = await reviewCv(cv, advert)
      const words: Idea[] = (answer.suggestions as Row[]).map((s, n) => ({
        key: `s${n}`, section: s.section, entry: s.section === 'summary' ? '' : ((cv[s.section] as Entry[])[s.index]?.id ?? ''),
        field: s.field, original: s.original, better: s.better, why: s.why, state: 'new',
      }))
      const skills: Idea[] = (answer.keywords as string[]).map((word) => ({ key: `k${word}`, section: 'skills', entry: '', field: 'name', original: '', better: word, why: '', state: 'new' }))
      setIdeas([...words, ...skills])
      setResult({ checks: answer.checks, aiProblem: answer.ai_problem, advert: advert.trim() !== '' })
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Changes one suggestion on the screen
  const mark = (idea: Idea, change: Partial<Idea>) => setIdeas(ideas.map((other) => (other.key === idea.key ? { ...other, ...change } : other)))

  // Puts the suggestion into the CV. A missing keyword becomes a new skill.
  function use(idea: Idea) {
    if (idea.original) {
      const next = applyIdea(cv, idea, false)
      if (!next) return
      onChange(next)
      mark(idea, { state: 'used' })
    } else {
      const added = newId()
      onChange({ ...cv, skills: [...(cv.skills as Entry[]), { id: added, name: idea.better }] })
      mark(idea, { state: 'used', added })
    }
  }

  // Takes a used suggestion back out of the CV
  function undo(idea: Idea) {
    const next = idea.original ? applyIdea(cv, idea, true) : { ...cv, skills: (cv.skills as Entry[]).filter((skill) => skill.id !== idea.added) }
    if (next) onChange(next)
    mark(idea, { state: 'new' })
  }

  // One suggestion with its buttons
  function card(idea: Idea) {
    const fits = idea.original ? applyIdea(cv, idea, false) !== null : (cv.skills as Entry[]).length < 40
    return (
      <li key={idea.key} className="flex flex-col gap-2 py-4 [overflow-wrap:anywhere]">
        {idea.original ? (
          <>
            <p className="text-sm text-muted">Now: {idea.original}</p>
            <p className="font-semibold">Try: {idea.better}</p>
            {idea.why && <p className="text-sm text-muted">{idea.why}</p>}
          </>
        ) : (
          <p><span className="font-semibold">{idea.better}</span> <span className="text-sm text-muted">(add only if true)</span></p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {idea.state === 'used' ? (
            <>
              <span className="text-sm font-semibold">Used.</span>
              <button type="button" onClick={() => undo(idea)} className={`${small} link`}>Undo</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => use(idea)} disabled={!fits} className={`${small} border border-line-dark hover:bg-pale disabled:border-line disabled:text-muted`}>Use</button>
              <button type="button" onClick={() => mark(idea, { state: 'ignored' })} className={`${small} text-muted hover:bg-pale`}>Ignore</button>
              {!fits && <span className="text-sm text-muted">{idea.original ? 'This text has changed or would be too long.' : 'Your skills list is full.'}</span>}
            </>
          )}
        </div>
      </li>
    )
  }

  const open = ideas.filter((idea) => idea.state !== 'ignored')
  const wording = open.filter((idea) => idea.original)
  const keywords = open.filter((idea) => !idea.original)

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="cv-check">
      <h2 id="cv-check" className="h3">Check my CV</h2>
      <p className="text-muted">Find gaps and weak sentences. Nothing changes unless you choose it.</p>
      <label htmlFor="cv-advert" className="text-sm font-semibold">Job advert (optional, not saved)</label>
      <textarea id="cv-advert" value={advert} maxLength={4000} rows={3} placeholder="Paste the advert here to compare it with your CV" onChange={(e) => setAdvert(e.target.value)} className="input h-auto py-3" />
      <button type="button" onClick={check} disabled={busy} className="btn-outline sm:w-auto sm:self-start sm:px-5">{busy ? 'Checking...' : result ? 'Check again' : 'Check my CV'}</button>
      {busy && <p role="status" className="text-sm text-muted">Reading your CV. This can take a few seconds.</p>}
      {problem && <p role="alert" className="text-sm font-semibold text-danger-text">{problem}</p>}
      {result && !busy && (
        <div className="flex flex-col gap-4 border-t border-line pt-4">
          <div>
            <h3 className="font-semibold">Basics</h3>
            {result.checks.length === 0 ? <p className="text-sm text-muted">The basics are all there.</p> : (
              <ul className="list-disc pl-5 text-sm">{result.checks.map((text) => <li key={text} className="mt-1">{text}</li>)}</ul>
            )}
          </div>
          {result.aiProblem ? <p role="alert" className="text-sm font-semibold text-danger-text">{result.aiProblem}</p> : (
            <>
              <div>
                <h3 className="font-semibold">Wording ideas from AI</h3>
                <p className="text-sm text-muted">AI can be wrong. Only use a line if every word of it is true.</p>
                {wording.length === 0 ? <p className="mt-2 text-sm text-muted">No wording ideas to show.</p> : <ul className="divide-y divide-line">{wording.map(card)}</ul>}
              </div>
              {result.advert && (
                <div>
                  <h3 className="font-semibold">In the advert, not in your CV</h3>
                  {keywords.length === 0 ? <p className="text-sm text-muted">No missing keywords to show.</p> : <ul className="divide-y divide-line">{keywords.map(card)}</ul>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}

// The builder page
export default function CV() {
  const [earned, setEarned] = useState<Row | null>(null) // the learner's Skillstair work (name, skills, projects, certificate)
  const [cv, setCv] = useState<Cv | null>(null)
  const [dirty, setDirty] = useState(false)
  const [preview, setPreview] = useState(false)
  const [template, setTemplate] = useState<TemplateName>(() => {
    const kept = localStorage.getItem('cv-template') ?? ''
    return kept in TEMPLATES ? (kept as TemplateName) : 'classic'
  })
  const [making, setMaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [problem, setProblem] = useState('')
  const [loadProblem, setLoadProblem] = useState('')
  const [attempt, setAttempt] = useState(0)
  const user = userNow() // known at once, so the CV does not wait for another answer first

  // Loads the CV once (always fresh from the backend, never an old remembered answer), or brings back the unsaved changes.
  // Then adds what is new from Skillstair (fillIn); that still has to be saved.
  useEffect(() => {
    if (!user) return
    let gone = false
    const kept = unsaved?.user === user ? unsaved.cv : null
    const request = kept ? Promise.resolve(kept) : get('/api/cv').then((data) => withIds(data as Cv))
    // If the Skillstair work cannot be fetched, the CV still opens (it is filled in next time)
    Promise.all([request, get('/api/portfolio').catch(() => null)]).then(
      ([data, work]) => {
        if (gone) return
        setEarned(work as Row | null)
        const added = work ? fillIn(data, work as Row) : null
        if (added) unsaved = { user, cv: added }
        setCv(added ?? data)
        setDirty(Boolean(kept || added))
        setLoadProblem('')
      },
      (err) => !gone && setLoadProblem((err as Error).message),
    )
    return () => {
      gone = true
    }
  }, [user, attempt])

  // Closing or reloading the page with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (loadProblem) return <LoadError text={loadProblem} retry={() => { setLoadProblem(''); setAttempt(attempt + 1) }} />
  if (!cv) return <div className="page-narrow" role="status" aria-label="Getting things ready..."><div className="h-10 w-1/3 rounded-xl skeleton" /><div className="h-56 rounded-3xl skeleton" /><div className="h-32 rounded-3xl skeleton" /></div>

  // Every change on the screen goes through here
  function change(next: Cv) {
    setCv(next)
    setDirty(true)
    setSaved(false)
    setProblem('')
    unsaved = { user, cv: next }
  }

  // Saves the whole CV
  async function save() {
    if (!cv) return
    setBusy(true)
    setProblem('')
    try {
      await send('PUT', '/api/cv', cv)
      // Typing that happened while we were saving is still unsaved
      if (unsaved?.cv === cv) {
        unsaved = null
        setDirty(false)
        setSaved(true)
      }
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Remembers the chosen design on this device
  function pick(next: TemplateName) {
    setTemplate(next)
    localStorage.setItem('cv-template', next)
  }

  // Makes the PDF from what is on the screen now, saved or not
  async function download() {
    if (!cv) return
    setMaking(true)
    setProblem('')
    try {
      await downloadPdf(cv, template)
    } catch {
      setProblem('We could not make your PDF. Check your internet and try again.')
    }
    setMaking(false)
  }

  // Skills the learner really earned here, leaving out the ones already on the CV
  const has = (skill: string) => (cv.skills as Entry[]).some((entry) => entry.name.trim() === skill.trim())
  const extras: Record<string, { label: string; add: Entry[] }> = {
    skills: {
      label: 'Add my Skillstair skills',
      add: (earned?.skills ?? []).map((skill: string) => skill.slice(0, 60)).filter((skill: string) => !has(skill)).map((skill: string) => ({ id: newId(), name: skill })),
    },
  }
  const tab = (on: boolean) => `flex min-h-11 flex-1 items-center justify-center rounded-lg px-5 text-sm font-semibold ${on ? 'bg-card text-ink shadow-card' : 'text-muted hover:text-ink'}`

  return (
    <div className="page-narrow xl:max-w-6xl">
      <div className="flex flex-col gap-3 print:hidden">
        <div>
          <Link to="/portfolio" className="link"><ChevronLeft size={18} aria-hidden="true" />Back to my portfolio</Link>
          <h1 className="h1">Your CV</h1>
          <p className="mt-1 text-muted">Only you can see this. It is not part of your public portfolio.</p>
        </div>
        <div className="flex w-full gap-1 rounded-xl bg-soft p-1 sm:w-72 xl:hidden" role="group" aria-label="Edit or preview">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={tab(!preview)}>Edit</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={tab(preview)}>Preview</button>
        </div>
      </div>

      {/* On a wide laptop the boxes and the preview sit side by side; on smaller screens the tabs switch between them */}
      <div className="xl:grid xl:grid-cols-2 xl:items-start xl:gap-6 print:block">
        <div className={`flex-col gap-4 lg:gap-6 xl:flex print:hidden ${preview ? 'hidden' : 'flex'}`}>
          <Reviewer cv={cv} onChange={change} />
          <section className="card flex flex-col gap-4" aria-labelledby="cv-contact">
            <h2 id="cv-contact" className="h3">Contact</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONTACT.map((field) => <Box key={field.name} field={field} id={`contact-${field.name}`} value={cv.contact[field.name]} onChange={(value) => change({ ...cv, contact: { ...cv.contact, [field.name]: value } })} />)}
            </div>
          </section>
          <section className="card flex flex-col gap-3">
            <label htmlFor="cv-summary" className="h3">Summary</label>
            <p id="cv-summary-hint" className="text-muted">A few lines, in your own words, about who you are and the work you want.</p>
            <textarea id="cv-summary" aria-describedby="cv-summary-hint" value={cv.summary} maxLength={1000} rows={4} placeholder="e.g. Economics graduate who enjoys working with data, looking for a junior analyst role." onChange={(e) => change({ ...cv, summary: e.target.value })} className="input h-auto py-3" />
          </section>
          {SECTIONS.flatMap((section) => [
            // NYSC status is one box, not a list: it sits just before Links, as on the CV
            section.key === 'links' && (
              <section key="nysc" className="card">
                <Box field={{ name: 'nysc', label: 'NYSC status', max: 100, hint: 'e.g. Completed, 2025' }} id="cv-nysc" value={cv.nysc} onChange={(nysc) => change({ ...cv, nysc })} />
              </section>
            ),
            <EntryList key={section.key} section={section} entries={cv[section.key] as Entry[]} extra={extras[section.key]} onChange={(entries) => change({ ...cv, [section.key]: entries })} />,
          ])}
        </div>

        {/* Always on the page when printing, so printing from Edit gives the CV too */}
        <div className={`flex-col gap-4 xl:sticky xl:top-0 xl:flex xl:max-h-[calc(100dvh-9rem)] xl:overflow-y-auto print:static print:block print:max-h-none ${preview ? 'flex' : 'hidden'}`}>
          <fieldset className="print:hidden">
            <legend className="mb-2 font-semibold">Template</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(TEMPLATES) as TemplateName[]).map((key) => (
                <label key={key} className="option justify-center gap-1.5 px-1 font-semibold">
                  <input type="radio" name="cv-template" checked={template === key} onChange={() => pick(key)} className="radio" />
                  {TEMPLATES[key].label}
                </label>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">{TEMPLATES[template].about}</p>
          </fieldset>
          <Paper cv={cv} template={template} />
        </div>
      </div>

      {/* The page's scrolling area has space below (pb-24, lg:pb-32): the negative bottom puts this bar on the very edge */}
      <div className="sticky -bottom-24 z-10 -mx-1 flex flex-col gap-2 border-t border-line bg-page px-1 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:-bottom-32 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <p role="status" className={`text-sm font-semibold ${problem ? 'text-danger-text' : 'text-muted'}`}>{problem || (dirty ? 'You have changes that are not saved.' : saved ? 'Saved.' : '')}</p>
        <div className="flex gap-3 sm:ml-auto">
          <button type="button" onClick={download} disabled={making} className="btn-outline sm:w-auto sm:px-6">{making ? 'Making PDF...' : 'Download PDF'}</button>
          <button type="button" onClick={save} disabled={busy || !dirty} className="btn-main sm:w-auto sm:px-8">{busy ? 'Saving...' : 'Save CV'}</button>
        </div>
      </div>
    </div>
  )
}
