import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { get, send, useGet, type Row } from '../api'
import { LoadError } from './Welcome'

// CV builder (/cv). Private: only the signed-in learner can load or save it. Nothing is written for the learner.

type Field = { name: string; label: string; max: number; type?: 'email' | 'tel' | 'url' | 'long' }
type Section = { key: string; title: string; one: string; most: number; empty: string; fields: Field[] }
type Entry = Record<string, string>
type Cv = { contact: Entry; summary: string; [list: string]: Entry[] | Entry | string }

// The contact boxes
const CONTACT: Field[] = [
  { name: 'name', label: 'Full name', max: 80 },
  { name: 'email', label: 'Email', max: 120, type: 'email' },
  { name: 'phone', label: 'Phone', max: 40, type: 'tel' },
  { name: 'location', label: 'Location', max: 100 },
]

const details: Field = { name: 'details', label: 'Details', max: 600, type: 'long' }
const dates: Field[] = [
  { name: 'start', label: 'Start', max: 30 },
  { name: 'end', label: 'End', max: 30 },
]

// The lists of the CV, in the fixed order of the CV. The limits are the same as in the backend (main.py).
const SECTIONS: Section[] = [
  { key: 'education', title: 'Education', one: 'education', most: 20, empty: 'Schools, courses and training you have done.',
    fields: [{ name: 'school', label: 'School or provider', max: 120 }, { name: 'qualification', label: 'Qualification or course', max: 120 }, ...dates, details] },
  { key: 'experience', title: 'Experience', one: 'experience', most: 20, empty: 'Jobs, internships and volunteer work.',
    fields: [{ name: 'role', label: 'Role', max: 120 }, { name: 'organisation', label: 'Organisation', max: 120 }, ...dates, details] },
  { key: 'projects', title: 'Projects', one: 'project', most: 20, empty: 'Work you made and can talk about.',
    fields: [{ name: 'title', label: 'Project title', max: 120 }, { name: 'link', label: 'Link (https://)', max: 300, type: 'url' }, details] },
  { key: 'skills', title: 'Skills', one: 'skill', most: 40, empty: 'Things you can do, one in each box.',
    fields: [{ name: 'name', label: 'Skill', max: 60 }] },
  { key: 'languages', title: 'Languages', one: 'language', most: 20, empty: 'Languages you speak or write.',
    fields: [{ name: 'name', label: 'Language', max: 60 }, { name: 'level', label: 'How well', max: 40 }] },
  { key: 'links', title: 'Links', one: 'link', most: 20, empty: 'Your website, GitHub, LinkedIn or other pages.',
    fields: [{ name: 'label', label: 'Name of the link', max: 60 }, { name: 'address', label: 'Address (https://)', max: 300, type: 'url' }] },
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

// Changes not saved yet are kept while the app is open, so going to another screen does not lose them (only for the same learner)
let unsaved: { user: string; cv: Cv } | null = null

// One labelled box (a bigger one for long text)
function Box({ field, id, value, onChange, focus }: { field: Field; id: string; value: string; onChange: (value: string) => void; focus?: boolean }) {
  const long = field.type === 'long'
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${long ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={id} className="text-sm font-semibold">{field.label}</label>
      {long ? (
        <textarea id={id} value={value} maxLength={field.max} rows={3} onChange={(e) => onChange(e.target.value)} className="input h-auto py-3" />
      ) : (
        <input id={id} type={field.type ?? 'text'} value={value} maxLength={field.max} autoFocus={focus} onChange={(e) => onChange(e.target.value)} className="input" />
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

// A link on the finished CV (only https addresses can be clicked)
function CvAddress({ address }: { address: string }) {
  return address.startsWith('https://') ? <a href={address} target="_blank" rel="noreferrer" className="break-all text-link underline">{address}</a> : <span className="break-all">{address}</span>
}

// The finished CV, as it is printed. Empty boxes and empty sections are left out.
function Paper({ cv }: { cv: Cv }) {
  const list = (key: string) => (cv[key] as Entry[]).filter(filled)
  const contact = [cv.contact.email, cv.contact.phone, cv.contact.location].filter((value) => value.trim())
  const blank = !filled(cv.contact) && !cv.summary.trim() && SECTIONS.every((section) => list(section.key).length === 0)
  const join = (parts: string[], mark: string) => parts.filter((part) => part.trim()).join(mark)
  const part = 'flex flex-col gap-3 border-t border-line pt-4'

  if (blank) return <p className="card text-muted">Your CV is empty. Fill in a few boxes under Edit, then come back here.</p>
  return (
    <article className="card flex flex-col gap-5 [overflow-wrap:anywhere] lg:p-10 print:border-0 print:p-0">
      <header>
        {cv.contact.name.trim() && <h2 className="h1">{cv.contact.name}</h2>}
        {contact.length > 0 && <p className="mt-1 text-muted">{contact.join(' · ')}</p>}
      </header>
      {cv.summary.trim() && <p className="whitespace-pre-line">{cv.summary}</p>}
      {list('education').length > 0 && (
        <section className={part}>
          <h3 className="h3">Education</h3>
          {list('education').map((e) => (
            <div key={e.id} className="break-inside-avoid">
              <p className="font-semibold">{join([e.qualification, e.school], ', ')}</p>
              <p className="text-sm text-muted">{join([e.start, e.end], ' to ')}</p>
              {e.details.trim() && <p className="mt-1 whitespace-pre-line">{e.details}</p>}
            </div>
          ))}
        </section>
      )}
      {list('experience').length > 0 && (
        <section className={part}>
          <h3 className="h3">Experience</h3>
          {list('experience').map((e) => (
            <div key={e.id} className="break-inside-avoid">
              <p className="font-semibold">{join([e.role, e.organisation], ', ')}</p>
              <p className="text-sm text-muted">{join([e.start, e.end], ' to ')}</p>
              {e.details.trim() && <p className="mt-1 whitespace-pre-line">{e.details}</p>}
            </div>
          ))}
        </section>
      )}
      {list('projects').length > 0 && (
        <section className={part}>
          <h3 className="h3">Projects</h3>
          {list('projects').map((p) => (
            <div key={p.id} className="break-inside-avoid">
              <p className="font-semibold">{p.title}</p>
              {p.link.trim() && <p className="text-sm"><CvAddress address={p.link.trim()} /></p>}
              {p.details.trim() && <p className="mt-1 whitespace-pre-line">{p.details}</p>}
            </div>
          ))}
        </section>
      )}
      {list('skills').length > 0 && (
        <section className={part}>
          <h3 className="h3">Skills</h3>
          <p>{list('skills').map((s) => s.name).join(' · ')}</p>
        </section>
      )}
      {list('languages').length > 0 && (
        <section className={part}>
          <h3 className="h3">Languages</h3>
          <p>{list('languages').map((l) => join([l.name, l.level], ': ')).join(' · ')}</p>
        </section>
      )}
      {list('links').length > 0 && (
        <section className={part}>
          <h3 className="h3">Links</h3>
          <ul className="flex flex-col gap-1">
            {list('links').map((l) => <li key={l.id}>{l.label.trim() && <span className="font-semibold">{l.label}: </span>}<CvAddress address={l.address.trim()} /></li>)}
          </ul>
        </section>
      )}
    </article>
  )
}

// The builder page
export default function CV() {
  const { data: me } = useGet('/api/me')
  const { data: earned } = useGet('/api/portfolio')
  const [cv, setCv] = useState<Cv | null>(null)
  const [dirty, setDirty] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [problem, setProblem] = useState('')
  const [loadProblem, setLoadProblem] = useState('')
  const [attempt, setAttempt] = useState(0)
  const user: string = me?.id ?? ''

  // Loads the CV once (always fresh from the backend, never an old remembered answer), or brings back the unsaved changes
  useEffect(() => {
    if (!user) return
    let gone = false
    const kept = unsaved?.user === user ? unsaved.cv : null
    const request = kept ? Promise.resolve(kept) : get('/api/cv').then((data) => withIds(data as Cv))
    request.then(
      (data) => {
        if (gone) return
        setCv(data)
        setDirty(Boolean(kept))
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

  // Skills and approved projects the learner really earned here, leaving out the ones already on the CV
  const has = (key: string, name: string, value: string) => (cv[key] as Entry[]).some((entry) => entry[name].trim() === value.trim())
  const extras: Record<string, { label: string; add: Entry[] }> = {
    skills: {
      label: 'Add my Skillstair skills',
      add: (earned?.skills ?? []).map((skill: string) => skill.slice(0, 60)).filter((skill: string) => !has('skills', 'name', skill)).map((skill: string) => ({ id: newId(), name: skill })),
    },
    projects: {
      label: 'Add my Skillstair projects',
      add: (earned?.projects ?? []).filter((p: Row) => !has('projects', 'title', p.title.slice(0, 120))).map((p: Row) => {
        const link = String(p.submission ?? '').trim()
        return { id: newId(), title: p.title.slice(0, 120), link: /^https:\/\/\S{1,292}$/.test(link) ? link : '', details: '' }
      }),
    },
  }
  const tab = (on: boolean) => `flex min-h-11 flex-1 items-center justify-center rounded-lg px-5 text-sm font-semibold ${on ? 'bg-card text-ink shadow-card' : 'text-muted hover:text-ink'}`

  return (
    <div className="page-narrow">
      <div className="flex flex-col gap-3 print:hidden">
        <div>
          <Link to="/portfolio" className="link text-sm">Back to portfolio</Link>
          <h1 className="h1">Your CV</h1>
          <p className="mt-1 text-muted">Only you can see this. It is not part of your public portfolio.</p>
        </div>
        <div className="flex w-full gap-1 rounded-xl bg-soft p-1 sm:w-72" role="group" aria-label="Edit or preview">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={tab(!preview)}>Edit</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={tab(preview)}>Preview</button>
        </div>
      </div>

      {!preview && (
        <div className="flex flex-col gap-4 lg:gap-6 print:hidden">
          <section className="card flex flex-col gap-4" aria-labelledby="cv-contact">
            <h2 id="cv-contact" className="h3">Contact</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONTACT.map((field) => <Box key={field.name} field={field} id={`contact-${field.name}`} value={cv.contact[field.name]} onChange={(value) => change({ ...cv, contact: { ...cv.contact, [field.name]: value } })} />)}
            </div>
          </section>
          <section className="card flex flex-col gap-3">
            <label htmlFor="cv-summary" className="h3">Summary</label>
            <p id="cv-summary-hint" className="text-muted">A few lines, in your own words, about who you are and the work you want.</p>
            <textarea id="cv-summary" aria-describedby="cv-summary-hint" value={cv.summary} maxLength={1000} rows={4} onChange={(e) => change({ ...cv, summary: e.target.value })} className="input h-auto py-3" />
          </section>
          {SECTIONS.map((section) => (
            <EntryList key={section.key} section={section} entries={cv[section.key] as Entry[]} extra={extras[section.key]} onChange={(entries) => change({ ...cv, [section.key]: entries })} />
          ))}
        </div>
      )}

      {/* Always on the page when printing, so printing from Edit gives the CV too */}
      <div className={preview ? '' : 'hidden print:block'}>
        <Paper cv={cv} />
      </div>

      {/* The page's scrolling area has space below (pb-24, lg:pb-32): the negative bottom puts this bar on the very edge */}
      <div className="sticky -bottom-24 z-10 -mx-1 flex flex-col gap-2 border-t border-line bg-page px-1 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:-bottom-32 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <p role="status" className={`text-sm font-semibold ${problem ? 'text-danger-text' : 'text-muted'}`}>{problem || (dirty ? 'You have changes that are not saved.' : saved ? 'Saved.' : '')}</p>
        <div className="flex gap-3 sm:ml-auto">
          {preview && <button type="button" onClick={() => window.print()} className="btn-outline sm:w-auto sm:px-6">Save as PDF</button>}
          <button type="button" onClick={save} disabled={busy || !dirty} className="btn-main sm:w-auto sm:px-8">{busy ? 'Saving...' : 'Save CV'}</button>
        </div>
      </div>
    </div>
  )
}
