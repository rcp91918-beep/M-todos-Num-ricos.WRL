const V = '2.4.5';
const CACHE = 'metodos-numericos-' + V;
const ARCHIVOS = ['./', 'index.html', 'manifest-metodos.webmanifest', 'style.css', 'fuentes.css', 'app.js', 'math.js', 'chart.umd.js', 'mathlive.min.js', 'mn-icon.svg', 'mn-icon-192.png', 'mn-icon-512.png', 'mn-icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ARCHIVOS.map(async u => {
      const r = await fetch(new Request(u, { cache: 'reload' }));
      if (!r.ok) throw new Error('No se pudo bajar ' + u);
      await c.put(u, r);
    }));
    await self.skipWaiting();
  })()); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('metodos-numericos-')) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) { if (e.request.mode === 'navigate') return caches.match('index.html'); throw err; }
  })());
});
