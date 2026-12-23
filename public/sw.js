'use strict';
/* HelloStranger service worker: caches only the app shell so the page
   opens fast / can be installed. Chat, calls and APIs always need the
   network — nothing about chats is cached. */
const CACHE = 'hellostranger-shell-v1';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/qr.js',
  '/bd-areas.js', '/manifest.webmanifest', '/icon.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/') ||
      url.pathname === '/admin' || url.pathname === '/admin.html') return; // network only
  event.respondWith(
    fetch(event.request).then(res => {
      if (res.ok && url.origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(event.request, copy));
      }
      return res;
    }).catch(() => caches.match(event.request).then(hit => hit || caches.match('/index.html')))
  );
});
