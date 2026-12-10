// SarkariSajha PWA Service Worker (v4.0.0)
// Strategy:
//  - HTML navigations: network-first (fresh index.html after every deploy),
//    cached shell / offline page only when the network fails.
//  - Hashed build assets (/assets/*): cache-first (file names change per build).
//  - Other same-origin static files: stale-while-revalidate.
//  - Cross-origin requests (Firebase, APIs, analytics): not intercepted,
//    except Google Fonts (stale-while-revalidate).
const CACHE_VERSION = 'v4';
const CACHE_NAME = `sarkarisajha-core-${CACHE_VERSION}`;
const ASSET_CACHE_NAME = `sarkarisajha-assets-${CACHE_VERSION}`;
const DATA_CACHE_NAME = `sarkarisajha-data-${CACHE_VERSION}`;
const KEEP = [CACHE_NAME, ASSET_CACHE_NAME, DATA_CACHE_NAME];

const STATIC_ASSETS = [
  '/',
  '/offline.html',
  '/favicon.svg?v=4',
  '/icon-192.png?v=4',
  '/icon-512.png?v=4',
  '/icon-maskable-512.png?v=4',
  '/apple-touch-icon.png?v=4',
  '/manifest.webmanifest?v=4'
];

// Install: pre-cache the shell (best effort, one missing file must not abort install)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.all(STATIC_ASSETS.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting())
  );
});

// Activate: drop every cache from older versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const isHtml = (response) => (response.headers.get('content-type') || '').includes('text/html');

function staleWhileRevalidate(event, request, cacheName) {
  return caches.match(request).then((cached) => {
    const network = fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          event.waitUntil(caches.open(cacheName).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(() => cached);
    return cached || network;
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept non-GET requests or non-http(s) URLs
  if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // Cross-origin: only Google Fonts are cached; everything else goes straight to the network
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
      event.respondWith(staleWhileRevalidate(event, request, ASSET_CACHE_NAME));
    }
    return;
  }

  // Never intercept Vite dev modules / source files
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.ts')
  ) {
    return;
  }

  // 1. API: network-first with offline cache fallback (read-only public endpoints)
  if (
    url.pathname.startsWith('/api/vacancies') ||
    url.pathname.startsWith('/api/quizzes') ||
    url.pathname.startsWith('/api/syllabuses') ||
    url.pathname.startsWith('/api/notifications/in-app')
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            event.waitUntil(caches.open(DATA_CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return (
            cached ||
            new Response(JSON.stringify({ offline: true, error: 'Device is offline' }), {
              headers: { 'Content-Type': 'application/json' }
            })
          );
        })
    );
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    return; // other API calls (user data, auth) are never cached
  }

  // 2. HTML navigations: network-first so a new deploy is picked up immediately
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && isHtml(response)) {
            const copy = response.clone();
            // Keep a single copy of the shell for offline use
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)));
          }
          return response;
        })
        .catch(async () => {
          const cachedShell = await caches.match('/');
          if (cachedShell) return cachedShell;
          const offlinePage = await caches.match('/offline.html');
          return offlinePage || new Response('Offline', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // 3. Hashed build assets: cache-first (immutable per build)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            // Don't cache an SPA fallback (index.html) served for a missing chunk
            if (response && response.status === 200 && !isHtml(response)) {
              const copy = response.clone();
              event.waitUntil(caches.open(ASSET_CACHE_NAME).then((cache) => cache.put(request, copy)));
            }
            return response;
          })
      )
    );
    return;
  }

  // 4. Other same-origin static files (icons, manifest): stale-while-revalidate
  event.respondWith(staleWhileRevalidate(event, request, CACHE_NAME));
});

// Push Notification Event Listener (for future backend web push)
self.addEventListener('push', (event) => {
  let data = { title: 'SarkariSajha Alert', body: 'New vacancy or exam notice published.' };
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/favicon.svg',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification Click Handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const targetUrl = event.notification.data?.url || '/';
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
