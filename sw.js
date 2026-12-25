const CACHE = 'coach-v2';
const FILES = ['./','index.html','styles.css','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('coach-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
// Cache first, refresh in the background: opens instantly with no or filtered network.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const cached = caches.match(req, {ignoreSearch: true});
  const fresh = fetch(req.url, {cache: 'no-cache'}).then(async r => { if (r.ok) await (await caches.open(CACHE)).put(req, r.clone()); return r; });
  e.respondWith(cached.then(c => c || fresh));
  e.waitUntil(fresh.catch(() => {}));
});
