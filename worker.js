// AfterGlow Service Worker: atomic versioned asset delivery only.
// Never calls skipWaiting() or clients.claim() automatically during active sessions (B2).
// Never caches user requests, query strings, data URLs, or personal recap data.
self.addEventListener('install', () => {
  // Stay in waiting state until no active session is interrupted or user chooses update.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.resolve());
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (msg === 'check-offline' || (msg && msg.type === 'check-offline')) {
    event.ports[0]?.postMessage({
      buildId: version,
      scope: self.registration.scope,
      assets: ['index.html', 'Afterglow.html', 'parser.worker.js', 'manifest.webmanifest', 'app.png', 'export/index.html', 'privacy/index.html', 'security/index.html', 'methods/index.html', 'faq/index.html']
    });
    return;
  }
  if (msg && msg.type === 'apply-update' && msg.version === version) {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const root = self.registration.scope;
  if (event.request.method !== 'GET' || !url.href.startsWith(root) || url.search) return;
  const path = url.pathname.slice(new URL(root).pathname.length);
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  };
  let body;
  if (path === '' || path === 'index.html') {
    headers['Content-Type'] = 'text/html; charset=utf-8';
    headers['Content-Security-Policy'] = "frame-ancestors 'none'";
    body = shell;
  } else if (path === 'Afterglow.html') {
    headers['Content-Type'] = 'text/html; charset=utf-8';
    headers['Content-Security-Policy'] = "frame-ancestors 'none'";
    body = portable;
  } else if (path === 'parser.worker.js') {
    headers['Content-Type'] = 'application/javascript; charset=utf-8';
    body = parserWorker;
  } else if (path === 'manifest.webmanifest') {
    headers['Content-Type'] = 'application/manifest+json';
    body = manifest;
  } else if (path === 'app.png') {
    headers['Content-Type'] = 'image/png';
    body = Uint8Array.from(atob(icon), (c) => c.charCodeAt(0));
  } else if (typeof extraPages !== 'undefined' && Object.prototype.hasOwnProperty.call(extraPages, path)) {
    headers['Content-Type'] = 'text/html; charset=utf-8';
    headers['Content-Security-Policy'] = "frame-ancestors 'none'";
    body = extraPages[path];
  } else {
    return;
  }
  event.respondWith(new Response(body, { headers }));
});
