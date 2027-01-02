import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Moon, Pencil, Smartphone, Sun } from 'lucide-react'
import { hot, playChime, removePhoto, savePhoto, saveProfile, setTheme, soundIsOn, useGet, useTheme, useToast, whoAmI, xpOf, type Row } from '../api'
import { GoalChoices, HoursChoices, Toast } from './ChooseTrack'
import { Tally } from './Learn'
import { Avatar, LoadError } from './Welcome'

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_SMALL_BYTES = 100 * 1024

// Makes a canvas into a picture file (or nothing when the browser cannot make that kind)
function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

// Cuts the middle square out of the chosen picture, shrinks it to 256 x 256 and saves it as WebP (JPEG if the browser cannot do WebP).
// It tries a lower quality until the file is under 100 KB. No library: only the canvas the browser already has.
async function smallSquarePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256)
  bitmap.close()
  for (const type of ['image/webp', 'image/jpeg']) {
    for (const quality of [0.85, 0.7, 0.55, 0.4, 0.25]) {
      const blob = await canvasToBlob(canvas, type, quality)
      if (!blob || blob.type !== type) break // this browser cannot make this kind: try the next kind
      if (blob.size <= MAX_SMALL_BYTES) return blob
    }
  }
  throw new Error('too big')
}

// "January 2026" from the date the profile was made
const memberSince = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '')

// The Profile page: photo, name, sign-in email, track, goal and study hours
// A tiny picture of how a look will appear: a light card, a dark card, or one split half and half.
// The colours are written out here (not tokens) because each picture must always show its own look.
function LookPreview({ value }: { value: 'system' | 'light' | 'dark' }) {
  const light = '#FAFAF8'
  const dark = '#0B1220'
  const background = value === 'light' ? light : value === 'dark' ? dark : `linear-gradient(135deg, ${light} 50%, ${dark} 50%)`
  return (
    <span aria-hidden="true" className="flex h-9 w-full flex-col justify-end gap-1 rounded-lg border border-line-dark p-1.5" style={{ background }}>
      <span className="h-1.5 w-2/3 rounded-full" style={{ background: value === 'dark' ? '#FB923C' : '#0B1533' }} />
      <span className="h-1.5 w-1/2 rounded-full bg-accent" />
    </span>
  )
}

// One on/off setting: its name, one line about it, and the switch
function Switch({ id, label, hint, on, onToggle }: { id: string; label: string; hint: string; on: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id={id} className="font-semibold">{label}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} onClick={onToggle} className="flex h-11 w-14 shrink-0 items-center justify-center">
        <span aria-hidden="true" className={`relative block h-8 w-14 rounded-full border-2 ${on ? 'border-brand bg-brand' : 'border-line-dark bg-soft'}`}>
          <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-card shadow transition-transform ${on ? 'translate-x-6' : ''}`} />
        </span>
      </button>
    </div>
  )
}

export default function Profile() {
  const [sound, setSound] = useState(soundIsOn())
  const { theme: look } = useTheme()
  const { data: me, error, reload } = useGet('/api/me')
  const { data: tracks } = useGet('/api/tracks')
  const { data: learn } = useGet('/api/learn')
  const [email, setEmail] = useState('')
  const [toast, show] = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  // A chosen picture waiting for "Save": the small file and the address to preview it
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoProblem, setPhotoProblem] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [nameProblem, setNameProblem] = useState('')
  const [nameBusy, setNameBusy] = useState(false)

  useEffect(() => {
    whoAmI().then((who) => setEmail(who.email))
  }, [])
  // Free the preview picture from memory when it is replaced or the page closes
  useEffect(() => {
    const url = preview?.url
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [preview])

  if (error) return <LoadError text={error} retry={reload} />
  if (!me || !tracks) return <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-40 rounded-2xl skeleton" /><div className="h-28 rounded-2xl skeleton" /></div>
  const name: string = me.full_name || ''
  const track = tracks.find((t: Row) => t.id === me.track_id)
  const since = memberSince(me.created_at)
  const photoUrl: string = me.avatar_url ?? ''

  // A picture was chosen: check it, make it small and square, and show the round preview
  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same picture again still works
    if (!file) return
    setPhotoProblem('')
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoProblem('Choose a JPG, PNG or WebP picture.')
    if (file.size > MAX_PHOTO_BYTES) return setPhotoProblem('That picture is bigger than 5 MB. Choose a smaller one.')
    try {
      const blob = await smallSquarePhoto(file)
      setPreview({ blob, url: URL.createObjectURL(blob) })
    } catch {
      setPhotoProblem("We couldn't read that picture. Try another one?")
    }
  }

  // Uploads the previewed photo. If it fails, the old photo stays.
  async function savePicked() {
    if (!preview) return
    setPhotoBusy(true)
    setPhotoProblem('')
    try {
      await savePhoto(preview.blob, photoUrl)
      setPreview(null)
      show({ ok: true, text: 'Saved' })
    } catch (err) {
      setPhotoProblem((err as Error).message)
    }
    setPhotoBusy(false)
  }

  // Goes back to initials
  async function remove() {
    setPhotoBusy(true)
    setPhotoProblem('')
    try {
      await removePhoto(photoUrl)
      show({ ok: true, text: 'Saved' })
    } catch (err) {
      setPhotoProblem((err as Error).message)
    }
    setPhotoBusy(false)
  }

  // Saves the new name (2 to 60 characters)
  async function saveName(e: React.FormEvent) {
    e.preventDefault()
    const clean = draft.split(/\s+/).filter(Boolean).join(' ')
    if (clean.length < 2 || clean.length > 60) return setNameProblem('Your name needs 2 to 60 characters.')
    setNameBusy(true)
    setNameProblem('')
    try {
      await saveProfile({ full_name: clean })
      setEditing(false)
      show({ ok: true, text: 'Saved' })
    } catch (err) {
      setNameProblem((err as Error).message)
    }
    setNameBusy(false)
  }

  // Data saver: saved in the profile, and in this browser for the video player (put back if saving fails)
  async function toggleSaver() {
    const before = Boolean(me?.data_saver)
    localStorage.setItem('dataSaver', before ? '0' : '1')
    try {
      await saveProfile({ data_saver: !before })
      show({ ok: true, text: 'Saved' })
    } catch {
      localStorage.setItem('dataSaver', before ? '1' : '0')
      show({ ok: false, text: "We couldn't save that. Try again?" })
    }
  }

  // Sounds: kept on this device only. Turning them on plays the chime once.
  function toggleSound() {
    localStorage.setItem('sound', sound ? '0' : '1')
    setSound(!sound)
    if (!sound) playChime()
  }

  // Saves a goal or study hours at once, with the "Saved" message
  async function saveChoice(change: Row) {
    try {
      await saveProfile(change)
      show({ ok: true, text: 'Saved' })
    } catch {
      show({ ok: false, text: "We couldn't save that. Try again?" })
    }
  }

  return (
    <div className="page-narrow">
      <h1 className="h1">Your profile</h1>

      <section className="card flex flex-col gap-5" aria-label="Profile details">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
          <div className="flex flex-col items-center gap-2 rounded-full">
            {preview ? (
              <img src={preview.url} width="112" height="112" alt={`New profile photo of ${name || 'you'}, not saved yet`} className="size-28 rounded-full object-cover ring-4 ring-brand" />
            ) : (
              <button type="button" onClick={() => fileInput.current?.click()} aria-label="Change profile photo" className="relative rounded-full ring-4 ring-card">
                <Avatar name={name} url={me.avatar_url} size={112} />
                <span aria-hidden="true" className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-card bg-brand text-white"><Camera size={18} /></span>
              </button>
            )}
            <input ref={fileInput} id="photo-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} className="sr-only" tabIndex={-1} aria-label="Choose a profile photo (JPG, PNG or WebP, up to 5 MB)" />
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {editing ? (
              <form onSubmit={saveName} onKeyDown={(e) => e.key === 'Escape' && setEditing(false)} className="flex flex-col gap-2">
                <label htmlFor="full-name" className="text-sm font-semibold">Full name</label>
                <input id="full-name" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} autoFocus autoComplete="name" autoCapitalize="words" aria-describedby="name-rule" className="input" />
                <p id="name-rule" className="text-sm text-muted">2 to 60 characters.</p>
                {nameProblem && <p role="alert" className="text-sm font-semibold text-danger-text">{nameProblem}</p>}
                <div className="flex gap-2">
                  <button type="submit" disabled={nameBusy} className="btn-main w-auto px-6">Save</button>
                  <button type="button" onClick={() => { setEditing(false); setNameProblem('') }} className="btn-outline w-auto px-6">Cancel</button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-center gap-1 sm:justify-start">
                <h2 className="font-heading text-section font-semibold [overflow-wrap:anywhere]">{name || 'Add your name'}</h2>
                <button type="button" onClick={() => { setDraft(name); setEditing(true) }} aria-label="Edit your name" className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-pale hover:text-link">
                  <Pencil size={18} aria-hidden="true" />
                </button>
              </div>
            )}
            {email && <p className="text-base text-muted [overflow-wrap:anywhere]">{email}</p>}
            <p className="text-base text-muted">{track ? `${track.title} learner` : 'No track chosen yet'}{since && ` · Member since ${since}`}</p>
            {learn?.track && <p className="text-base font-semibold">{learn.done} lessons done · {learn.streak}-day streak · <Tally value={xpOf(learn.done, learn.steps.filter((step: Row) => step.kind === 'module' && step.status === 'done').length)} name={`xp:${me.id}`} /> XP</p>}

            <div className="mt-1 flex flex-wrap justify-center gap-2 sm:justify-start">
              {preview ? (
                <>
                  <button type="button" onClick={savePicked} disabled={photoBusy} className="btn-main w-auto px-6">{photoBusy ? 'Saving...' : 'Save'}</button>
                  <button type="button" onClick={() => { setPreview(null); setPhotoProblem('') }} disabled={photoBusy} className="btn-outline w-auto px-6">Cancel</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => fileInput.current?.click()} className="btn-outline w-auto px-5">{me.avatar_url ? 'Change photo' : 'Add a profile photo'}</button>
                  {me.avatar_url && <button type="button" onClick={remove} disabled={photoBusy} className="link flex min-h-11 items-center px-2 text-sm">Remove photo</button>}
                </>
              )}
            </div>
            {photoProblem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{photoProblem}</p>}
            {!preview && !me.avatar_url && <p className="text-sm text-muted">JPG, PNG or WebP, up to 5 MB. We make it small and round for you.</p>}
          </div>
        </div>
      </section>

      <section className="card flex flex-col divide-y divide-line py-0 lg:py-0" aria-label="Account">
        <div className="flex items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p className="font-semibold">Learning track</p>
            <p className="text-muted">{track ? track.title : "You haven't picked a track yet"}</p>
          </div>
          {/* A learner stays in the track they chose, so the button only shows while there is none */}
          {!me.track_id && <Link to="/track" {...hot('/track')} className="btn-outline w-auto shrink-0 px-5">Choose a track</Link>}
        </div>
        <div className="flex items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p className="font-semibold">Downloads</p>
            <p className="text-muted">Lessons saved on this device</p>
          </div>
          <Link to="/downloads" {...hot('/downloads')} className="btn-outline w-auto shrink-0 px-5">Open</Link>
        </div>
      </section>

      <section className="card flex flex-col gap-5" aria-labelledby="settings-title">
        <h2 id="settings-title" className="h3">Settings</h2>
        <Switch id="saver-label" label="Data saver" hint="Watch lessons in 360p to use less data (when a lesson has that video)." on={Boolean(me.data_saver)} onToggle={toggleSaver} />
        <Switch id="sound-label" label="Sounds" hint="A soft chime when you pass a quick check." on={sound} onToggle={toggleSound} />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-semibold">Appearance</legend>
          <p className="text-sm text-muted">System follows your phone or computer (the default). It is remembered on this device.</p>
          <div className="mt-1 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Appearance">
            {([['system', 'System', Smartphone], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([value, label, Glyph]) => (
              <button key={value} type="button" role="radio" aria-checked={look === value} onClick={() => setTheme(value)} className={`flex min-h-12 flex-col items-stretch justify-start gap-2 rounded-xl border-2 p-2 text-center text-xs font-semibold ${look === value ? 'border-brand bg-pale text-link' : 'border-line bg-card text-ink hover:bg-pale'}`}>
                <LookPreview value={value} />
                <span className="flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-1.5 sm:text-base"><Glyph size={18} aria-hidden="true" />{label}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-semibold">My goal</legend>
          <p className="text-sm text-muted">{me.goal ? 'Steppy uses it to give you better advice. Tap again to clear.' : 'Choose a goal and Steppy can give you better advice.'}</p>
          <GoalChoices value={me.goal ?? ''} onChange={(goal) => saveChoice({ goal })} />
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-semibold">Hours per week</legend>
          <p className="text-sm text-muted">{me.hours_per_week ? 'Steppy uses it to give you better advice. Tap again to clear.' : 'Tell us how long you can study each week, so Steppy can give better advice.'}</p>
          <HoursChoices value={me.hours_per_week ?? null} onChange={(hours) => saveChoice({ hours_per_week: hours })} />
        </fieldset>
      </section>
      <Toast toast={toast} />
    </div>
  )
}
