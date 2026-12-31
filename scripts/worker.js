// revision and files are supplied by scripts/offline.mjs. Only intercept this
// build's assets under this specific scope. Other sites on the host are untouched.
const base = self.registration.scope
const prefix = 'spell-flood:' + base + ':'
const legacyPrefix = 'spell-engineer:' + base + ':'
const name = prefix + revision
const index = new URL('index.html', base).href
// Some static hosts redirect index.html to the scope root. Cache that root
// directly so redirects to a sign-in page still fail the entire installation.
const urls = files.map((path) => (path === 'index.html' ? base : new URL(path, base).href))
const known = new Set(urls)
async function fill() {
  const cache = await caches.open(name)
  // addAll commits atomically. Reject redirects to auth pages and partial builds.
  await cache.addAll(urls.map((url) => new Request(url, { cache: 'no-cache', redirect: 'error' })))
}
self.addEventListener('install', (event) => event.waitUntil(fill()))
// A replacement waits for the old game tabs to close before removing old assets.
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const old of await caches.keys()) {
        if (old.startsWith(legacyPrefix) || (old.startsWith(prefix) && old !== name))
          await caches.delete(old)
      }
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (!['check', 'repair'].includes(event.data) || !event.ports.length) return
  event.waitUntil(
    (async () => {
      try {
        if (event.data === 'repair') await fill()
        const present = new Set((await (await caches.open(name)).keys()).map((r) => r.url))
        event.ports[0].postMessage(urls.every((url) => present.has(url)))
      } catch {
        event.ports[0].postMessage(false)
      }
    })(),
  )
})

// WebKit probes audio with bytes=0-1 before streaming. Serve real byte ranges
// from the cached complete song, including suffix and open-ended requests.
async function rangeResponse(response, header) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header)
  if (!match || (!match[1] && !match[2])) return response
  const blob = await response.blob()
  const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(blob.size - 1, Number(match[2])) : blob.size - 1
  if (start > end || start >= blob.size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } })
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
      'Content-Type': blob.type || 'audio/mpeg',
    },
  })
}
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  const key = url.href === index ? base : url.href
  if (!known.has(key)) return
  event.respondWith(
    (async () => {
      const response = await caches.match(key, { cacheName: name })
      if (!response) return fetch(request)
      const range = request.headers.get('Range')
      if (range && key.endsWith('.mp3')) return rangeResponse(response, range)
      return response
    })(),
  )
})
