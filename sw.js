/* Offline-Fähigkeit der Tool-Apps. Nur eigene Dateien, nichts Fremdes, nichts wird gesendet. */
const V = 'sw-apps-v33';
/* Große, unveränderliche Dateien (KI-Modell, Texterkennung, Bibliotheken) liegen in einem eigenen Cache. Er bleibt bei neuen Versionen stehen und wird nie im Hintergrund neu geladen. Ändert sich eine dieser Dateien, die Nummer hochzählen. */
const LIB = 'sw-lib-v1';
const LIBCORE = ['tools/lib/pdf-lib.min.js'];
const CORE = ['tools/dokument-scanner.html','tools/scan-app.js','tools/scan-core.js','tools/scan.webmanifest','tools/qr-code.html','tools/qr-app.js','tools/qr-core.js','tools/zip-store.js','tools/qr.webmanifest',
  'tools/bild-kompressor.html','tools/bild-app.js','tools/bild.webmanifest',
  'tools/video-werkzeug.html','tools/video-app.js','tools/video-core.js','tools/video.webmanifest','tools/text-erkennen.html','tools/ocr-app.js','tools/ocr-core.js','tools/spell-core.js','tools/ocr.webmanifest','tools/pdf-bearbeiten.html','tools/pdfedit-app.js','tools/pdfedit-core.js','tools/pdfedit.webmanifest','tools/pdf-werkzeug.html','tools/pdf-app.js','tools/pdf.webmanifest',
  'tools/rechnungsgenerator.html','tools/invoice-app.js','tools/invoice-core.js','tools/rechnung.webmanifest',
  'tools/common.js','tools/heic-zu-jpg.html','tools/heic-app.js','tools/heic-core.js','tools/heic.webmanifest',
  'tools/bild-pdf.html','tools/bildpdf-app.js','tools/bildpdf.webmanifest',
  'tools/passwort-generator.html','tools/passwort-app.js','tools/passwort-core.js','tools/passwort.webmanifest',
  'tools/wort-zaehler.html','tools/zaehler-app.js','tools/zaehler-core.js','tools/zaehler.webmanifest',
  'tools/einheiten-umrechner.html','tools/einheiten-app.js','tools/einheiten-core.js','tools/einheiten.webmanifest',
  'tools/datumsrechner.html','tools/datum-app.js','tools/datum-core.js','tools/datum.webmanifest',
  'tools/prozent-rechner.html','tools/prozent-app.js','tools/prozent-core.js','tools/prozent.webmanifest',
  'tools/json-formatter.html','tools/json-app.js','tools/json-core.js','tools/json.webmanifest',
  'assets/app/app.js','assets/app/help.js','assets/app/app.css','assets/app/vendor/preact-htm.js','assets/fonts/fonts.css','assets/brand/logo-160.png','assets/brand/logo-600.png'];
const base = new URL('./', self.location).href;
self.addEventListener('install', e => { e.waitUntil(Promise.all([caches.open(V).then(c => c.addAll(CORE.map(p => base + p))), caches.open(LIB).then(c => Promise.all(LIBCORE.map(p => c.match(base + p).then(h => h || c.add(base + p)))))]).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== LIB).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  /* Seiten: erst Netz (damit Updates sofort ankommen), sonst Cache. Dateien: Cache, im Hintergrund erneuern. Große Bibliotheken unter tools/lib/: nur Cache (eigener, dauerhafter Cache). */
  if (u.pathname.indexOf('/tools/lib/') >= 0) {
    e.respondWith(caches.open(LIB).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok && res.status === 200) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r, {ignoreSearch: true})));
  } else {
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
