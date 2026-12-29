// Skillstair service worker: it keeps the app's own files (the page, the code, the styles, the fonts, the course file) so the app opens at once and with no internet.
// It never keeps lesson videos: those are saved by the page itself, in the "skillstair-downloads-v1" box, when a learner presses
// "Download for offline". It never touches the backend (/api/...), so answers are never old, and it never touches other websites (the videos come from Cloudflare R2).

// BUILD is replaced by vite.config.ts when the app is built, so every release has its own box.
// A new release takes over AT ONCE (skipWaiting): it installs, throws away the boxes of older releases and starts answering. Pages always come from
// the internet first, so the very next visit already uses the new release; the box is only a fallback for when there is no internet.
const SHELL = 'skillstair-shell-__BUILD_ID__'

// true when a reply is a real file. A missing file on our website answers with the app's page (status 200, but HTML), and that must never be kept as a style or a script.
function isRealFile(reply) {
  return reply.ok && !(reply.headers.get('content-type') || '').includes('text/html')
}

// Fetches one file of the app from the internet and keeps it, but only when it is a real file
async function keepFile(box, address) {
  try {
    const reply = await fetch(address, { cache: 'reload' })
    if (isRealFile(reply)) await box.put(address, reply)
  } catch {
    // One file that cannot be fetched is not a problem
  }
}

// Install: keep the first page and the files it uses (the code, the styles, the fonts), so the app can open with no internet. Then start working at once.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then(async (box) => {
        const page = await fetch('/', { cache: 'reload' })
        if (!page.ok) throw new Error('The first page could not be fetched')
        await box.put('/', page.clone())
        const html = await page.text()
        const files = [...html.matchAll(/(?:src|href)="(\/(?:assets|fonts)\/[^"]+)"/g)].map((found) => found[1])
        await Promise.all(files.map((file) => keepFile(box, file)))
      })
      .then(() => self.skipWaiting()),
  )
})

// Older pages still have a "Refresh" button that asks a waiting worker to start working now: keep answering it
self.addEventListener('message', (event) => {
  if (event.data?.type === 'skip') self.skipWaiting()
})

// Activate: throw away every box of older releases and take over the open pages.
// Only boxes that start with "skillstair-shell-" are touched. The lessons saved for offline live in "skillstair-downloads-v1", which is never deleted here.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('skillstair-shell-') && name !== SHELL).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

// The page sends the list of files it used ("keep"), so every screen's code is kept too, even the screens not opened yet
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'keep') return
  event.waitUntil(
    caches.open(SHELL).then((box) =>
      Promise.all(
        event.data.urls.map(async (address) => {
          const url = new URL(address)
          if (url.origin !== self.location.origin) return
          const name = url.pathname === '/' ? '/' : address
          if (await box.match(name)) return
          if (url.pathname === '/') return // the first page is kept by the page requests themselves
          await keepFile(box, address)
        }),
      ),
    ),
  )
})

// Every request: pages come from the internet first (and the newest copy is kept), files come from the box first
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  const mine = url.origin === self.location.origin
  if (request.method !== 'GET' || request.headers.has('range')) return
  if (!mine || url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(event, request))
})

// A page (an address in the app): ALWAYS from the internet first (never from the browser's own copy), so a new release is used at once.
// The kept first page is used only when there is no internet at all (the request fails), never when the website answered.
async function openPage(request) {
  const box = await caches.open(SHELL)
  try {
    const reply = await fetch(request.url, { cache: 'no-cache' })
    if (reply.ok && (reply.headers.get('content-type') || '').includes('text/html')) box.put('/', reply.clone())
    return reply
  } catch {
    return (await box.match('/')) || Response.error()
  }
}

// A file: the kept copy at once, and a newer copy is fetched in the background for next time.
// A reply that is not a real file (a missing file answers with the app's page) is never kept: it is handed back as it is,
// and the page (see index.html) notices the broken style or script and reloads itself once from the internet.
async function openFile(event, request) {
  const box = await caches.open(SHELL)
  const kept = await box.match(request)
  const fresh = fetch(request)
    .then((reply) => {
      if (isRealFile(reply)) box.put(request, reply.clone())
      return reply
    })
    .catch(() => null)
  if (kept) {
    event.waitUntil(fresh)
    return kept
  }
  return (await fresh) || Response.error()
}
