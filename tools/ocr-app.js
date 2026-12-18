/* Text aus Bild als App: Tesseract (Texterkennung) läuft als WebAssembly im Browser. Alles liegt lokal im Repo. */
import {DocView, dv, html, render, useState, useEffect, useRef, Shell, Icon, Seg, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes, baseName, rd, wr, save, copyText} from './common.js';

const O = window.OCR, S = window.SCAN, SP = window.SPELL, MKEY = 'sw-ocr-mode', DPI = 200, MAXEDGE = 3000, MAXPAGES = 100, WARNPAGES = 30, MAXBYTES = 100 * 1024 * 1024;
const LANGS = {deu: ['Deutsch', 'deu'], eng: ['Englisch', 'eng'], both: ['Beides', 'deu+eng']};
const LDATA = {deu: '1,3 MB', eng: '2,9 MB', both: '4,2 MB'};
const dir = new URL('./lib/tesseract/', location.href).href;
/* Wortlisten für die Rechtschreib-Hilfe, werden erst beim ersten Gebrauch geladen */
const WLIST = {deu: ['de'], eng: ['en'], both: ['de', 'en']}, WSIZE = {deu: 'etwa 1 MB', eng: 'etwa 0,5 MB', both: 'etwa 1,5 MB'};
const dicts = {};
const wordList = l => dicts[l] || (dicts[l] = fetch(new URL('./lib/words/' + l + '-v1.txt', location.href).href).then(r => { if (!r.ok) throw new Error('wl'); return r.text(); }).then(t => SP.dict(t)).catch(e => { delete dicts[l]; throw e; }));
const loadDict = async lang => { const ds = await Promise.all(WLIST[lang].map(wordList)); return SP.merge(ds); };
const keepWords = new Set(); /* "So lassen": nur bis die Seite geschlossen wird, nichts wird gespeichert */
/* Ausschnitt des Fotos rund um ein Wort, für die Prüfung Wort für Wort */
const bmpCache = new WeakMap();
async function cropWord(page, w) {
  let bmp = bmpCache.get(page.jpeg); if (!bmp) { bmp = await createImageBitmap(page.jpeg); bmpCache.set(page.jpeg, bmp); }
  const h = Math.max(8, w.y1 - w.y0), x0 = Math.max(0, w.x0 - h * 2.5), x1 = Math.min(bmp.width, w.x1 + h * 2.5), y0 = Math.max(0, w.y0 - h * 0.7), y1 = Math.min(bmp.height, w.y1 + h * 0.7);
  const k = Math.min(3, 640 / (x1 - x0), 160 / (y1 - y0)), c = mkCanvas(Math.max(1, Math.round((x1 - x0) * k)), Math.max(1, Math.round((y1 - y0) * k))), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  x.strokeStyle = '#e07a00'; x.lineWidth = 2; x.strokeRect((w.x0 - x0) * k - 3, (w.y0 - y0) * k - 3, (w.x1 - w.x0) * k + 6, (w.y1 - w.y0) * k + 6);
  return c.toDataURL('image/jpeg', 0.85);
}
/* Der Kern braucht SIMD (alle Browser seit 2023). Kurzer Test mit einem winzigen WebAssembly-Programm. */
const hasSimd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } };
const tick = () => new Promise(r => setTimeout(r, 0));
const toBlob = (cv, t, q) => new Promise(r => cv.toBlob(r, t, q));
let pdfjsP = null;
const lib = () => pdfjsP || (pdfjsP = import('./lib/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', location.href).href; return m; }));
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Das Erkennungsprogramm konnte nicht geladen werden. Lade die Seite neu und versuche es noch einmal.')); document.head.appendChild(s); });

/* Foto aufbereiten wie im Dokument-Scanner: Blatt finden und gerade rücken, Schatten und ungleiches Licht ausgleichen,
   kleine Bilder größer rechnen. Gibt das neue Bild und zurück, ob ein Blatt erkannt wurde. */
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pix = cv => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
function prepare(cv) {
  if (!S) return {cv, found: false};
  const kd = Math.min(1, 400 / Math.max(cv.width, cv.height)), dc = mkCanvas(Math.max(1, Math.round(cv.width * kd)), Math.max(1, Math.round(cv.height * kd)));
  dc.getContext('2d').drawImage(cv, 0, 0, dc.width, dc.height);
  const det = S.detect(pix(dc));
  let img = pix(cv);
  if (det.found) { const q = det.quad.map(p => [p[0] * cv.width, p[1] * cv.height]), [w, h] = S.outSize(q, MAXEDGE); img = S.warp(img, q, w, h); }
  img = S.filter(img, 'scan');
  if (S.straighten) img = S.straighten(img).img;
  let out = mkCanvas(img.width, img.height); out.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  if (det.found) { /* schmalen Rand abschneiden: dort liegen oft Reste vom Tisch, die als Zeichen gelesen würden */
    const m = Math.round(Math.min(out.width, out.height) * 0.015), c = mkCanvas(out.width - 2 * m, out.height - 2 * m);
    c.getContext('2d').drawImage(out, m, m, c.width, c.height, 0, 0, c.width, c.height); out = c; }
  const m = Math.max(out.width, out.height);
  if (m < 2200) { const k = Math.min(2.5, 2200 / m), big = mkCanvas(Math.round(out.width * k), Math.round(out.height * k)), x = big.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(out, 0, 0, big.width, big.height); out = big; }
  return {cv: out, found: det.found};
}
async function imgToCanvas(file, rot, boost, prep, info) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(/heic|heif/i.test(file.type + file.name) ? 'HEIC-Fotos kann dieser Browser nicht lesen. Wandle sie zuerst mit „HEIC zu JPG“ um.' : 'Das Bild konnte nicht gelesen werden. Erlaubt sind JPG, PNG und WebP.'); }
  const k = Math.min(1, MAXEDGE / Math.max(bmp.width, bmp.height));
  let src = mkCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k)); { const x = src.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, src.width, src.height); x.drawImage(bmp, 0, 0, src.width, src.height); }
  if (bmp.close) bmp.close();
  if (prep) { const r = prepare(src); src = r.cv; if (info) info.found = r.found; }
  const w = src.width, h = src.height, swap = rot % 2;
  const cv = mkCanvas(swap ? h : w, swap ? w : h);
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.translate(cv.width / 2, cv.height / 2); x.rotate(rot * Math.PI / 2); x.drawImage(src, -w / 2, -h / 2, w, h); x.setTransform(1, 0, 0, 1, 0, 0);
  return enhance(cv, boost);
}
/* Sprechblasen im Bild finden (auf einer kleinen Kopie, schnell). Ergebnis in Pixeln des großen Bildes. */
function findBubbles(cv) {
  const k = Math.min(1, 900 / Math.max(cv.width, cv.height)), sc = mkCanvas(Math.max(1, Math.round(cv.width * k)), Math.max(1, Math.round(cv.height * k)));
  sc.getContext('2d').drawImage(cv, 0, 0, sc.width, sc.height);
  return O.bubbles(pix(sc)).map(b => ({...b, k}));
}
/* eine Blase ausschneiden: außerhalb der Blase wird alles weiß, kleine Blasen werden größer gerechnet */
function bubbleCanvas(cv, b) {
  const pad = 3, x0 = Math.max(0, Math.floor((b.x - pad) / b.k)), y0 = Math.max(0, Math.floor((b.y - pad) / b.k));
  const x1 = Math.min(cv.width, Math.ceil((b.x + b.w + pad) / b.k)), y1 = Math.min(cv.height, Math.ceil((b.y + b.h + pad) / b.k)), w = x1 - x0, h = y1 - y0;
  const up = w < 700 ? Math.min(3, 700 / w) : 1, c = mkCanvas(Math.round(w * up), Math.round(h * up)), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, x0, y0, w, h, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) {
    const mx = Math.floor((x0 + xx / up) * b.k) - b.x, my = Math.floor((y0 + y / up) * b.k) - b.y;
    const at = (u, v) => u >= 0 && v >= 0 && u < b.w && v < b.h && b.mask[v * b.w + u];
    const inside = at(mx, my) && at(mx - 1, my) && at(mx + 1, my) && at(mx, my - 1) && at(mx, my + 1);
    if (!inside) { const i = (y * c.width + xx) * 4; p[i] = p[i + 1] = p[i + 2] = 255; }
  }
  x.putImageData(d, 0, 0);
  /* schräg fotografierte Blase gerade drehen */
  const pts = []; for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) { const i = (y * c.width + xx) * 4; if (p[i] + p[i + 1] + p[i + 2] < 300) pts.push([xx, y]); }
  const ang = pts.length > 50 ? O.skew(pts, c.height) : 0;
  if (Math.abs(ang) >= 1) {
    const r = mkCanvas(c.width, c.height), rx = r.getContext('2d'); rx.fillStyle = '#fff'; rx.fillRect(0, 0, r.width, r.height);
    rx.translate(r.width / 2, r.height / 2); rx.rotate(-ang * Math.PI / 180); rx.drawImage(c, -c.width / 2, -c.height / 2);
    return {c: r, x0, y0, up, rot: true};
  }
  return {c, x0, y0, up};
}
/* Vorschau: gefundene Blasen rot umranden und nummerieren */
function markBubbles(cv, bs) {
  const x = cv.getContext('2d'), lw = Math.max(3, cv.width / 300); x.setTransform(1, 0, 0, 1, 0, 0); x.lineWidth = lw; x.strokeStyle = '#d33'; x.fillStyle = '#d33'; x.font = 'bold ' + Math.round(lw * 9) + 'px sans-serif';
  bs.forEach((b, i) => { const X = b.x / b.k, Y = b.y / b.k; x.strokeRect(X, Y, b.w / b.k, b.h / b.k); x.fillText(String(i + 1), X + lw * 2, Y + lw * 9); });
}

/* Graustufen und Kontrast strecken, hilft bei Fotos mit grauem Papier */
function enhance(cv, boost) {
  if (!boost) return cv;
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height), p = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0; p[i] = p[i + 1] = p[i + 2] = g; hist[g]++; }
  const n = p.length / 4; let lo = 0, hi = 255, s = 0; for (; lo < 255; lo++) { s += hist[lo]; if (s > n * 0.01) break; } s = 0; for (; hi > 0; hi--) { s += hist[hi]; if (s > n * 0.01) break; }
  if (hi - lo > 20) for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, (p[i] - lo) * 255 / (hi - lo))); p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(d, 0, 0); return cv;
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('src'), [lang, setLang] = useState('deu');
  const [src, setSrc] = useState(null), [pg, setPg] = useState(0), [zoom, setZoom] = useState(1);
  useEffect(() => { setZoom(1); }, [src, pg]);
  const [res, setRes] = useState(null), [edited, setEdited] = useState(null), [join, setJoin] = useState(false), [dehy, setDehy] = useState(false);
  const [spell, setSpell] = useState('ask'), [iss, setIss] = useState([]), [dec, setDec] = useState([]), [rv, setRv] = useState(-1), [crop, setCrop] = useState(''), [own, setOwn] = useState('');
  const [rot, setRot] = useState(0), [boost, setBoost] = useState(false), [prep, setPrep] = useState(true), [comic, setComic] = useState(false), [range, setRange] = useState('');
  const [prog, setProg] = useState(-1), [step, setStep] = useState(''), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [prev, setPrev] = useState('');
  const [msg, say] = useToast();
  const fileRef = useRef(), workerRef = useRef(null), workerLang = useRef(''), cancel = useRef(false), pdfRef = useRef(null);

  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  useEffect(() => () => { if (workerRef.current) workerRef.current.terminate(); }, []);
  const urlRef = useRef(''); const setPreview = blob => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = blob ? URL.createObjectURL(blob) : ''; setPrev(urlRef.current); };

  async function take(files) {
    files = Array.from(files || []).filter(Boolean); if (!files.length) return;
    const pdf = files.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (pdf) files = [pdf]; else files = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
    if (!files.length) return say('Das habe ich nicht verstanden. Wähle ein Foto (JPG, PNG, WebP) oder eine PDF.');
    if (files.some(f => f.size > MAXBYTES)) return say('Die Datei ist größer als 100 MB. Das ist für den Browser zu viel.');
    say('Wird gelesen …', true);
    try {
      let s;
      if (pdf) {
        const m = await lib(), bytes = new Uint8Array(await pdf.arrayBuffer());
        const doc = await m.getDocument({data: bytes.slice(0), standardFontDataUrl: new URL('./lib/standard_fonts/', location.href).href, wasmUrl: new URL('./lib/wasm/', location.href).href, isEvalSupported: false}).promise;
        if (pdfRef.current) { try { pdfRef.current.destroy(); } catch (e) {} } pdfRef.current = doc;
        s = {kind: 'pdf', name: pdf.name, n: doc.numPages, files: [pdf]};
      } else { if (pdfRef.current) { try { pdfRef.current.destroy(); } catch (e) {} pdfRef.current = null; } s = {kind: 'img', name: files[0].name + (files.length > 1 ? ' + ' + (files.length - 1) : ''), n: files.length, files}; }
      setSrc(s); setRes(null); setEdited(null); setIss([]); setDec([]); setRv(-1); setPg(0); setRange(''); setRot(0);
      const info = await showPage(s, 0, 0, boost); setTab(null);
      say(s.kind === 'pdf' && s.n > WARNPAGES ? 'Die PDF hat ' + s.n + ' Seiten. Das dauert lange. Im Experten-Modus kannst du Seiten auswählen.' : info.bubbles != null ? (info.bubbles ? info.bubbles + (info.bubbles === 1 ? ' mögliche Sprechblase' : ' mögliche Sprechblasen') + ' gefunden. Jede wird für sich gelesen.' : 'Keine Sprechblasen gefunden. Das Bild wird als Ganzes gelesen.') : info.found ? 'Blatt erkannt, gerade gerückt und aufgehellt. So wird es gelesen.' : '', true);
    } catch (e) { say(/password/i.test((e && (e.name + e.message)) || '') ? 'Die PDF ist passwortgeschützt und kann hier nicht gelesen werden.' : (e && e.message && !/getDocument|Invalid PDF/i.test(e.message) ? e.message : 'Die Datei konnte nicht gelesen werden.')); }
  }
  const takeRef = useRef(); takeRef.current = take;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); takeRef.current(e.dataTransfer.files); },
      paste: e => { const fs = e.clipboardData && e.clipboardData.files; if (fs && fs.length && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) { e.preventDefault(); takeRef.current(fs); } }};
    Object.entries(on).forEach(([k, f]) => addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => removeEventListener(k, f));
  }, []);

  /* eine Seite als Bild bereitstellen (Canvas) */
  async function pageCanvas(s, i, r, b, info) {
    if (s.kind === 'img') return imgToCanvas(s.files[i], r, b, prep, info);
    const page = await pdfRef.current.getPage(i + 1), v1 = page.getViewport({scale: 1, rotation: (page.rotate + r * 90) % 360});
    let sc = DPI / 72; const mx = Math.max(v1.width, v1.height) * sc; if (mx > MAXEDGE) sc *= MAXEDGE / mx;
    const v = page.getViewport({scale: sc, rotation: (page.rotate + r * 90) % 360}), cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
    await page.render({canvas: cv, viewport: v, background: 'white'}).promise; page.cleanup(); return enhance(cv, b);
  }
  async function showPage(s, i, r, b) {
    const info = {}, cv = await pageCanvas(s, i, r, b, info);
    if (comic) { const bs = findBubbles(cv); info.bubbles = bs.length; markBubbles(cv, bs); }
    setPreview(await toBlob(cv, 'image/jpeg', 0.85)); return info;
  }
  useEffect(() => {
    if (src && !busy) showPage(src, pg, rot, boost).then(info => { if (comic) say(info.bubbles ? info.bubbles + (info.bubbles === 1 ? ' mögliche Sprechblase' : ' mögliche Sprechblasen') + ' gefunden. Jede wird für sich gelesen.' : 'Keine Sprechblasen gefunden. Das Bild wird als Ganzes gelesen.', true); }).catch(() => {});
  }, [pg, rot, boost, prep, comic]);

  function pageList() {
    if (!src) return [];
    if (!(adv && src.kind === 'pdf' && range.trim())) return Array.from({length: src.n}, (_, i) => i);
    const out = [], seen = {};
    range.split(/[,;\s]+/).filter(Boolean).forEach(x => {
      const m = /^(\d+)?(?:-(\d+)?)?$/.exec(x); if (!m || (!m[1] && !m[2])) throw new Error('„' + x + '“ ist kein gültiger Seitenbereich. Erlaubt ist zum Beispiel 1-3, 5');
      let a, b; if (x.indexOf('-') < 0) a = b = +m[1]; else { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : src.n; } if (a > b) [a, b] = [b, a];
      if (a < 1 || b > src.n) throw new Error('Die Datei hat nur ' + src.n + ' Seiten, „' + x + '“ passt nicht.');
      for (let i = a; i <= b; i++) if (!seen[i]) { seen[i] = 1; out.push(i - 1); }
    });
    return out;
  }
  async function engine(code) {
    if (workerRef.current && workerLang.current === code) return workerRef.current;
    if (workerRef.current) { await workerRef.current.terminate(); workerRef.current = null; }
    if (!window.Tesseract) await loadScript(dir + 'tesseract.min.js');
    if (!hasSimd()) throw new Error('Dieser Browser ist zu alt für die Texterkennung. Aktualisiere ihn oder probiere einen anderen.');
    const w = await window.Tesseract.createWorker(code.split('+'), 1, {workerPath: dir + 'worker.min.js', corePath: dir + 'tesseract-core-simd-lstm.wasm.js', langPath: dir + 'lang', cacheMethod: 'none', workerBlobURL: false, gzip: true,
      logger: m => { if (m.status === 'recognizing text') setProg(progBase.current + m.progress * progSpan.current); else if (/loading|initializ/.test(m.status)) setStep('Sprachdaten werden geladen …'); }});
    workerRef.current = w; workerLang.current = code; return w;
  }
  const progBase = useRef(0), progSpan = useRef(1);

  async function run() {
    if (busy || !src) return; let list;
    try { list = pageList(); } catch (e) { return say(e.message); }
    if (!list.length) return say('Keine Seite ausgewählt.');
    if (list.length > MAXPAGES) return say('Das sind mehr als ' + MAXPAGES + ' Seiten. Wähle im Experten-Modus einen Bereich.');
    setBusy(true); cancel.current = false; setProg(0); setStep('Wird vorbereitet …'); say('');
    const pages = [], t0 = Date.now();
    try {
      const w = await engine(LANGS[lang][1]);
      for (let k = 0; k < list.length; k++) {
        if (cancel.current) throw new Error('cancel');
        setStep(list.length > 1 ? 'Seite ' + (k + 1) + ' von ' + list.length : 'Text wird erkannt …'); progBase.current = k / list.length; progSpan.current = 1 / list.length; setProg(k / list.length);
        const cv = await pageCanvas(src, list[k], rot, boost), blob = await toBlob(cv, 'image/jpeg', 0.85);
        const bs = comic ? findBubbles(cv) : [];
        if (bs.length) {
          /* jede Sprechblase einzeln als Textblock lesen, Unsicheres (Zeichnung statt Schrift) weglassen */
          await w.setParameters({tessedit_pageseg_mode: '6'});
          const texts = [], ws = [], kept = [];
          for (let n = 0; n < bs.length; n++) {
            if (cancel.current) throw new Error('cancel');
            progBase.current = (k + n / bs.length) / list.length; progSpan.current = 1 / list.length / bs.length;
            const {c, x0, y0, up} = bubbleCanvas(cv, bs[n]), r = await w.recognize(c, {}, {text: true, blocks: true});
            const t = O.bubbleText(r.data.text), bw = O.words(r.data), conf = O.confidence(bw);
            if (t.replace(/[^\p{L}\p{N}]/gu, '').length < 2 || conf < 55) continue;
            texts.push(t); kept.push(bs[n]); bw.forEach(q => ws.push({...q, x0: x0 + q.x0 / up, x1: x0 + q.x1 / up, y0: y0 + q.y0 / up, y1: y0 + q.y1 / up}));
          }
          await w.setParameters({tessedit_pageseg_mode: '3'});
          markBubbles(cv, kept); const marked = await toBlob(cv, 'image/jpeg', 0.85);
          pages.push({n: list[k], text: texts.join('\n\n'), words: ws, wpx: cv.width, hpx: cv.height, jpeg: blob, marked, bubbles: kept.length, conf: O.confidence(ws)}); await tick();
          continue;
        }
        const r = await w.recognize(blob, {}, {text: true, blocks: true});
        if (cancel.current) throw new Error('cancel');
        const ws = O.words(r.data);
        pages.push({n: list[k], text: r.data.text || '', words: ws, wpx: cv.width, hpx: cv.height, jpeg: blob, conf: O.confidence(ws)}); await tick();
      }
      const text = pages.map(p => p.text.trim()).filter(Boolean).join('\n\n');
      /* Rechtschreib-Hilfe: unsichere Wörter suchen, im Modus "Automatisch" eindeutige gleich ersetzen */
      let found = [], pre = [], spellNote = '';
      if (spell !== 'off' && text.trim() && SP) {
        setStep('Wörter werden geprüft …'); setProg(1); await tick();
        try {
          const D = await loadDict(lang), all = []; pages.forEach((p, pi) => p.words.forEach(w => all.push({...w, page: pi})));
          found = SP.check(D, text, {words: all, keep: keepWords}).map(x => ({...x, w: x.word != null ? all[x.word] : null}));
          pre = found.map(x => spell === 'auto' && x.sure ? x.sugg[0] : undefined);
        } catch (e) { spellNote = 'Die Wortliste konnte nicht geladen werden. Der Text ist trotzdem da, nur ohne Prüfung.'; }
      }
      setIss(found); setDec(pre); setRv(-1);
      setRes({pages, raw: text, secs: Math.round((Date.now() - t0) / 1000)}); setEdited(null); setPg(0);
      const first = pages[0]; if (first) setPreview(first.marked || first.jpeg);
      setTab('text');
      const nb = pages.reduce((a, p) => a + (p.bubbles || 0), 0);
      const na = pre.filter(x => x != null).length, nq = found.length - na;
      const spellMsg = spellNote || (found.length ? (na ? na + (na === 1 ? ' Wort' : ' Wörter') + ' korrigiert. ' : '') + (nq ? nq + (nq === 1 ? ' Wort ist' : ' Wörter sind') + ' unsicher. ' + dv('Tippe', 'Klicke') + ' auf „Wörter prüfen“.' : '') : '');
      say(text.trim() ? [nb ? nb + (nb === 1 ? ' Sprechblase' : ' Sprechblasen') + ' gelesen, jede als eigener Absatz.' : '', spellMsg].filter(Boolean).join(' ') : 'Es wurde kein Text erkannt. Mach das Foto gerade, bei gutem Licht und ohne Spiegelung, oder wähle eine andere Sprache.', !!text.trim());
    } catch (e) {
      if (e && e.message === 'cancel') { say('Abgebrochen.', true); try { if (workerRef.current) await workerRef.current.terminate(); } catch (x) {} workerRef.current = null; workerLang.current = ''; }
      else { say((e && e.message && /geladen|Sprachdaten|network|fetch|load/i.test(e.message) ? 'Die Sprachdaten konnten nicht geladen werden. Prüfe deine Verbindung und versuche es noch einmal.' : 'Die Texterkennung hat nicht geklappt: ' + ((e && e.message) || 'unbekannter Fehler'))); workerRef.current = null; workerLang.current = ''; }
    }
    setBusy(false); setProg(-1); setStep('');
  }
  const stop = () => { cancel.current = true; if (workerRef.current) { workerRef.current.terminate(); workerRef.current = null; workerLang.current = ''; } };

  const fixed = res ? (iss.length ? SP.apply(res.raw, iss.map((x, i) => ({start: x.start, end: x.end, to: dec[i] == null ? null : dec[i]}))) : res.raw) : '';
  const shown = res ? (edited != null ? edited : O.tidy(fixed, {join, dehyphen: dehy})) : '';
  const changed = dec.filter(x => x != null).length, open = iss.length ? dec.filter((x, i) => i < iss.length && x === undefined).length : 0;
  /* Prüfung Wort für Wort */
  const cw = rv >= 0 ? iss[rv] : null;
  useEffect(() => {
    setCrop(''); setOwn(cw ? (dec[rv] != null ? dec[rv] : cw.text) : '');
    if (cw && cw.w && res) { if (cw.w.page !== pg) setPg(cw.w.page); cropWord(res.pages[cw.w.page], cw.w).then(setCrop).catch(() => {}); }
  }, [rv, iss]);
  const nChanged = d => d.filter(x => x != null).length;
  function next(i, d) { setDec(d); const n = i + 1; if (n >= iss.length) { setRv(-1); say('Fertig. ' + nChanged(d) + (nChanged(d) === 1 ? ' Wort' : ' Wörter') + ' geändert.', true); } else setRv(n); }
  const pick = v => { const d = dec.slice(); d[rv] = v; next(rv, d); };
  const keep = () => { const lw = cw.text.toLowerCase(); keepWords.add(lw); const d = dec.slice(); iss.forEach((x, i) => { if (x.text.toLowerCase() === lw && (i === rv || d[i] === undefined)) d[i] = null; }); next(rv, d); };
  const takeAll = () => { const d = iss.map((x, i) => dec[i] === undefined ? x.sugg[0] : dec[i]); setDec(d); setRv(-1); say('Alle Vorschläge übernommen. ' + nChanged(d) + (nChanged(d) === 1 ? ' Wort' : ' Wörter') + ' geändert.', true); };
  const st = O.stats(shown);
  async function copy() { if (!shown) return; const ok = await copyText(shown); say(ok ? 'Text kopiert.' : 'Kopieren hat nicht geklappt. Markiere den Text und kopiere ihn von Hand.', ok); }
  const txtSave = () => { save(new Blob(['﻿' + shown], {type: 'text/plain;charset=utf-8'}), baseName(src.name) + '.txt'); say('Textdatei gespeichert.', true); };
  async function pdfSave() {
    setBusy(true); say('Wird gespeichert …', true);
    try {
      const fixW = new Map(); iss.forEach((x, i) => { if (dec[i] != null && x.w) fixW.set(x.w, (fixW.get(x.w) || x.w.text).replace(x.text, dec[i])); });
      const pages = await Promise.all(res.pages.map(async (p, pi) => ({img: new Uint8Array(await p.jpeg.arrayBuffer()), wpx: p.wpx, hpx: p.hpx,
        words: p.words.map(w => { const f = [...fixW.keys()].find(k => k.page === pi && k.x0 === w.x0 && k.y0 === w.y0 && k.text === w.text); return f ? {...w, text: fixW.get(f)} : w; })})));
      const bytes = await O.searchablePdf(PDFLib, pages, src.kind === 'pdf' ? DPI : 72 * Math.max(1, Math.round(Math.max(...pages.map(p => Math.max(p.wpx, p.hpx))) / 842)));
      save(new Blob([bytes], {type: 'application/pdf'}), baseName(src.name) + '-durchsuchbar.pdf'); say('Gespeichert (' + fmtBytes(bytes.length) + '). Der Text ist unsichtbar über dem Bild.', true);
    } catch (e) { say('Das Speichern hat nicht geklappt.'); }
    setBusy(false);
  }
  const cur = res && res.pages.find(p => p.n === (src && src.kind === 'pdf' ? pg : pg)) || (res && res.pages[pg]);
  const pagesN = res ? res.pages.length : src ? src.n : 0;

  const tabs = [{id: 'src', label: 'Quelle', icon: 'camera'}, {id: 'lang', label: 'Sprache', icon: 'swap'}, {id: 'text', label: 'Text', icon: 'type', badge: res && st.words ? '' : undefined}, {id: 'out', label: 'Export', icon: 'download'}];
  tabs[2].badge = undefined;
  const panels = {
    src: html`<div><button class="btn sm full" type="button" onClick=${() => fileRef.current.click()}><${Icon} n="camera"/>Foto oder PDF wählen</button>
      <p class="hint">Auf dem Handy kannst du hier auch direkt ein Foto aufnehmen. Am PC geht auch Einfügen mit Strg+V oder Ziehen auf die Seite. Mehrere Fotos auf einmal sind möglich.</p>
      <p class="hint"><strong>Für ein gutes Ergebnis:</strong> Das ganze Blatt aufs Foto, möglichst flach, ohne Spiegelung. Schräge Fotos und Schatten gleicht das Tool aus. Handschrift wird schlecht erkannt.</p>
      ${src && html`<p class="sum">${src.name} · ${src.n} ${src.n === 1 ? (src.kind === 'pdf' ? 'Seite' : 'Bild') : (src.kind === 'pdf' ? 'Seiten' : 'Bilder')}</p>`}
      <${Seg} label="Was ist auf dem Bild?" v=${comic ? 'comic' : 'text'} set=${v => setComic(v === 'comic')} opts=${[['text', 'Text'], ['comic', 'Comic']]} disabled=${busy}/>
      ${comic && html`<p class="hint">Im Comic-Modus sucht das Tool die Sprechblasen und liest jede für sich. In der Vorschau sind sie rot umrandet und nummeriert. Der Text kommt Blase für Blase, jede als eigener Absatz.</p>`}
      ${src && src.kind === 'img' && html`<${Toggle} label="Foto aufbereiten" v=${prep} set=${setPrep}/>`}
      ${adv && src && src.kind === 'pdf' && html`<label class="fld"><span>Seiten (leer = alle)</span><input value=${range} onInput=${e => setRange(e.target.value)} placeholder="zum Beispiel 1-3, 5" autocomplete="off"/></label>`}
      ${adv && src && html`<div class="g2" style="margin-top:8px"><button class="btn alt sm" type="button" disabled=${busy} onClick=${() => setRot((rot + 3) % 4)}>Drehen ↺</button><button class="btn alt sm" type="button" disabled=${busy} onClick=${() => setRot((rot + 1) % 4)}>Drehen ↻</button></div>
        <${Toggle} label="Kontrast verbessern (Graustufen)" v=${boost} set=${setBoost}/>`}
      <p class="safe"><${Icon} n="shield"/><span>Deine Datei bleibt auf deinem Gerät. Es gibt keinen Server, der sie sehen könnte.</span></p></div>`,
    lang: html`<div><${Seg} label="Sprache im Text" v=${lang} set=${setLang} opts=${Object.entries(LANGS).map(([k, v]) => [k, v[0]])}/>
      <p class="hint">Beim ersten Mal lädt das Tool die Sprachdaten (${LDATA[lang]}) von dieser Website. Das ist keine Verbindung zu Dritten. Danach hält sie dein Browser bereit, auch ohne Internet.</p>
      <p class="hint">Bei gemischten Texten wähle „Beides“. Das dauert etwas länger.</p>
      <${Seg} label="Rechtschreibung" v=${spell} set=${setSpell} opts=${[['off', 'Aus'], ['ask', 'Prüfen'], ['auto', 'Auto']]} disabled=${busy}/>
      <p class="hint">${spell === 'off' ? 'Der Text bleibt so, wie er gelesen wurde.' : spell === 'ask' ? 'Wörter, die nicht in der Wortliste stehen, kannst du danach unter „Text“ einzeln prüfen. Du entscheidest bei jedem Wort.' : 'Eindeutige Lesefehler werden gleich ersetzt, der Rest bleibt zum Prüfen. Unter „Text“ kannst du alles prüfen und zurücknehmen.'}${spell !== 'off' ? ' Beim ersten Mal lädt das Tool dafür eine Wortliste (' + WSIZE[lang] + ') von dieser Website.' : ''}</p></div>`,
    text: html`<div>${res && cw ? html`<div class="spv">
        <div class="pnav"><button class="ib sm" type="button" aria-label="Voriges Wort" disabled=${rv === 0} onClick=${() => setRv(rv - 1)}>‹</button><span>Wort ${rv + 1} von ${iss.length}${dec[rv] != null ? ' · geändert' : dec[rv] === null ? ' · gelassen' : ''}</span><button class="ib sm" type="button" aria-label="Nächstes Wort" disabled=${rv >= iss.length - 1} onClick=${() => setRv(rv + 1)}>›</button></div>
        <div class="spimg">${crop ? html`<img src=${crop} alt="Ausschnitt aus dem Foto mit dem Wort"/>` : html`<span>${cw.w ? 'Ausschnitt wird geladen …' : 'Kein Ausschnitt'}</span>`}</div>
        <p class="spw">Gelesen: <strong>${cw.text}</strong></p>
        <div class="spsg">${cw.sugg.map(v => html`<button class="btn sm" type="button" onClick=${() => pick(v)}>${v}</button>`)}
          <button class="btn alt sm" type="button" onClick=${keep}>So lassen</button></div>
        <div class="spown"><label class="fld"><span>Eigenes Wort</span><input value=${own} onInput=${e => setOwn(e.target.value)} autocomplete="off" autocapitalize="off" spellcheck="false"/></label>
          <button class="btn alt sm" type="button" disabled=${!own.trim() || /\s/.test(own.trim())} onClick=${() => pick(own.trim())}>Übernehmen</button></div>
        <div class="g2"><button class="btn alt sm" type="button" onClick=${takeAll}>Alle übernehmen</button>
          <button class="btn alt sm" type="button" onClick=${() => setRv(-1)}>Fertig</button></div>
        <p class="hint">„So lassen“ merkt sich das Wort, bis du die Seite schließt. Gespeichert wird nichts.</p></div>`
      : res ? html`${iss.length > 0 && html`<div class="spbox">
          <p class="sum">${changed ? changed + (changed === 1 ? ' Wort geändert' : ' Wörter geändert') + ' · ' : ''}${open ? open + ' offen' : 'alle geprüft'}</p>
          <button class="btn sm full" type="button" disabled=${edited != null} onClick=${() => setRv(Math.max(0, dec.findIndex(x => x === undefined)))}><${Icon} n="check"/>Wörter prüfen (${iss.length})</button>
          ${edited != null && html`<p class="hint">Du hast den Text von Hand geändert. Die Prüfung geht nur vorher. Mit „Text erkennen“ fängst du neu an.</p>`}</div>`}
        <label class="fld"><span>Erkannter Text (du kannst ihn ändern)</span><textarea rows="9" value=${shown} onInput=${e => setEdited(e.target.value)} style="min-height:150px;font-family:'DM Mono',monospace;font-size:.85rem"/></label>
        <p class="sum">${st.words} Wörter · ${st.chars} Zeichen${res.pages.length ? ' · Sicherheit ' + Math.round(res.pages.reduce((a, p) => a + p.conf, 0) / res.pages.length) + ' %' : ''}</p>
        ${adv && html`<${Toggle} label="Zeilenumbrüche im Absatz zusammenführen" v=${join} set=${v => { setJoin(v); setEdited(null); }}/><${Toggle} label="Silbentrennung am Zeilenende auflösen" v=${dehy} set=${v => { setDehy(v); setEdited(null); }}/>`}
        <button class="btn sm full" type="button" disabled=${!shown} onClick=${copy}><${Icon} n="copy"/>Text kopieren</button>
        <p class="hint">Den kopierten Text können andere Apps auf deinem Gerät aus der Zwischenablage lesen. Bei Ausweisen oder Verträgen denke daran.</p>` : html`<p class="hint">Hier erscheint der Text, sobald du „Text erkennen“ gedrückt hast.</p>`}</div>`,
    out: html`<div>${res ? html`<button class="btn sm full" type="button" disabled=${!shown || busy} onClick=${txtSave}><${Icon} n="download"/>Als Textdatei (.txt)</button>
        <button class="btn alt sm full" type="button" style="margin-top:10px" disabled=${busy || !res.pages.some(p => p.words.length)} onClick=${pdfSave}><${Icon} n="doc"/>Als durchsuchbare PDF</button>
        <p class="hint">Die durchsuchbare PDF zeigt das Originalbild, darüber liegt der erkannte Text unsichtbar. Sie ist größer als die Ausgangsdatei. Sonderzeichen außerhalb des westeuropäischen Satzes fallen dort weg.</p>` : html`<p class="hint">Erst „Text erkennen“, dann kannst du speichern.</p>`}</div>`
  };

  const boxes = cur && cur.n === (src && src.kind === 'pdf' ? pg : pg) ? cur : null;
  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <${DocView} cls="ocrwork" zoom=${zoom} setZoom=${setZoom} bar=${!!src}>${!src
      ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="camera"/><strong>Foto oder PDF wählen</strong><span>${dv('Tippen', 'Klicken')}, einfügen oder hierher ziehen. Die Datei bleibt auf deinem Gerät.</span></button>`
      : html`<div class="ocrpv">${prev && html`<img src=${prev} alt="Vorschau der Seite ${pg + 1}" onLoad=${e => e.target.parentNode.style.setProperty('--ar', e.target.naturalWidth / e.target.naturalHeight)}/>`}
          ${boxes && cw && cw.w && cw.w.page === pg && html`<svg viewBox=${'0 0 ' + boxes.wpx + ' ' + boxes.hpx} preserveAspectRatio="none"><rect x=${cw.w.x0 - 6} y=${cw.w.y0 - 6} width=${cw.w.x1 - cw.w.x0 + 12} height=${cw.w.y1 - cw.w.y0 + 12} fill="rgba(224,122,0,.18)" stroke="#e07a00" stroke-width=${Math.max(3, boxes.wpx / 300)}/></svg>`}
          ${boxes && adv && html`<svg viewBox=${'0 0 ' + boxes.wpx + ' ' + boxes.hpx} preserveAspectRatio="none">${boxes.words.map(w => html`<rect x=${w.x0} y=${w.y0} width=${w.x1 - w.x0} height=${w.y1 - w.y0} fill="none" stroke=${w.conf < 60 ? '#e07a00' : '#2a8f5a'} stroke-width="2"/>`)}</svg>`}</div>`}<//>
    <div>
      ${src && pagesN > 1 && html`<div class="pnav"><button class="ib sm" type="button" aria-label="Vorherige Seite" disabled=${pg === 0} onClick=${() => setPg(pg - 1)}>‹</button><span>Seite ${pg + 1} von ${pagesN}</span><button class="ib sm" type="button" aria-label="Nächste Seite" disabled=${pg >= pagesN - 1} onClick=${() => setPg(pg + 1)}>›</button></div>`}
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + Math.round(prog * 100) + '%'}/></div><p class="sum">${step} ${Math.round(prog * 100)} %</p>`}
      <div class="row2">
        <button class="ib" type="button" aria-label="Datei wählen" disabled=${busy} onClick=${() => fileRef.current.click()}><${Icon} n="plus"/></button>
        ${busy ? html`<button class="btn alt" type="button" onClick=${stop}>Abbrechen</button>` : html`<button class="btn" type="button" disabled=${!src} onClick=${run}><${Icon} n="type"/>Text erkennen</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" multiple accept="image/*,application/pdf,.pdf" tabindex="-1" onChange=${e => { const f = e.target.files; take(f); e.target.value = ''; }}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Text aus Bild" current="text-erkennen.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${t => { setTab(t); say(''); }} dirty=${!!src}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
