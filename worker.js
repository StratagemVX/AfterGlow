// Immutable shell. Browser activation waits for old tabs to close.
self.addEventListener('install', (event) => {
  if (!complete) throw Error('Incomplete application bundle')
})
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)
self.addEventListener('message', (event) => {
  if (
    event.data === 'check-offline' &&
    event.ports.length === 1 &&
    event.source?.url.startsWith(self.registration.scope)
  )
    event.ports[0].postMessage({
      version,
      complete,
      scope: self.registration.scope,
    })
})
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  const root = self.registration.scope
  if (
    event.request.method !== 'GET' ||
    !url.href.startsWith(root) ||
    url.search
  )
    return
  const path = url.pathname.slice(new URL(root).pathname.length)
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), payment=()',
  }
  let body
  switch (path) {
    case '':
    case 'export':
    case 'index.html':
    case 'Afterglow.html':
      headers['Content-Type'] = 'text/html; charset=utf-8'
      headers['Content-Security-Policy'] =
        "default-src 'none'; connect-src 'none'; worker-src 'self' blob:; manifest-src 'self'; img-src 'self' data: blob:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-" +
        (path === 'Afterglow.html' ? localHash : webHash) +
        "'"
      body = path === 'Afterglow.html' ? portable : shell
      break
    case 'manifest.webmanifest':
      headers['Content-Type'] = 'application/manifest+json'
      body = manifest
      break
    case 'app.png':
      headers['Content-Type'] = 'image/png'
      body = Uint8Array.from(atob(icon), (c) => c.charCodeAt(0))
      break
    default:
      return
  }
  event.respondWith(new Response(body, { headers }))
})
