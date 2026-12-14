// Network-first documents, cache-first hashed assets. No API responses.
// The cache name carries the build id (stamped in at build by
// scripts/stamp-sw.mjs). Every deploy changes it, so the new worker installs a
// fresh cache and `activate` purges the old one — that's the cache-bust. It also
// clears the old failure mode where a deploy-window 404 could be cached as a
// hashed asset forever (see the response.ok guards below).
// (`__BUILD_ID__` stays literal in dev, where the worker isn't registered.)
const CACHE = 'pip-__BUILD_ID__'
// Replaced at build time by scripts/stamp-sw.mjs.
const pages = '__CLUB_PAGES__'
const assets = '__CLUB_ASSETS__'
const safe = (r) => r.status === 200 && !r.redirected && r.type === 'basic'

// Note: no skipWaiting() here. On an update the new worker parks in "waiting"
// until the app posts SKIP_WAITING (the player moving to another screen, or
// tapping "Reload" — see the message handler below and lib/useServiceWorker).
// On the very first install there's no active worker to wait behind, so it
// activates immediately anyway.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        [...pages, ...assets].map(async (path) => {
          const r = await fetch(path, { cache: 'reload' })
          if (
            !safe(r) ||
            pages.includes(path) !== Boolean(r.headers.get('content-type')?.includes('text/html'))
          )
            throw Error('shell')
          await cache.put(path, r)
        }),
      ),
    ),
  )
})

// The app asks the waiting worker to take over now.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => /^pip-([a-f0-9]{7,64}|dev)$/.test(k) && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

const CACHE_FIRST = [
  /^\/audio\/club\//,
  /^\/_next\/static\//,
  /^\/icons\//,
  /^\/venues\//,
  /\.(?:png|jpg|webp|svg|ico|woff2?)$/,
]

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin) return

  if (url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        if ((!url.search && pages.includes(url.pathname)) || assets.includes(url.pathname)) {
          const hit = await (await caches.open(CACHE)).match(url.pathname)
          if (hit) return hit
        }
        return new Response(
          '<meta charset="utf-8"><meta name="viewport" content="width=device-width"><p>网络已断开，请联网后刷新。</p><a href="/game">返回俱乐部</a>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        )
      }),
    )
    return
  }
  if (assets.includes(url.pathname) || CACHE_FIRST.some((re) => re.test(url.pathname))) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE).catch(() => null)
        const hit = await cache?.match(request)
        if (hit) return hit
        const response = await fetch(request)
        if (
          cache &&
          safe(response) &&
          !response.headers.get('content-type')?.includes('text/html')
        ) {
          await cache.put(request, response.clone()).catch(() => {})
        }
        return response
      })(),
    )
  }
})

// Slow games' notifications (rooms/src/notify.ts sends them): "Your move vs
// Sam". One per game, by tag, so a newer one replaces the last. A tap opens
// the game, in a Pip window that is already open if there is one.
self.addEventListener('push', (event) => {
  let msg = null
  try {
    msg = event.data ? event.data.json() : null
  } catch {
    msg = null
  }
  if (!msg || typeof msg.title !== 'string') return
  event.waitUntil(
    self.registration.showNotification(msg.title, {
      body: typeof msg.body === 'string' ? msg.body : '',
      tag: typeof msg.tag === 'string' ? msg.tag : undefined,
      icon: '/icons/club-192.png',
      badge: '/icons/club-192.png',
      data: { url: typeof msg.url === 'string' && msg.url.startsWith('/') ? msg.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          return w.navigate(url).then((nav) => (nav ?? w).focus())
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
