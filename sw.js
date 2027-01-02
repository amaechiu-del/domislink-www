'use strict';
const CACHE_NAME = 'domislink-travel-shell-v10';
const SHELL = ['/', '/index.html', '/manifest.json', '/favicon.svg', '/app.js', '/planner.js', '/planner.js?v=locale20270101', '/pwa-icon.svg', '/checklist-locale.mjs', '/vendor/locales.mjs', '/vendor/locale-bundles.mjs'];
const SHELL_PATHS = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k =>
    (k.startsWith('domislink-travel-shell-') || k === 'domislink-www-v2') && k !== CACHE_NAME
  ).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization') || !SHELL_PATHS.has(url.pathname + url.search)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Network-first; don't cache arbitrary, authenticated, third-party or API requests.
      const response = await fetch(request, { cache: 'no-store' });
      const cc = response.headers.get('cache-control') || '';
      if (response.ok && !response.redirected && !/no-store|private/i.test(cc)) {
        try { await cache.put(request, response.clone()); } catch { /* Quota or disabled storage must not break online navigation. */ }
      }
      return response;
    } catch {
      const cached = await cache.match(request);
      return cached || (request.mode === 'navigate' ? await cache.match('/index.html') : null) || Response.error();
    }
  })());
});
