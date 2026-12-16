// Offline shell for MisFinanzas. Financial data never passes through here: it lives
// in localStorage. This only caches the app's own files so it opens without network
// and can be installed (an installed web app is also exempt from Safari's 7-day
// storage eviction).
// Both placeholders are filled by the `sw-precache` plugin in vite.config.ts with the
// build's file list and its hash, so every route works offline after the first
// visit and each deploy gets fresh caches.
const VERSION = 'dev'
const BUILD_FILES = []
const SHELL = `shell-${VERSION}`
const ASSETS = `assets-${VERSION}`
const PRECACHE = ['/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL).then((cache) => cache.addAll(PRECACHE)),
      caches.open(ASSETS).then((cache) => cache.addAll(BUILD_FILES)),
    ])
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navigations: network first so a deploy shows up on the next visit; the cached
  // shell answers when offline (every route is the same SPA document).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const contentType = response.headers.get('content-type') || ''
          // Only HTML documents can replace the SPA shell; direct visits to
          // /robots.txt, /manifest.webmanifest or icons must never overwrite '/'.
          if (response.ok && contentType.includes('text/html')) {
            const copy = response.clone()
            caches.open(SHELL).then((cache) => cache.put('/', copy))
          }
          return response
        })
        .catch(() => caches.match('/', { ignoreVary: true }).then((r) => r || Response.error()))
    )
    return
  }

  // Hashed build files never change under the same name: cache first.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      // ignoreVary: precached entries were fetched without the Origin header that
      // module scripts send, and servers answer with `Vary: Origin`.
      caches.match(request, { ignoreVary: true }).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(ASSETS).then((cache) => cache.put(request, copy))
            }
            return response
          })
      )
    )
  }
})
