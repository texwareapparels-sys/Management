const CACHE_NAME = 'texware-pwa-v11';

// Precache ONLY static icons, logos, and manifests (never precache HTML shells so deploys never desync hashed CSS/JS)
const PRECACHE_ASSETS = [
  '/admin-manifest.webmanifest',
  '/worker-manifest.webmanifest',
  '/user-manifest.webmanifest',
  '/investor-manifest.webmanifest',
  '/manifest.json',
  '/worker-manifest.json',
  '/favicon.png',
  '/favicon.ico',
  '/logo.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/apple-touch-icon.png'
];

// Install: Precache static brand assets & activate immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(PRECACHE_ASSETS).catch((err) => {
          console.warn('PWA Precache warning (some assets failed, continuing):', err);
        })
      )
      .then(() => self.skipWaiting())
  );
});

// Activate: Wipe all legacy/poisoned caches & claim clients immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isHtmlContentType(res) {
  const ct = (res && res.headers && res.headers.get('content-type')) || '';
  return ct.toLowerCase().includes('text/html');
}

function getNavigationCacheKey(url) {
  const path = (url.pathname || '').toLowerCase();
  const search = (url.search || '').toLowerCase();
  if (path.includes('/apply') || search.includes('mode=apply') || search.includes('tab=apply')) {
    return '/apply';
  }
  if (path === '/worker' || path === '/worker/' || path.includes('texwareworker')) {
    return '/worker';
  }
  if (path === '/user' || path === '/user/' || path.includes('texwareuser')) {
    return '/user';
  }
  if (path === '/investor' || path === '/investor/' || path.includes('texwareinvestment')) {
    return '/investor';
  }
  return '/';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== 'GET') return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (url.hostname.includes('firebaseio.com') || url.hostname.includes('googleapis.com')) return;

  // 1. Navigation HTML requests: Always fetch fresh HTML (no-store) so CSS/JS hashes stay synced after deploys
  if (req.mode === 'navigate') {
    const cacheKey = getNavigationCacheKey(url);
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((networkRes) => {
          if (networkRes && networkRes.ok && isHtmlContentType(networkRes)) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/', clone.clone());
              if (cacheKey !== '/') {
                cache.put(cacheKey, clone);
              }
            });
          }
          return networkRes;
        })
        .catch(() =>
          caches.match(cacheKey).then((res) => res || caches.match('/') || caches.match(req))
        )
    );
    return;
  }

  // 2. Vite hashed CSS/JS assets & stylesheets/scripts:
  //    Cache-first once validly cached (instant on slow 2G), and strictly reject HTML MIME fallback responses
  const isCodeAsset =
    url.pathname.startsWith('/assets/') ||
    req.destination === 'style' ||
    req.destination === 'script' ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.mjs');

  if (isCodeAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached && cached.ok && !isHtmlContentType(cached)) {
          return cached;
        }
        return fetch(req, { cache: 'no-store' })
          .then((networkRes) => {
            // Never cache or return an HTML page when CSS/JS was requested
            if (!networkRes || !networkRes.ok || isHtmlContentType(networkRes)) {
              caches.open(CACHE_NAME).then((cache) => {
                cache.delete(req);
                cache.delete('/');
              });
              return Response.error();
            }
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            return networkRes;
          })
          .catch(() => {
            if (cached && cached.ok && !isHtmlContentType(cached)) {
              return cached;
            }
            return Response.error();
          });
      })
    );
    return;
  }

  // 3. Manifests: Always network-first so manifest updates propagate cleanly
  if (url.pathname.endsWith('.webmanifest') || url.pathname.endsWith('manifest.json')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((networkRes) => {
          if (networkRes && networkRes.ok && !isHtmlContentType(networkRes)) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 4. Static images, fonts, icons: Cache-first / Stale-While-Revalidate (verify non-HTML)
  if (
    req.destination === 'image' ||
    req.destination === 'font' ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.jpeg') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.ico')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetchPromise = fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.ok && !isHtmlContentType(networkRes)) {
              const clone = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return networkRes;
          })
          .catch(() => cached);
        return (cached && !isHtmlContentType(cached)) ? cached : fetchPromise;
      })
    );
    return;
  }

  // 5. Default same-origin GET: Network-first, validate before caching
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.ok && !isHtmlContentType(networkRes)) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req))
  );
});
