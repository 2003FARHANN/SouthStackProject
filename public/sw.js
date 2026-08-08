const CACHE_NAME = 'southstack-shell-v7';
const APP_SHELL = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/webllm-worker.js',
  '/vendor/jszip/jszip.min.js',
  '/vendor/monaco/vs/loader.js',
  '/vendor/monaco/vs/editor/editor.main.js',
  '/vendor/monaco/vs/editor/editor.main.css',
  '/vendor/web-llm/index.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.url.startsWith('ws:') || request.url.startsWith('wss:')) return;
  const isNavigation = request.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (isNavigation) {
      try {
        const fresh = await fetch(request);
        cache.put(request, fresh.clone());
        return fresh;
      } catch {
        return (await cache.match(request)) || (await cache.match('/index.html'));
      }
    }
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) {
      event.waitUntil(fetch(request).then((response) => {
        if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
      }).catch(() => {}));
      return cached;
    }
    try {
      const fresh = await fetch(request);
      if (fresh && (fresh.ok || fresh.type === 'opaque')) cache.put(request, fresh.clone());
      return fresh;
    } catch {
      return cached || Response.error();
    }
  })());
});
