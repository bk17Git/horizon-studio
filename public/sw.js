const CACHE_NAME = 'horizon-cache-v5';
const NETWORK_TIMEOUT_MS = 3500;
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/horizon-mark.png',
];

function fetchWithTimeout(request, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Network timeout')), timeoutMs)),
    ]);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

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
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Never intercept dev HMR or cache third-party cross-origin assets/service worker file
  if (
    url.origin !== self.location.origin ||
    url.pathname === '/sw.js' ||
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh')
  ) {
    return;
  }

  // Cache-First for immutable/static assets (JS/CSS chunks, fonts, LUTs, grids, shaders, icons)
  // — instant 0ms repeat loads instead of waiting on the network for every file.
  const isStaticAsset =
    url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/');

  if (isStaticAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS).then((response) => {
          if (response.status === 200 && response.type === 'basic') {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first with fast Low Power Mode timeout for HTML navigations so deploys arrive fresh
  event.respondWith(
    fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS)
      .then((response) => {
        if (response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return (await caches.match('/')) || (await caches.match('/index.html'));
        }
      })
  );
});
