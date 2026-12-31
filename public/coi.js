// Imported by the generated service worker. Static hosts such as GitHub Pages cannot send COOP/COEP,
// so the worker adds them: that makes the page cross-origin isolated and lets ONNX Runtime use CPU threads.
const isolate = (res) => {
  if (!res || res.status === 0 || res.redirected) return res
  const headers = new Headers(res.headers)
  headers.set('Cross-Origin-Opener-Policy', 'same-origin')
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
  headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
}

const fromCacheOrNetwork = async (request, url) => {
  const hit = await caches.match(url, { ignoreSearch: true, ignoreVary: true })
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok && /\/ort(-tjs)?\//.test(url)) {
    const cache = await caches.open('omnivoice-runtime')
    await cache.put(url, res.clone())
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const isPage = request.mode === 'navigate'
  if (!isPage && request.destination !== 'worker') return
  const target = isPage ? new URL('index.html', self.registration.scope).href : url.origin + url.pathname
  event.respondWith(fromCacheOrNetwork(request, target).then(isolate))
})
