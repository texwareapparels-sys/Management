const CACHE_NAME = 'texware-pwa-v10';

const PRECACHE_ASSETS = [
  '/',
  '/apply',
  '/worker',
  '/user',
  '/investor',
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

// Install: Precache shell assets & skip waiting
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('PWA Precache warning (some assets failed, continuing):', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate: Clean up old caches & claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Network-first for navigation & API, Stale-While-Revalidate for images & manifests
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== 'GET') return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (url.hostname.includes('firebaseio.com') || url.hostname.includes('googleapis.com')) return;

  // Navigation requests: Network-first with route-aware cache fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => {
        if (url.pathname.includes('/apply') || url.search.includes('mode=apply') || url.search.includes('tab=apply')) {
          return caches.match('/apply').then((res) => res || caches.match('/') || caches.match(req));
        }
        if (url.pathname === '/worker' || url.pathname === '/worker/' || url.pathname.includes('texwareworker')) {
          return caches.match('/worker').then((res) => res || caches.match('/'));
        }
        if (url.pathname === '/user' || url.pathname === '/user/' || url.pathname.includes('texwareuser')) {
          return caches.match('/user').then((res) => res || caches.match('/'));
        }
        if (url.pathname === '/investor' || url.pathname === '/investor/' || url.pathname.includes('texwareinvestment')) {
          return caches.match('/investor').then((res) => res || caches.match('/'));
        }
        return caches.match('/').then((res) => res || caches.match(req));
      })
    );
    return;
  }

  // Manifests: Always network-first so manifest updates propagate cleanly
  if (url.pathname.endsWith('.webmanifest') || url.pathname.endsWith('manifest.json')) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static images, fonts, icons: Stale-While-Revalidate
  if (
    req.destination === 'image' ||
    req.destination === 'font' ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetchPromise = fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.status === 200) {
              const clone = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return networkRes;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Default: Network-first with fallback to cache
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && req.url.startsWith(self.location.origin)) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req))
  );
});
