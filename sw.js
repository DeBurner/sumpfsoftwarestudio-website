/* Offline-Fähigkeit der Tool-Apps. Nur eigene Dateien, nichts Fremdes, nichts wird gesendet. */
const V = 'sw-apps-v2';
const CORE = ['tools/qr-code.html','tools/qr-app.js','tools/qr-core.js','tools/zip-store.js','tools/qr.webmanifest',
  'tools/bild-kompressor.html','tools/bild-app.js','tools/bild.webmanifest',
  'tools/pdf-werkzeug.html','tools/pdf-app.js','tools/pdf.webmanifest','tools/lib/pdf-lib.min.js',
  'tools/rechnungsgenerator.html','tools/invoice-app.js','tools/invoice-core.js','tools/rechnung.webmanifest',
  'assets/app/app.js','assets/app/app.css','assets/app/vendor/preact-htm.js','assets/fonts/fonts.css','assets/brand/logo-160.png','assets/brand/logo-600.png'];
const base = new URL('./', self.location).href;
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(p => base + p))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  /* Seiten: erst Netz (damit Updates sofort ankommen), sonst Cache. Dateien: Cache, im Hintergrund erneuern. */
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r, {ignoreSearch: true})));
  } else {
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
