// Offline-Cache: App-Hülle aus dem Cache, Daten immer zuerst frisch aus dem Netz.
const V = 'ki-info-v2';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.pathname.endsWith('.json') ? new Request(u.origin + u.pathname) : e.request;
  // Netz zuerst, bei Offline aus dem Cache
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(ca => ca.put(key, c)); } return r; })
    .catch(() => caches.match(key).then(m => m || caches.match('index.html'))));
});
