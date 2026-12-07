// Service worker: guarda o app para abrir offline. Mude VERSION a cada atualização do código.
const VERSION = 'v10';
const CACHE = 'indicadores-' + VERSION;
const SHELL = ['./', 'index.html', 'styles.css', 'js/config.js', 'js/store.js', 'js/nuvem.js', 'js/charts.js', 'js/demo.js', 'js/app.js',
  'manifest.webmanifest', 'assets/coplast.png', 'assets/riolimpo.jpg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const same = u.origin === location.origin;
  if (!same && u.hostname !== 'cdn.jsdelivr.net') return; // conector local etc.: o navegador resolve sozinho
  // rede primeiro (pega atualizações), cache como reserva offline
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request).then(m => m || (same ? caches.match('index.html') : Response.error()))));
});
