// Hubbard Schedule — service worker (m64)
// Provides offline support so the app loads instantly and works without internet.
// Cloud sync (Apps Script) still requires connectivity, but the calendar itself
// is fully usable offline.

const CACHE_NAME = 'hubbard-schedule-v1';
const CORE_FILES = [
  './',
  './index.html',
  './hubbard_schedule.html',
];

// Install: prime the cache with core files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Try each file; ignore failures (a renamed file shouldn't break install)
      return Promise.allSettled(CORE_FILES.map(url => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

// Activate: clean up old cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy:
//   - Apps Script (script.google.com): always network — no caching, must be live
//   - Trumba/school feeds: pass through (network or fail, no offline value)
//   - Everything else: network-first, fall back to cache. This way you always
//     get fresh content when online, but the app still loads offline.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache Apps Script calls — they need to be live for sync to work
  if (url.host.includes('script.google.com')) {
    return; // let the browser handle it normally
  }

  // For navigation/app shell requests, try network first then cache
  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Cache successful GET responses for next time (avoid POST/non-GET, which throws)
        if (response.ok && event.request.method === 'GET' && url.origin === location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then(r => r || caches.match('./')))
  );
});
