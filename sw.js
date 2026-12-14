/* PDF軽量保管 Service Worker（オフライン対応）
   - アプリ本体：ネットワーク優先、つながらないときは保存済みを使う
   - ライブラリ（CDN）：初回に保存し、以降はオフラインでも使う */
const V = 'pdfkeep-1.3.0';
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.allSettled([
      ...SHELL.map(u => c.add(u)),
      ...CDN.map(u => c.add(new Request(u, { mode: 'cors' })))
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  if (CDN.includes(r.url)) {
    e.respondWith((async () => {
      const m = await caches.match(r.url);
      if (m) return m;
      const n = await fetch(r);
      const c = await caches.open(V);
      c.put(r.url, n.clone());
      return n;
    })());
    return;
  }

  if (r.mode === 'navigate' || u.origin === location.origin) {
    e.respondWith((async () => {
      try {
        const n = await fetch(r);
        if (n.ok) { const c = await caches.open(V); c.put(r, n.clone()); }
        return n;
      } catch (err) {
        return (await caches.match(r, { ignoreSearch: true }))
          || (await caches.match('index.html'))
          || Response.error();
      }
    })());
  }
});
