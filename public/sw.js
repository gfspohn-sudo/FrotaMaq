/* FrotaMaq PWA — cache apenas de estáticos same-origin. Nunca intercepta API/auth. */
const CACHE = 'frotamaq-static-v1'

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache => {
        const scope = self.registration.scope
        return cache.addAll([scope, new URL('logo-frotamaq.svg', scope).href])
      })
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function shouldBypass(url) {
  const parsed = new URL(url)
  if (parsed.origin !== self.location.origin) return true
  if (/supabase\.co|googleapis\.com|gstatic\.com|generativelanguage/i.test(parsed.href)) return true
  return false
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || shouldBypass(request.url)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(self.registration.scope).then(cached => cached || caches.match(request)),
      ),
    )
    return
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const networked = fetch(request)
        .then(response => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE).then(cache => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)
      return cached || networked
    }),
  )
})
