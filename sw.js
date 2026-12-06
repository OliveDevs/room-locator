// Lets the site open like an app and keep working on bad wifi. Pages and the item list always try the network first
// (so changes staff make show at once) and fall back to the last copy saved here. Photos, scripts and styles come from
// the saved copy first. Nothing from other sites is kept, and nothing the staff page sends to GitHub goes through here.
const CACHE = 'lending-v1';
const CORE = ['./', 'index.html', 'app.js', 'v2.css', 'styles.css', 'nav.js', 'theme.js', 'data.json', 'room.json', 'layout.json', 'photos.json', 'kits.json', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('staff.html')) return;
  const fresh = r.mode === 'navigate' || /\.(json|html)$/.test(u.pathname) || u.pathname.endsWith('/');
  const key = fresh ? u.origin + u.pathname : r.url;
  if (fresh) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); } return res; })
      .catch(() => caches.match(key).then(m => m || caches.match(r.mode === 'navigate' ? 'index.html' : key)).then(m => m || Response.error())));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })));
  }
});
