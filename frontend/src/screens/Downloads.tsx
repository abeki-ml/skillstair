import { Steppy } from '../components/Steppy'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Captions, Download as DownloadIcon, Play, Trash2, WifiOff, X } from 'lucide-react'
import { deleteAllDownloads, deleteDownload, markWatched, openDownload, sizeInWords, storageInfo, useDownloads, useOnline, useToast, type Download } from '../api'
import { Toast } from './ChooseTrack'
import { PracticeText } from './Lesson'

// The date a lesson was downloaded, in words: "24 Dec 2026"
const dateInWords = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// The player for one downloaded lesson: the video and captions come from this device, so it works with no internet.
// It has the same CC button as the lesson page, and shows the practice task that was saved with the download.
function OfflinePlayer({ item, videoUrl, captionsUrl, onClose }: { item: Download; videoUrl: string; captionsUrl: string; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const online = useOnline()
  const [captionsOn, setCaptionsOn] = useState(() => localStorage.getItem('captions') === '1')
  const [watched, setWatched] = useState(false)

  // Shows or hides the caption track (when the choice changes, and again once the video has loaded)
  function showCaptions() {
    const tracks = video.current?.textTracks
    if (tracks && tracks.length > 0) tracks[0].mode = captionsOn ? 'showing' : 'hidden'
  }
  useEffect(showCaptions, [captionsOn, captionsUrl])

  // The CC button: turns captions on or off and remembers it (the same choice as on the lesson page)
  function toggleCaptions() {
    localStorage.setItem('captions', captionsOn ? '0' : '1')
    setCaptionsOn(!captionsOn)
  }

  // The video reached the end: write it down (the progress is sent when there is internet)
  function ended() {
    markWatched(item.lessonId, item.hasQuiz)
    setWatched(true)
  }

  return (
    <section className="card rise flex flex-col gap-4" aria-label={`Playing ${item.title}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{item.module} · Lesson {item.position}</p>
          <h2 className="h2 [overflow-wrap:anywhere]">{item.title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close the player" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-pale">
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="relative">
        <video ref={video} controls autoPlay playsInline src={videoUrl} onEnded={ended} onLoadedMetadata={showCaptions} className="aspect-video w-full rounded-3xl bg-night">
          {captionsUrl && <track kind="captions" srcLang="en" label="English" src={captionsUrl} />}
        </video>
        {captionsUrl && (
          <button type="button" onClick={toggleCaptions} aria-pressed={captionsOn} aria-label={captionsOn ? 'Captions are on. Turn them off' : 'Captions are off. Turn them on'}
            className={`absolute top-3 right-3 z-1 flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold shadow-lg ${captionsOn ? 'bg-brand text-white' : 'border-2 border-white bg-black/75 text-white hover:bg-black'}`}>
            <Captions size={20} aria-hidden="true" />
            CC
          </button>
        )}
      </div>
      {watched && (
        <p role="status" className="rounded-xl bg-pale p-3 text-[15px] font-semibold text-link">
          {item.hasQuiz
            ? online ? 'Watched to the end ✓ Your quick check is ready.' : "Watched to the end ✓ You're offline right now. Connect to the internet to take the quick check."
            : online ? 'Watched to the end ✓ Your progress is saved.' : "Watched to the end ✓ You're offline right now, so we'll save your progress when you're back online."}
        </p>
      )}
      {watched && item.hasQuiz && online && <Link to={`/lesson/${item.lessonId}`} className="btn-main w-auto self-start px-6">Take the quick check</Link>}
      {item.practiceTask && (
        <div className="rounded-2xl bg-pale p-4">
          <h3 className="font-heading text-base font-semibold">Practice task</h3>
          <div className="mt-1"><PracticeText text={item.practiceTask} saveKey={`practice-${item.lessonId}`} /></div>
        </div>
      )}
    </section>
  )
}

// The Downloads page: the lessons saved on this device for offline viewing, with how much space they use
export default function Downloads() {
  const { items, active, loaded } = useDownloads()
  const online = useOnline()
  const [toast, showToast] = useToast()
  const [space, setSpace] = useState<{ used: number | null; free: number | null; kept: boolean | null } | null>(null)
  const [playing, setPlaying] = useState<{ item: Download; videoUrl: string; captionsUrl: string; close: () => void } | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const player = useRef<HTMLDivElement>(null)
  const total = items.reduce((sum, item) => sum + item.bytes, 0)

  // The space the browser reports, looked up again whenever the list changes
  useEffect(() => {
    storageInfo().then(setSpace).catch(() => undefined)
  }, [items])

  // Playing a lesson uses temporary addresses: give them back when the player closes or the page is left
  useEffect(() => () => playing?.close(), [playing])

  // Opens the player for a lesson
  async function play(item: Download) {
    try {
      const opened = await openDownload(item.lessonId)
      setPlaying({ item, ...opened })
      window.setTimeout(() => player.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50)
    } catch (err) {
      showToast({ ok: false, text: (err as Error).message })
    }
  }

  // Deletes one lesson (and closes the player if it was playing it)
  async function remove(item: Download) {
    if (playing?.item.lessonId === item.lessonId) setPlaying(null)
    await deleteDownload(item.lessonId)
    showToast({ ok: true, text: 'Deleted ✓' })
  }

  // Deletes every download of this learner, after the learner confirmed
  async function removeAll() {
    setPlaying(null)
    setConfirmAll(false)
    await deleteAllDownloads()
    showToast({ ok: true, text: 'All downloads deleted ✓' })
  }

  const running = [...active.keys()].length

  return (
    <div className="page max-w-2xl">
      <h1 className="h1">Downloads</h1>
      <p className="-mt-2 text-base text-muted">Lessons saved on this device. They play with no internet, with captions, and no file goes to your Downloads folder.</p>

      {!online && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-sky p-3.5 text-[15px] font-semibold text-accent-text">
          <WifiOff size={18} aria-hidden="true" className="shrink-0" />
          You're offline. Your downloaded lessons still play.
        </p>
      )}

      {playing && <div ref={player} className="scroll-mt-4"><OfflinePlayer key={playing.item.lessonId} item={playing.item} videoUrl={playing.videoUrl} captionsUrl={playing.captionsUrl} onClose={() => setPlaying(null)} /></div>}

      <section className="card flex flex-col gap-2" aria-label="Storage">
        <p className="text-base"><b>{items.length}</b> {items.length === 1 ? 'lesson' : 'lessons'} downloaded · <b>{sizeInWords(total)}</b> used by your downloads</p>
        {space?.used != null && <p className="text-[15px] text-muted">All the space this app uses on this device: {sizeInWords(space.used)}</p>}
        {space?.free != null && <p className="text-[15px] text-muted">Free space your browser lets this app use: {sizeInWords(space.free)}</p>}
        {space?.kept === false && items.length > 0 && <p className="text-[13px] text-muted">Your browser may clear downloads if the device runs low on space.</p>}
        {running > 0 && <p role="status" className="text-[15px] font-semibold text-link">{running} {running === 1 ? 'download is' : 'downloads are'} in progress. Open the lesson to see it.</p>}
      </section>

      {!loaded ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Getting things ready..."><div className="h-24 rounded-2xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-8 text-center">
          <Steppy mood="sleepy" size={128} />
          <h2 className="h3 flex items-center gap-2"><DownloadIcon size={20} aria-hidden="true" />Nothing saved yet</h2>
          <p className="max-w-sm text-base text-muted">Download a lesson to watch it offline. Open a lesson and tap <b>Download for offline</b>. Then you can watch it with no internet.</p>
          <Link to="/learn" className="btn-main w-auto px-6">Go to my lessons</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Downloaded lessons">
          {items.map((item) => (
            <li key={item.lessonId} className="card flex flex-col gap-3">
              <div className="min-w-0">
                <p className="eyebrow">{item.module} · Lesson {item.position}</p>
                <h2 className="h3 [overflow-wrap:anywhere]">{item.title}</h2>
                <p className="text-[15px] text-muted">{sizeInWords(item.bytes)} · {item.quality === 'low' ? 'Data saver (360p)' : 'Normal (720p)'} · Saved {dateInWords(item.savedAt)}{item.hasCaptions && ' · With captions'}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => play(item)} className="btn-main w-auto px-6"><Play size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />Play<span className="sr-only"> {item.title}</span></button>
                <button type="button" onClick={() => remove(item)} className="btn-outline w-auto px-5"><Trash2 size={18} aria-hidden="true" />Delete<span className="sr-only"> {item.title}</span></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && !confirmAll && <button type="button" onClick={() => setConfirmAll(true)} className="link flex min-h-11 items-center self-start text-sm">Delete all downloads</button>}
      {confirmAll && (
        <div role="alertdialog" aria-labelledby="delete-all-title" className="card flex flex-col gap-3 border-2 border-danger-text">
          <h2 id="delete-all-title" className="h3">Delete all {items.length} downloads?</h2>
          <p className="text-base text-muted">They are removed from this device. You can download them again any time you have internet.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={removeAll} className="btn-main w-auto px-6">Yes, delete all</button>
            <button type="button" onClick={() => setConfirmAll(false)} autoFocus className="btn-outline w-auto px-6">Keep them</button>
          </div>
        </div>
      )}
      <Toast toast={toast} />
    </div>
  )
}
