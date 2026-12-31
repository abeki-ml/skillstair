import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { get, keepDraft, readDraft, savePortfolioDraft, saveProfile, send, uploadPortfolioPicture, userNow, type Row } from '../api'
import { Avatar, LoadError } from './Welcome'

// Portfolio details (/portfolio/edit). Private: the learner types a draft here. Nothing new is public until they press Publish.
// The draft is kept on this device at once and sent to the server after a short pause.

type Field = { name: string; label: string; max: number; hint: string; type?: 'email' | 'tel' | 'url' | 'long' } // hint = the example in the empty box
type Section = { key: string; title: string; one: string; most: number; fields: Field[] }
type Entry = Record<string, string>
type Draft = Row

const long = (name: string, label: string, hint: string): Field => ({ name, label, max: 600, type: 'long', hint })
const web = (name: string, label: string, hint: string): Field => ({ name, label, max: 300, type: 'url', hint })
const dates: Field[] = [
  { name: 'start', label: 'Start year', max: 30, hint: 'e.g. 2022' },
  { name: 'end', label: 'End year', max: 30, hint: 'e.g. 2025' },
]

const ABOUT: Field[] = [
  { name: 'name', label: 'Name', max: 80, hint: 'e.g. Amina Bello' },
  { name: 'headline', label: 'Headline', max: 120, hint: 'e.g. Data analyst who enjoys market data' },
  { name: 'story', label: 'Short story', max: 1000, type: 'long', hint: "e.g. I started learning data to understand prices in my family's shop." },
  { name: 'city', label: 'City', max: 100, hint: 'e.g. Kano' },
]
const ROLE: Field = { name: 'role_wanted', label: 'Role wanted', max: 120, hint: 'e.g. Junior data analyst' }
const PRIVATE_CONTACT: Field[] = [
  { name: 'phone', label: 'Phone', max: 40, type: 'tel', hint: 'e.g. 0800 000 0000' },
  { name: 'email', label: 'Email', max: 120, type: 'email', hint: 'e.g. amina@example.com' },
  { name: 'whatsapp', label: 'WhatsApp', max: 40, type: 'tel', hint: 'e.g. 0800 000 0000' },
]
const PROFILES: Field[] = [web('linkedin', 'LinkedIn', 'e.g. linkedin.com/in/your-name'), web('github', 'GitHub', 'e.g. github.com/your-name')]

// The boxes of one project (an approved one has no title box: its title is fixed)
const PROJECT: Field[] = [
  { name: 'title', label: 'Project title', max: 120, hint: 'e.g. Shop sales tracker' },
  long('problem', 'Problem', 'e.g. The owner did not know which goods sold best'),
  long('data', 'Data', 'e.g. Three months of sales written in a notebook'),
  long('method', 'Method', 'e.g. Cleaned the records and compared weekly totals'),
  long('result', 'Result', 'e.g. Found the five goods that made most of the money'),
  { name: 'tools', label: 'Tools', max: 200, hint: 'e.g. Excel, Python' },
  web('code_link', 'Code link', 'e.g. github.com/your-name/project'),
  web('live_link', 'Live link', 'e.g. your-site.com'),
]

const experienceFields = (role: string, place: string, did: string): Field[] => [
  { name: 'role', label: 'Role', max: 120, hint: role }, { name: 'organisation', label: 'Organisation', max: 120, hint: place }, ...dates, long('details', 'What you did', did),
]

// The lists, with the same limits as the backend (main.py)
const SECTIONS: Section[] = [
  { key: 'links', title: 'Other links', one: 'link', most: 20, fields: [{ name: 'label', label: 'Name of the link', max: 60, hint: 'e.g. My writing' }, web('address', 'Address', 'e.g. example.com/my-page')] },
  { key: 'projects', title: 'Projects you add', one: 'project', most: 20, fields: PROJECT },
  { key: 'skills', title: 'Skills', one: 'skill', most: 40, fields: [{ name: 'name', label: 'Skill', max: 60, hint: 'e.g. Data cleaning' }] },
  { key: 'experience', title: 'Experience', one: 'experience', most: 20, fields: experienceFields('e.g. Sales assistant', 'e.g. Family provisions shop', 'e.g. Kept the daily sales records') },
  { key: 'volunteering', title: 'Volunteering', one: 'volunteer role', most: 20, fields: experienceFields('e.g. Volunteer tutor', 'e.g. Community library', 'e.g. Taught basic computer skills on Saturdays') },
  { key: 'education', title: 'Education', one: 'education', most: 20,
    fields: [{ name: 'school', label: 'School or provider', max: 120, hint: 'e.g. Bayero University Kano' }, { name: 'course', label: 'Course', max: 120, hint: 'e.g. Economics' },
      { name: 'qualification', label: 'Qualification', max: 120, hint: 'e.g. BSc' }, ...dates, long('details', 'Details', 'e.g. Final year project on market prices')] },
  { key: 'certificates', title: 'Certificates', one: 'certificate', most: 20,
    fields: [{ name: 'name', label: 'Certificate', max: 120, hint: 'e.g. First aid certificate' }, { name: 'issuer', label: 'Given by', max: 120, hint: 'e.g. Nigerian Red Cross' },
      { name: 'year', label: 'Year', max: 30, hint: 'e.g. 2025' }, web('link', 'Link', 'e.g. example.com/check')] },
  { key: 'awards', title: 'Awards', one: 'award', most: 20,
    fields: [{ name: 'title', label: 'Award', max: 120, hint: 'e.g. Best student in mathematics' }, { name: 'year', label: 'Year', max: 30, hint: 'e.g. 2024' }, long('details', 'Details', 'e.g. Chosen from the whole year group')] },
  { key: 'languages', title: 'Languages', one: 'language', most: 20,
    fields: [{ name: 'name', label: 'Language', max: 60, hint: 'e.g. Hausa' }, { name: 'level', label: 'How well', max: 40, hint: 'e.g. Fluent' }] },
]
const [LINKS, PROJECTS, SKILLS, EXPERIENCE, VOLUNTEERING, EDUCATION, CERTIFICATES, AWARDS, LANGUAGES] = SECTIONS

// A name for one entry on this screen only, so React keeps each box with its entry (the backend ignores it)
const newId = () => Math.random().toString(36).slice(2)
function withIds(draft: Draft): Draft {
  const copy = { ...draft }
  for (const section of SECTIONS) copy[section.key] = (draft[section.key] as Entry[]).map((entry) => ({ ...entry, id: entry.id ?? newId() }))
  return copy
}

// Puts "https://" in front of a web address typed without it. (main.py does the same and refuses anything that is not a web link.)
function withHttps(value: string) {
  const text = value.trim()
  const bare = text.replace(/^https?:\/\//i, '')
  return bare !== text || /^[^\s/:@?#]+\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text) ? `https://${bare}` : value
}

// Makes a chosen picture small (at most 1600 wide or tall, JPEG under 2 MB). Drawing it again also leaves out the location.
async function smallPicture(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.85, 0.65, 0.45]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= 2 * 1024 * 1024) return blob
  }
  throw new Error('too big')
}

// One labelled box (a bigger one for long text)
function Box({ field, id, value, onChange, focus }: { field: Field; id: string; value: string; onChange: (value: string) => void; focus?: boolean }) {
  const wide = field.type === 'long'
  const badLink = field.type === 'url' && value.trim() !== '' && !/^https:\/\/\S+$/.test(withHttps(value))
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${wide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={id} className="text-sm font-semibold">{field.label}</label>
      {wide ? (
        <textarea id={id} placeholder={field.hint} value={value} maxLength={field.max} rows={3} onChange={(e) => onChange(e.target.value)} className="input h-auto py-3" />
      ) : (
        <input id={id} type={field.type === 'url' ? 'text' : (field.type ?? 'text')} inputMode={field.type === 'url' ? 'url' : undefined} autoCapitalize={field.type === 'url' ? 'none' : undefined}
          placeholder={field.hint} value={value} maxLength={field.max} autoFocus={focus} onChange={(e) => onChange(e.target.value)} className="input"
          onBlur={() => field.type === 'url' && withHttps(value) !== value && onChange(withHttps(value))} />
      )}
      {badLink && <p className="text-sm text-muted">Type a web address, like example.com/page.</p>}
    </div>
  )
}

// The picture of a project: add, change or remove it
function Picture({ id, url, has, onUpload, onRemove }: { id: string; url: string; has: boolean; onUpload: (file: File) => Promise<void>; onRemove: () => void }) {
  const [busy, setBusy] = useState(false)

  // Uploads the chosen file (the same file can be chosen again after a failure)
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    await onUpload(file)
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <span className="text-sm font-semibold">Screenshot</span>
      {has && url && <img src={url} alt="Your project screenshot" className="max-h-56 w-fit max-w-full rounded-xl border border-line" />}
      {has && !url && <p className="text-sm text-muted">A picture is saved. It can't be shown right now.</p>}
      <div className="flex flex-wrap gap-2">
        <label htmlFor={id} className="btn-outline w-auto cursor-pointer px-5 focus-within:outline-3">
          <ImagePlus size={18} aria-hidden="true" />{busy ? 'Uploading...' : has ? 'Change picture' : 'Add picture'}
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} className="sr-only" />
        </label>
        {has && <button type="button" onClick={onRemove} className="btn-outline w-auto px-5">Remove picture</button>}
      </div>
    </div>
  )
}

// One list with its boxes, and the buttons to add and remove entries
function EntryList({ section, entries, onChange, picture }: { section: Section; entries: Entry[]; onChange: (entries: Entry[]) => void; picture?: (entry: Entry) => React.ReactNode }) {
  const [added, setAdded] = useState('')

  // Adds an empty entry and puts the cursor in its first box
  function add() {
    const id = newId()
    setAdded(id)
    onChange([...entries, { id, ...Object.fromEntries(section.fields.map((field) => [field.name, ''])), ...(picture ? { screenshot: '' } : {}) }])
  }

  // Removes an entry (asks first when something is written in it)
  function remove(entry: Entry) {
    const written = Object.entries(entry).some(([name, value]) => name !== 'id' && value.trim())
    if (written && !window.confirm(`Remove this ${section.one}?`)) return
    onChange(entries.filter((other) => other.id !== entry.id))
  }

  return (
    <section className="card flex flex-col gap-4" aria-labelledby={`pf-${section.key}`}>
      <h2 id={`pf-${section.key}`} className="h3">{section.title}</h2>
      {entries.length === 0 && <p className="text-muted">Nothing here yet.</p>}
      <ol className="flex flex-col divide-y divide-line">
        {entries.map((entry, at) => (
          <li key={entry.id} className="flex flex-col gap-3 py-4 first:pt-0">
            <div className={`grid gap-3 ${section.fields.length > 1 ? 'sm:grid-cols-2' : ''}`}>
              {section.fields.map((field, n) => (
                <Box key={field.name} field={field} id={`${entry.id}-${field.name}`} value={entry[field.name]} focus={n === 0 && entry.id === added}
                  onChange={(value) => onChange(entries.map((other) => (other.id === entry.id ? { ...other, [field.name]: value } : other)))} />
              ))}
              {picture?.(entry)}
            </div>
            <button type="button" onClick={() => remove(entry)} aria-label={`Remove ${section.one} ${at + 1}`} className="flex min-h-11 w-fit items-center gap-2 self-end rounded-xl px-3 text-sm font-semibold text-danger-text hover:bg-danger-tint">
              <Trash2 size={18} aria-hidden="true" />Remove
            </button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={add} disabled={entries.length >= section.most} className="btn-outline sm:w-auto sm:self-start sm:px-5"><Plus size={18} aria-hidden="true" />Add {section.one}</button>
    </section>
  )
}

// The form itself, once the details are loaded. "start" = what the server (or this device) had.
function Form({ user, info, start, unsaved, offline }: { user: string; info: Row; start: Draft; unsaved: boolean; offline: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => withIds(start))
  const [meta, setMeta] = useState<Row>(info)
  const [images, setImages] = useState<Record<string, string>>(info.images)
  const [status, setStatus] = useState(offline ? "You're seeing the copy kept on this device." : '')
  const [problem, setProblem] = useState('')
  const [slug, setSlug] = useState<string>(info.slug)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(draft)
  const version = useRef(unsaved ? 1 : 0)
  const saved = useRef(0)
  const queue = useRef(Promise.resolve(true))
  const metaRef = useRef(meta)
  useEffect(() => {
    metaRef.current = meta
  }, [meta])

  // Sends the draft to the server if it changed. One save at a time, so an older one never lands after a newer one.
  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const sending = version.current
      if (sending === saved.current) return true
      try {
        await savePortfolioDraft(latest.current)
        saved.current = sending
        keepDraft(user, { info: metaRef.current, draft: latest.current, unsaved: version.current !== sending })
        setStatus('Draft saved.')
        return true
      } catch (err) {
        setStatus(`${(err as Error).message} Your changes are kept on this device and we'll try again.`)
        return false
      }
    })
    return queue.current
  }, [user])

  // Changes the draft: kept on this device at once, sent after a short pause
  function change(edit: (draft: Draft) => Draft) {
    const next = edit(latest.current)
    latest.current = next
    version.current += 1
    setDraft(next)
    setStatus('Saving...')
    keepDraft(user, { info: metaRef.current, draft: next, unsaved: true })
  }
  const set = (name: string, value: unknown) => change((old) => ({ ...old, [name]: value }))

  useEffect(() => {
    const timer = window.setTimeout(flush, 1500)
    return () => window.clearTimeout(timer)
  }, [draft, flush])

  // Tries again when the internet comes back, every 20 seconds, and when leaving this screen
  useEffect(() => {
    window.addEventListener('online', flush)
    const again = window.setInterval(flush, 20_000)
    return () => {
      window.removeEventListener('online', flush)
      window.clearInterval(again)
      flush()
    }
  }, [flush])

  // Makes a picture small, uploads it and puts its name in the draft
  async function upload(file: File, put: (old: Draft, path: string) => Draft) {
    setProblem('')
    try {
      const small = await smallPicture(file)
      const stored = await uploadPortfolioPicture(small)
      setImages((old) => ({ ...old, [stored.path]: stored.url }))
      change((old) => put(old, stored.path))
    } catch (err) {
      const message = (err as Error).message
      setProblem(message === 'too big' || message === 'no canvas' || (err as Error).name === 'InvalidStateError' ? "We couldn't use that picture. Try a JPG or PNG." : message)
    }
  }

  // Runs one button press (publish, make private, change link) and says what happened
  async function act(work: () => Promise<string>) {
    setBusy(true)
    setProblem('')
    setNote('')
    try {
      setNote(await work())
    } catch (err) {
      setProblem((err as Error).message)
    }
    setBusy(false)
  }

  // Saves the draft first, then publishes exactly that
  const publish = () => act(async () => {
    if (!(await flush())) throw new Error('Your latest changes are not saved yet, so nothing was published.')
    const answer = await send('POST', '/api/my-portfolio/publish')
    setMeta(answer)
    setImages(answer.images)
    return 'Published. Your portfolio is public.'
  })

  const hide = () => act(async () => {
    await saveProfile({ portfolio_public: false })
    setMeta((old) => ({ ...old, public: false }))
    return 'Your portfolio is private now.'
  })

  const rename = () => act(async () => {
    const answer = await send('PUT', '/api/my-portfolio/slug', { slug })
    setSlug(answer.slug)
    setMeta((old) => ({ ...old, slug: answer.slug }))
    return 'Link saved. Your old links still work.'
  })

  const auto = meta.auto
  const filled = (...names: string[]) => names.some((name) => (Array.isArray(draft[name]) ? draft[name].length > 0 : Boolean(draft[name])))
  const parts = [filled('photo', 'name', 'headline', 'story', 'city'), filled('role_wanted', 'remote', 'onsite', 'internship'), filled('phone', 'email', 'whatsapp', 'linkedin', 'github', 'links'),
    filled('projects') || auto.projects.length > 0, filled('skills') || auto.skills.length > 0, filled('experience'), filled('volunteering'), filled('education'),
    filled('certificates') || Boolean(auto.certificate_id), filled('awards'), filled('languages')]
  const done = parts.filter(Boolean).length
  const boxes = (fields: Field[]) => fields.map((field) => <Box key={field.name} field={field} id={`pf-${field.name}`} value={draft[field.name]} onChange={(value) => set(field.name, value)} />)
  const list = (section: Section, picture?: (entry: Entry) => React.ReactNode) => <EntryList section={section} entries={draft[section.key]} onChange={(entries) => set(section.key, entries)} picture={picture} />
  const address = `${window.location.origin}/p/${meta.slug}`

  return (
    <div className="page-narrow">
      <header className="flex flex-col gap-2">
        <Link to="/portfolio" className="link w-fit">Back to my portfolio</Link>
        <h1 className="h1">Portfolio details</h1>
        <p className="text-muted">Every box can be left blank. Nothing new is public until you publish.</p>
        <label htmlFor="pf-progress" className="text-sm font-semibold">{done} of {parts.length} sections started</label>
        <progress id="pf-progress" value={done} max={parts.length} className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:bg-accent" />
        <p role="status" className="min-h-5 text-sm text-muted">{status}</p>
      </header>

      {meta.taken_down && <p role="alert" className="card font-semibold text-danger-text">An admin took your portfolio down, so nobody can see it. Reason: {meta.takedown_reason}</p>}

      <section className="card flex flex-col gap-3" aria-labelledby="pf-about">
        <h2 id="pf-about" className="h3">About</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={draft.name || 'Me'} url={draft.photo ? images[draft.photo] : meta.avatar_url} size={72} />
          <label htmlFor="pf-photo" className="btn-outline w-auto cursor-pointer px-5 focus-within:outline-3">
            <ImagePlus size={18} aria-hidden="true" />Choose a photo
            <input id="pf-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) upload(file, (old, path) => ({ ...old, photo: path })) }} />
          </label>
          {draft.photo && <button type="button" onClick={() => set('photo', '')} className="btn-outline w-auto px-5">Use my profile photo</button>}
        </div>
        {boxes(ABOUT)}
      </section>

      <section className="card flex flex-col gap-3" aria-labelledby="pf-work">
        <h2 id="pf-work" className="h3">Open to work</h2>
        {boxes([ROLE])}
        <fieldset className="flex flex-wrap gap-x-5">
          <legend className="sr-only">Kind of work you want</legend>
          {([['remote', 'Remote'], ['onsite', 'On-site'], ['internship', 'Internship']] as const).map(([name, label]) => (
            <label key={name} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={draft[name]} onChange={(e) => set(name, e.target.checked)} className="check" />{label}
            </label>
          ))}
        </fieldset>
      </section>

      <section className="card flex flex-col gap-3" aria-labelledby="pf-contact">
        <h2 id="pf-contact" className="h3">Contact</h2>
        <p className="text-sm text-muted">Anything you type here becomes public when you publish.</p>
        {PRIVATE_CONTACT.map((field) => {
          const fromCv: string = meta.cv_contact[field.name === 'email' ? 'email' : 'phone']
          return (
            <div key={field.name} className="flex flex-col gap-1">
              {boxes([field])}
              {fromCv && draft[field.name] !== fromCv && (
                <button type="button" onClick={() => set(field.name, fromCv)} className="link w-fit text-sm">Use my CV {field.name === 'email' ? 'email' : 'phone number'}</button>
              )}
            </div>
          )
        })}
        {boxes(PROFILES)}
      </section>
      {list(LINKS)}

      {auto.projects.length > 0 && (
        <section className="card flex flex-col gap-4" aria-labelledby="pf-approved">
          <h2 id="pf-approved" className="h3">Reviewed by Skillstair</h2>
          {auto.projects.map((project: Row) => {
            const extra: Entry = draft.approved[project.id] ?? {}
            const put = (old: Draft, name: string, value: string) => ({ ...old, approved: { ...old.approved, [project.id]: { ...old.approved[project.id], [name]: value } } })
            return (
              <div key={project.id} className="flex flex-col gap-3 border-t border-line pt-4">
                <h3 className="font-semibold">{project.title}</h3>
                <p className="text-sm text-muted">{project.brief}</p>
                <p className="text-sm text-muted">Skillstair reviewed the project you sent. The words you add below are yours.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PROJECT.slice(1).map((field) => <Box key={field.name} field={field} id={`pf-${project.id}-${field.name}`} value={extra[field.name] ?? ''} onChange={(value) => change((old) => put(old, field.name, value))} />)}
                  <Picture id={`pf-${project.id}-shot`} has={Boolean(extra.screenshot)} url={images[extra.screenshot]} onRemove={() => change((old) => put(old, 'screenshot', ''))}
                    onUpload={(file) => upload(file, (old, path) => put(old, 'screenshot', path))} />
                </div>
              </div>
            )
          })}
        </section>
      )}
      {list(PROJECTS, (entry) => {
        const put = (old: Draft, path: string) => ({ ...old, projects: old.projects.map((other: Entry) => (other.id === entry.id ? { ...other, screenshot: path } : other)) })
        return <Picture id={`${entry.id}-shot`} has={Boolean(entry.screenshot)} url={images[entry.screenshot]} onRemove={() => change((old) => put(old, ''))} onUpload={(file) => upload(file, put)} />
      })}

      {auto.skills.length > 0 && <p className="text-sm text-muted">Added for you from finished modules: {auto.skills.join(', ')}.</p>}
      {list(SKILLS)}
      {list(EXPERIENCE)}
      {list(VOLUNTEERING)}
      {list(EDUCATION)}
      {auto.certificate_id && <p className="text-sm text-muted">Your Skillstair {auto.track} certificate ({auto.certificate_id}) is added for you.</p>}
      {list(CERTIFICATES)}
      {list(AWARDS)}
      {list(LANGUAGES)}

      <section className="card flex flex-col gap-3" aria-labelledby="pf-publish">
        <h2 id="pf-publish" className="h3">{meta.public && !meta.taken_down ? 'Your portfolio is public' : 'Your portfolio is private'}</h2>
        <label htmlFor="pf-slug" className="text-sm font-semibold">Your link name</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="pf-slug" value={slug} maxLength={40} autoCapitalize="none" spellCheck={false} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))} placeholder="e.g. amina-bello" className="input" />
          <button type="button" onClick={rename} disabled={busy || slug === meta.slug} className="btn-outline shrink-0 sm:w-auto sm:px-5">Save link</button>
        </div>
        <p className="text-sm text-muted [overflow-wrap:anywhere]">{address}</p>
        <p className="text-sm text-muted">For now the public page shows your name, photo, skills, approved projects and certificate. The other details appear when the new page design is ready.</p>
        {problem && <p role="alert" className="text-sm font-semibold text-danger-text">{problem}</p>}
        <p role="status" className="text-sm font-semibold">{note}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={publish} disabled={busy || meta.taken_down} className="btn-main sm:w-auto sm:px-8">{busy ? 'Working...' : meta.published ? 'Publish changes' : 'Publish'}</button>
          {meta.public && !meta.taken_down && <Link to={`/p/${meta.slug}`} className="btn-outline sm:w-auto sm:px-6">View public page</Link>}
          {meta.public && <button type="button" onClick={hide} disabled={busy} className="btn-outline sm:w-auto sm:px-6">Make it private</button>}
        </div>
      </section>
      {problem && <p role="alert" className="card sticky bottom-3 text-sm font-semibold text-danger-text">{problem}</p>}
    </div>
  )
}

// Loads the details (or the copy on this device when there is no internet), then shows the form
export default function PortfolioForm() {
  const user = userNow()
  const [ready, setReady] = useState<{ info: Row; start: Draft; unsaved: boolean; offline: boolean } | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stopped = false
    const kept = readDraft(user)
    get('/api/my-portfolio')
      .then((info: Row) => {
        if (!stopped) setReady({ info, start: kept?.unsaved ? kept.draft : info.draft, unsaved: Boolean(kept?.unsaved), offline: false })
      })
      .catch((err: Error) => {
        if (stopped) return
        if (kept) setReady({ info: kept.info, start: kept.draft, unsaved: Boolean(kept.unsaved), offline: true })
        else setError(err.message)
      })
    return () => {
      stopped = true
    }
  }, [user, attempt])

  if (error) return <div className="page-narrow"><LoadError text={error} retry={() => { setError(''); setAttempt(attempt + 1) }} /></div>
  if (!ready) return <div className="page-narrow" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="h-40 rounded-3xl skeleton" /><div className="h-40 rounded-3xl skeleton" /></div>
  return <Form user={user} {...ready} />
}
