// Skillstair service worker: it keeps the app's own files (the page, the code, the styles, the fonts) so the app opens with no internet.
// It never keeps lesson videos: those are saved by the page itself, in the "skillstair-downloads-v1" box, when a learner presses
// "Download for offline". It never touches the backend (/api/...), so answers are never old.

const SHELL = 'skillstair-shell-v1'
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

// Install: keep the first page (the app starts from it for every address), then start working at once
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((box) => box.add('/')).then(() => self.skipWaiting()))
})

// Activate: take over the open pages, and throw away boxes of older versions of this worker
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
          try {
            const url = new URL(address)
            const mine = url.origin === self.location.origin
            if (!mine && !FONT_HOSTS.includes(url.hostname)) return
            if (await box.match(url.pathname === '/' && mine ? '/' : address)) return
            const reply = await fetch(address, { mode: mine ? 'same-origin' : 'no-cors' })
            if (reply.ok || reply.type === 'opaque') await box.put(url.pathname === '/' && mine ? '/' : address, reply)
          } catch {
            // One file that cannot be fetched is not a problem
          }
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
  if (!mine && !FONT_HOSTS.includes(url.hostname)) return
  if (mine && (url.pathname.startsWith('/api/') || url.pathname === '/sw.js')) return
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(event, request))
})

// A page (an address in the app): from the internet when there is some, otherwise the kept first page
async function openPage(request) {
  const box = await caches.open(SHELL)
  try {
    const reply = await fetch(request)
    if (reply.ok) box.put('/', reply.clone())
    return reply
  } catch {
    return (await box.match('/')) || Response.error()
  }
}

// A file: the kept copy at once, and a newer copy is fetched in the background for next time
async function openFile(event, request) {
  const box = await caches.open(SHELL)
  const kept = await box.match(request)
  const fresh = fetch(request)
    .then((reply) => {
      if (reply.ok || reply.type === 'opaque') box.put(request, reply.clone())
      return reply
    })
    .catch(() => null)
  if (kept) {
    event.waitUntil(fresh)
    return kept
  }
  return (await fresh) || Response.error()
}
