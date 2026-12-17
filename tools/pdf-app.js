/* PDF-Werkzeug als App. pdf-lib (global PDFLib) und pdf.js laufen lokal im Browser. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Text, Pick, Seg, Range, Toggle, useToast, register} from '../assets/app/app.js';

const MKEY = 'sw-pdf-mode', MAXFILES = 20, MAXBYTES = 150 * 1024 * 1024, MAXTHUMBS = 250;
const HINTS = {
  lossless: 'Verlustfrei: Text, Links und Lesezeichen bleiben erhalten. Das Ergebnis ist oft nur wenig kleiner.',
  medium: 'Mittel: Jede Seite wird als Bild (130 dpi) gespeichert. Der Text ist danach nicht mehr markierbar.',
  strong: 'Stark: Jede Seite wird als Bild (100 dpi, stärker komprimiert) gespeichert. Der Text ist danach nicht mehr markierbar.'
};
const PRE = {lossless: null, medium: {dpi: 130, q: 70}, strong: {dpi: 100, q: 50}};
const fmt = b => b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(2).replace('.', ',') + ' MB';
const base = n => n.replace(/\.pdf$/i, '');
const safeName = (s, d) => ((s || '').replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\.pdf$/i, '') || d);
const tick = () => new Promise(r => setTimeout(r, 0));
const rd = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function parseRange(str, n) {
  const out = [], seen = {};
  (str || '').split(/[,;\s]+/).filter(Boolean).forEach(x => {
    const m = /^(\d+)?(?:-(\d+)?)?$/.exec(x);
    if (!m || (!m[1] && !m[2])) throw new Error('„' + x + '“ ist kein gültiger Seitenbereich. Erlaubt ist zum Beispiel 1-3, 5, 8-');
    let a, b;
    if (x.indexOf('-') < 0) a = b = +m[1]; else { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
    if (a > b) [a, b] = [b, a];
    if (a < 1 || b > n) throw new Error('Die Datei hat nur ' + n + ' Seiten, „' + x + '“ passt nicht.');
    for (let i = a; i <= b; i++) if (!seen[i]) { seen[i] = 1; out.push(i - 1); }
  });
  return out;
}
function toRange(set) {
  const a = Array.from(set).sort((x, y) => x - y), out = []; let i = 0;
  while (i < a.length) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j > i ? (a[i] + 1) + '-' + (a[j] + 1) : '' + (a[i] + 1)); i = j + 1; }
  return out.join(', ');
}

let pdfjsP = null;
const lib = () => pdfjsP || (pdfjsP = import('./lib/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', location.href).href; return m; }));
const closeJs = pdf => { try { if (pdf.loadingTask && pdf.loadingTask.destroy) pdf.loadingTask.destroy(); else if (pdf.destroy) pdf.destroy(); } catch (e) {} };
async function openJs(f) {
  const m = await lib();
  return m.getDocument({data: new Uint8Array(f.bytes.slice(0)), standardFontDataUrl: new URL('./lib/standard_fonts/', location.href).href, wasmUrl: new URL('./lib/wasm/', location.href).href, isEvalSupported: false}).promise;
}

async function shrinkOne(f, o, onp) {
  let bytes;
  if (o.lossless) {
    const d = await PDFLib.PDFDocument.load(f.bytes, {updateMetadata: false});
    bytes = await d.save({useObjectStreams: true});
  } else {
    const pdf = await openJs(f), out = await PDFLib.PDFDocument.create(), cv = document.createElement('canvas');
    for (let p = 1; p <= f.n; p++) {
      const page = await pdf.getPage(p), v1 = page.getViewport({scale: 1}); let sc = o.dpi / 72;
      const maxSide = Math.max(v1.width, v1.height) * sc; if (maxSide > 7000) sc *= 7000 / maxSide;
      const v = page.getViewport({scale: sc});
      cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      await page.render({canvas: cv, viewport: v, background: 'white'}).promise;
      let src = cv;
      if (o.gray) { const g = document.createElement('canvas'); g.width = cv.width; g.height = cv.height; const gx = g.getContext('2d'); gx.filter = 'grayscale(1)'; gx.drawImage(cv, 0, 0); src = g; }
      const blob = await new Promise(r => src.toBlob(r, 'image/jpeg', o.q));
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const pg = out.addPage([v1.width, v1.height]); pg.drawImage(img, {x: 0, y: 0, width: v1.width, height: v1.height});
      page.cleanup(); onp(p / f.n); await tick();
    }
    closeJs(pdf);
    bytes = await out.save({useObjectStreams: true});
  }
  const blob2 = new Blob([bytes], {type: 'application/pdf'});
  if (blob2.size >= f.size) return {blob: new Blob([f.bytes], {type: 'application/pdf'}), name: f.name, same: true};
  return {blob: blob2, name: base(f.name) + '-klein.pdf', same: false};
}

/* Seitenzahlen und Wasserzeichen. idxs = echte Seitennummern (ab 0) der Seiten in doc, total = Gesamtzahl für „von N“. */
const COLORS = {gray: [.45, .45, .45], red: [.78, .1, .1], blue: [.1, .3, .7], black: [0, 0, 0]};
async function stampDoc(doc, o, idxs, total) {
  const F = await doc.embedFont(PDFLib.StandardFonts.Helvetica), rgb = PDFLib.rgb, deg = PDFLib.degrees;
  const ok = t => { for (const ch of t) { try { F.encodeText(ch); } catch (e) { throw new Error('Das Zeichen „' + ch + '“ lässt sich nicht stempeln. Nimm Buchstaben, Ziffern und übliche Satzzeichen.'); } } return t; };
  const mark = ok((o.mark || '').trim().slice(0, 40)), st0 = o.start !== '' && isFinite(+o.start) ? Math.max(0, Math.floor(+o.start)) : 1, size = Math.min(24, Math.max(6, +o.size || 10));
  const last = st0 + total - 1;
  doc.getPages().forEach((pg, k) => {
    const i = idxs[k], W = pg.getWidth(), H = pg.getHeight(), r = ((pg.getRotation().angle % 360) + 360) % 360, sw = r % 180 !== 0, Wv = sw ? H : W, Hv = sw ? W : H;
    /* Punkt und Winkel aus Sicht des Betrachters in die Seite umrechnen (Seiten können gedreht sein) */
    const at = (vx, vy, a) => { let x, y; if (r === 0) { x = vx; y = vy; } else if (r === 90) { x = W - vy; y = vx; } else if (r === 180) { x = W - vx; y = H - vy; } else { x = vy; y = H - vx; } return {x, y, rotate: deg(a + r)}; };
    if (mark) {
      const c = COLORS[o.color] || COLORS.gray, diag = o.wpos !== 'flat', a = diag ? Math.atan2(Hv, Wv) * 180 / Math.PI * 0.9 : 0;
      const w1 = F.widthOfTextAtSize(mark, 1), len = diag ? Math.hypot(Wv, Hv) * 0.7 : Wv * 0.8, fs = Math.min(160, Math.max(18, len / w1)), w = w1 * fs, h = fs * 0.7, rad = a * Math.PI / 180;
      const vx = Wv / 2 - (w / 2 * Math.cos(rad) - h / 2 * Math.sin(rad)), vy = Hv / 2 - (w / 2 * Math.sin(rad) + h / 2 * Math.cos(rad));
      pg.drawText(mark, {...at(vx, vy, a), size: fs, font: F, color: rgb(...c), opacity: Math.min(0.9, Math.max(0.05, (+o.op || 25) / 100))});
    }
    if (o.num && !(o.skip && i === 0)) {
      const n = st0 + i, t = o.fmt === 'seite' ? 'Seite ' + n : o.fmt === 'von' ? 'Seite ' + n + ' von ' + last : o.fmt === 'slash' ? n + ' / ' + last : String(n);
      const w = F.widthOfTextAtSize(t, size), px = o.pos[1] === 'l' ? 36 : o.pos[1] === 'r' ? Wv - 36 - w : (Wv - w) / 2, py = o.pos[0] === 'b' ? 24 : Hv - 24 - size * 0.7;
      pg.drawText(t, {...at(px, py, 0), size, font: F, color: rgb(.2, .2, .2)});
    }
  });
}

function Pages({cur, sel, rot, ord, toggle, canv}) {
  const o = ord.length === cur.n ? ord : Array.from({length: cur.n}, (_, i) => i);
  return html`<div class="pages">${o.map(i => html`<button type="button" key=${i} class="pg" aria-pressed=${sel.has(i)} aria-label=${'Seite ' + (i + 1)} onClick=${() => toggle(i)}>
    <span class="box">${i < MAXTHUMBS && html`<canvas width="60" height="80" ref=${el => { canv.current[i] = el; }} style=${rot[i] ? 'transform:rotate(' + rot[i] + 'deg)' + (rot[i] % 180 ? ' scale(.72)' : '') : ''}/>`}</span>
    <span class="no">${i + 1}</span></button>`)}</div>`;
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('merge');
  const [fn, setFn] = useState('merge');
  const [, force] = useState(0);
  const [msg, say] = useToast();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [curId, setCurId] = useState(null);
  const [mName, setMName] = useState('zusammengefuegt');
  const [chunk, setChunk] = useState('5');
  const [preset, setPreset] = useState('lossless');
  const [dpi, setDpi] = useState('130'), [q, setQ] = useState(70), [gray, setGray] = useState(false);
  const [prog, setProg] = useState(-1);
  const [stm, setStm] = useState({num: true, fmt: 'n', pos: 'bc', start: '1', size: '10', skip: false, mark: '', color: 'gray', op: 25, wpos: 'diag'});
  const pvRef = useRef();
  const sset = k => v => setStm(o => ({...o, [k]: v}));
  const files = useRef([]), uid = useRef(0), fileRef = useRef(), canv = useRef([]), thumbGen = useRef(0);
  const T = () => force(n => n + 1);
  const cur = files.current.find(f => f.id === curId) || files.current[0] || null;
  /* Änderungen (Drehen, Reihenfolge, Auswahl, Angaben) hängen an der Datei und bleiben in allen Reitern erhalten */
  const NOSEL = useRef(new Set()), NOMETA = useRef({title: '', author: '', subject: '', keywords: ''});
  const rot = cur ? cur.rot : [], ord = cur ? cur.ord : [], sel = cur ? cur.sel : NOSEL.current, rangeTxt = cur ? cur.rangeTxt : '', meta = cur && cur.meta ? cur.meta : NOMETA.current;
  const touch = f => { f.rev++; f.eff = null; f.out = null; T(); };
  const setRot = v => { if (!cur) return; cur.rot = typeof v === 'function' ? v(cur.rot) : v; touch(cur); };
  const setOrd = v => { if (!cur) return; cur.ord = typeof v === 'function' ? v(cur.ord) : v; touch(cur); };
  const setSel = v => { if (!cur) return; cur.sel = v; T(); };
  const setRangeTxt = v => { if (!cur) return; cur.rangeTxt = v; T(); };
  const setMeta = v => { if (!cur) return; cur.meta = typeof v === 'function' ? v(meta) : v; T(); };

  useEffect(() => { try { localStorage.setItem(MKEY, adv ? 'advanced' : 'simple'); } catch (e) {} }, [adv]);
  const pick = t => { if (t && t !== fn) say(''); if (t) setFn(t); setTab(t); };

  async function add(list) {
    list = Array.from(list);
    const pdfs = list.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)), msgs = [], first = !files.current.length; let last = null;
    if (pdfs.length < list.length) msgs.push((list.length - pdfs.length) + ' Datei(en) übersprungen, keine PDF.');
    say('Wird gelesen …', true);
    for (const f of pdfs) {
      if (files.current.length >= MAXFILES) { msgs.push('Es sind höchstens ' + MAXFILES + ' Dateien gleichzeitig möglich.'); break; }
      if (f.size > MAXBYTES) { msgs.push(f.name + ' ist größer als 150 MB und wurde übersprungen.'); continue; }
      try {
        const bytes = await f.arrayBuffer(), doc = await PDFLib.PDFDocument.load(bytes);
        const n = doc.getPageCount(), it = {id: ++uid.current, name: f.name, size: f.size, bytes, n, range: '', out: null, err: null, rot: new Array(n).fill(0), ord: Array.from({length: n}, (_, i) => i), sel: new Set(), rangeTxt: '', meta: null, rev: 0, eff: null};
        files.current.push(it); last = it;
      } catch (e) { msgs.push(f.name + ': ' + (/encrypt/i.test((e && e.message) || '') ? 'Die PDF ist passwortgeschützt und kann hier nicht bearbeitet werden.' : 'Die Datei konnte nicht gelesen werden.')); }
    }
    say(msgs.join(' '));
    if (last && (fn === 'pages' || fn === 'stamp' || fn === 'info')) setCurId(last.id);
    if (last && first) setTab(null);
    T();
  }
  const addRef = useRef(); addRef.current = add;
  useEffect(() => {
    let depth = 0;
    const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {
      dragenter: e => { if (has(e)) { depth++; setOver(true); } },
      dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) addRef.current(e.dataTransfer.files); }
    };
    Object.entries(on).forEach(([k, f]) => window.addEventListener(k, f));
    return () => Object.entries(on).forEach(([k, f]) => window.removeEventListener(k, f));
  }, []);

  /* Miniaturen der aktuellen Datei */
  useEffect(() => {
    if (fn !== 'pages' || !cur) return;
    const my = ++thumbGen.current; let pdf = null;
    (async () => {
      await tick();
      if (cur.n > MAXTHUMBS) say('Bei mehr als ' + MAXTHUMBS + ' Seiten gibt es nur für die ersten Vorschaubilder. Wählen kannst du alle, am besten über das Feld „Seiten wählen“.');
      try {
        pdf = await openJs(cur);
        for (let p = 0; p < Math.min(cur.n, MAXTHUMBS); p++) {
          if (my !== thumbGen.current) { closeJs(pdf); return; }
          const page = await pdf.getPage(p + 1), v1 = page.getViewport({scale: 1}), sc = Math.min(2, 200 / Math.max(v1.width, v1.height)), v = page.getViewport({scale: sc});
          const cv = canv.current[p]; if (!cv) continue;
          cv.width = Math.round(v.width); cv.height = Math.round(v.height);
          await page.render({canvas: cv, viewport: v, background: 'white'}).promise; page.cleanup();
          if (p % 6 === 5) await tick();
        }
        closeJs(pdf);
      } catch (e) { if (my === thumbGen.current) say('Die Vorschau konnte nicht ganz erstellt werden. Das Bearbeiten klappt trotzdem.'); }
    })();
    return () => { thumbGen.current++; };
  }, [fn, cur && cur.id]);

  /* Vorschau der ersten Seite mit Stempel */
  const stmKey = JSON.stringify(stm);
  useEffect(() => {
    if (fn !== 'stamp' || !cur) return; let dead = false, pdf = null;
    const t = setTimeout(async () => {
      try {
        const src = await PDFLib.PDFDocument.load(await effBytes(cur)), out = await PDFLib.PDFDocument.create(), [p0] = await out.copyPages(src, [0]); out.addPage(p0);
        await stampDoc(out, stm, [0], cur.n); const bytes = await out.save(); if (dead) return;
        pdf = await openJs({bytes}); const page = await pdf.getPage(1), v1 = page.getViewport({scale: 1}), cv = pvRef.current; if (!cv || dead) return;
        const v = page.getViewport({scale: Math.min(2, 700 / Math.max(v1.width, v1.height))}); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
        await page.render({canvas: cv, viewport: v, background: 'white'}).promise; closeJs(pdf); say('');
      } catch (e) { if (!dead) say(e && e.message ? e.message : 'Die Vorschau konnte nicht erstellt werden.'); }
    }, 250);
    return () => { dead = true; clearTimeout(t); };
  }, [fn, cur && cur.id, cur && cur.rev, stmKey]);
  useEffect(() => {
    if (fn !== 'info' || !cur || cur.meta) return; let dead = false;
    PDFLib.PDFDocument.load(cur.bytes, {updateMetadata: false}).then(d => { if (!dead) setMeta({title: d.getTitle() || '', author: d.getAuthor() || '', subject: d.getSubject() || '', keywords: d.getKeywords() || ''}); }).catch(() => {});
    return () => { dead = true; };
  }, [fn, cur && cur.id]);

  const toggle = i => { const s = new Set(sel); s.has(i) ? s.delete(i) : s.add(i); setSel(s); setRangeTxt(toRange(s)); };
  const setSelAll = s => { setSel(s); setRangeTxt(toRange(s)); };
  const onRange = v => {
    setRangeTxt(v); if (!cur) return;
    if (!v.trim()) { setSel(new Set()); return; }
    try { setSel(new Set(parseRange(v, cur.n))); say(''); } catch (e) { say(e.message); }
  };

  const isEdited = f => f.ord.some((v, i) => v !== i) || f.rot.some(r => r);
  /* Datei mit allen Änderungen (Drehen, Reihenfolge) aus dem Reiter „Seiten“; unveränderte Dateien bleiben wie sie sind */
  async function effDoc(f, o) {
    const src = await PDFLib.PDFDocument.load(f.bytes, o);
    if (!isEdited(f)) return src;
    const out = await PDFLib.PDFDocument.create(), pgs = await out.copyPages(src, f.ord);
    pgs.forEach((p, k) => { const r = f.rot[f.ord[k]] || 0; if (r) p.setRotation(PDFLib.degrees((p.getRotation().angle + r) % 360)); out.addPage(p); });
    try { out.setTitle(src.getTitle() || ''); out.setAuthor(src.getAuthor() || ''); out.setSubject(src.getSubject() || ''); out.setKeywords((src.getKeywords() || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean)); } catch (e) {}
    return out;
  }
  async function effBytes(f) {
    if (!isEdited(f)) return f.bytes;
    if (f.eff && f.eff.rev === f.rev) return f.eff.bytes;
    const b = await (await effDoc(f)).save(); f.eff = {rev: f.rev, bytes: b}; return b;
  }
  async function guard(job) {
    if (busy) return; setBusy(true); say('Einen Moment …', true);
    try { await job(); } catch (e) { say(e && e.message ? e.message : 'Das hat nicht geklappt.'); }
    setBusy(false);
  }
  async function newDoc(src, indices) {
    const out = await PDFLib.PDFDocument.create(), pgs = await out.copyPages(src, indices);
    pgs.forEach((p, k) => { const r = rot[indices[k]] || 0; if (r) p.setRotation(PDFLib.degrees((p.getRotation().angle + r) % 360)); out.addPage(p); });
    return out;
  }
  const merge = () => guard(async () => {
    const fl = files.current; if (!fl.length) return;
    const out = await PDFLib.PDFDocument.create(); let total = 0;
    for (const f of fl) {
      const src = await effDoc(f), idx = (adv && f.range.trim()) ? parseRange(f.range, f.n) : src.getPageIndices();
      (await out.copyPages(src, idx)).forEach(p => out.addPage(p)); total += idx.length;
    }
    const bytes = await out.save();
    save(new Blob([bytes], {type: 'application/pdf'}), safeName(adv ? mName : '', 'zusammengefuegt') + '.pdf');
    say(fl.length + ' Dateien mit zusammen ' + total + ' Seiten zusammengefügt (' + fmt(bytes.length) + ').', true);
  });
  const fromSel = keep => guard(async () => {
    const src = await PDFLib.PDFDocument.load(cur.bytes), all = src.getPageIndices();
    const o = ord.length === cur.n ? ord : all, idx = o.filter(i => keep ? sel.has(i) : !sel.has(i));
    if (!idx.length) throw new Error('Es würde keine Seite übrig bleiben.');
    const bytes = await (await newDoc(src, idx)).save();
    save(new Blob([bytes], {type: 'application/pdf'}), base(cur.name) + (keep ? '-auswahl' : '-gekuerzt') + '.pdf');
    say((keep ? 'Auswahl' : 'Rest') + ' mit ' + idx.length + ' Seiten gespeichert (' + fmt(bytes.length) + ').', true);
  });
  const reorder = fn2 => setOrd(o => { const base = o.length === (cur && cur.n) ? o : Array.from({length: cur.n}, (_, i) => i); return fn2(base); });
  const front = () => reorder(o => [...o.filter(i => sel.has(i)), ...o.filter(i => !sel.has(i))]);
  const back = () => reorder(o => [...o.filter(i => !sel.has(i)), ...o.filter(i => sel.has(i))]);
  const reverse = () => reorder(o => o.slice().reverse());
  const reset = () => { setOrd(Array.from({length: cur.n}, (_, i) => i)); setRot(new Array(cur.n).fill(0)); };
  const changed = cur && (ord.some((v, i) => v !== i) || rot.some(r => r));
  const saveAll = () => guard(async () => {
    const src = await PDFLib.PDFDocument.load(cur.bytes), idx = ord.length === cur.n ? ord : src.getPageIndices();
    const bytes = await (await newDoc(src, idx)).save();
    save(new Blob([bytes], {type: 'application/pdf'}), base(cur.name) + '-neu.pdf'); say('Alle ' + idx.length + ' Seiten in der neuen Reihenfolge gespeichert (' + fmt(bytes.length) + ').', true);
  });
  const stampSave = () => guard(async () => {
    const d = await effDoc(cur); await stampDoc(d, stm, d.getPageIndices(), d.getPageCount());
    const bytes = await d.save(); save(new Blob([bytes], {type: 'application/pdf'}), base(cur.name) + '-beschriftet.pdf'); say('Gespeichert (' + fmt(bytes.length) + ').', true);
  });
  const infoSave = clear => guard(async () => {
    const d = await effDoc(cur, {updateMetadata: false});
    if (clear) { d.setTitle(''); d.setAuthor(''); d.setSubject(''); d.setKeywords([]); d.setProducer(''); d.setCreator(''); try { d.catalog.delete(PDFLib.PDFName.of('Metadata')); } catch (e) {} setMeta({title: '', author: '', subject: '', keywords: ''}); }
    else { d.setTitle(meta.title.slice(0, 200)); d.setAuthor(meta.author.slice(0, 200)); d.setSubject(meta.subject.slice(0, 200)); d.setKeywords(meta.keywords.split(/[,;]+/).map(x => x.trim()).filter(Boolean)); }
    const bytes = await d.save(); save(new Blob([bytes], {type: 'application/pdf'}), base(cur.name) + (clear ? '-ohne-angaben' : '-info') + '.pdf');
    say(clear ? 'Titel, Autor, Programm und weitere Angaben sind entfernt. Das Erstelldatum bleibt in der Datei.' : 'Angaben gespeichert.', true);
  });
  const rotate = () => { setRot(r => { const c = r.slice(); sel.forEach(i => { c[i] = ((c[i] || 0) + 90) % 360; }); return c; }); say('Gedreht. Das gilt auch in Stempel, Info, Klein und Fügen.', true); };
  const zipParts = async (parts) => {
    const src = await effDoc(cur), fl = [], b = base(cur.name);
    for (let k = 0; k < parts.length; k++) {
      const part = await PDFLib.PDFDocument.create(); (await part.copyPages(src, parts[k])).forEach(p => part.addPage(p));
      const bytes = await part.save();
      fl.push({name: b + '-' + (parts[k].length === 1 ? 'seite-' + String(parts[k][0] + 1).padStart(3, '0') : 'teil-' + String(k + 1).padStart(3, '0')) + '.pdf', data: bytes});
      if (k % 4 === 3) await tick();
    }
    save(ZipStore.makeZip(fl), b + '-geteilt.zip'); say(fl.length + ' Dateien als ZIP erstellt.', true);
  };
  const single = () => guard(() => { if (cur.n > 300) throw new Error('Für Einzelseiten sind höchstens 300 Seiten möglich. Teile die Datei vorher mit „Alle … Seiten teilen“.'); return zipParts(Array.from({length: cur.n}, (_, i) => [i])); });
  const chunked = () => guard(() => {
    const k = Math.floor(+chunk); if (!k || k < 1) throw new Error('Trag eine Zahl ab 1 ein.');
    const parts = []; for (let i = 0; i < cur.n; i += k) parts.push(Array.from({length: Math.min(cur.n, i + k) - i}, (_, j) => i + j));
    if (parts.length > 300) throw new Error('Das ergäbe mehr als 300 Dateien. Wähle eine größere Zahl.');
    return zipParts(parts);
  });
  const shrink = () => guard(async () => {
    const o = adv ? (preset === 'lossless' ? {lossless: true} : {dpi: +dpi, q: q / 100, gray}) : (PRE[preset] ? {dpi: PRE[preset].dpi, q: PRE[preset].q / 100, gray: false} : {lossless: true});
    const fl = files.current, n = fl.length; fl.forEach(f => { f.out = null; f.err = null; }); T();
    for (let i = 0; i < n; i++) {
      say('Verkleinere ' + (i + 1) + ' von ' + n + ': ' + fl[i].name + ' …', true);
      try { const ed = isEdited(fl[i]), eb = await effBytes(fl[i]); fl[i].out = await shrinkOne(ed ? {...fl[i], bytes: eb, size: eb.byteLength} : fl[i], o, p => setProg((i + p) / n)); if (ed && fl[i].out.same) fl[i].out.name = base(fl[i].name) + '-neu.pdf'; } catch (e) { fl[i].err = (e && e.message) || 'nicht möglich'; }
      setProg((i + 1) / n); T();
    }
    setTimeout(() => setProg(-1), 600);
    const ok = fl.filter(f => f.out), gain = ok.filter(f => !f.out.same);
    say(!ok.length ? 'Es konnte keine Datei verkleinert werden.' : gain.length ? 'Fertig. Mit dem Pfeil neben der Datei speicherst du das Ergebnis.' : 'Diese PDFs lassen sich mit dieser Methode nicht kleiner machen. Probiere „Mittel“ oder „Stark“.', !!gain.length);
  });
  const zipShrunk = async () => {
    const used = {}, fl = [];
    for (const f of files.current) { if (!f.out) continue; let n = f.out.name, i = 1; while (used[n.toLowerCase()]) { i++; n = n.replace(/(\.pdf)$/i, '-' + i + '$1'); } used[n.toLowerCase()] = 1; fl.push({name: n, data: new Uint8Array(await f.out.blob.arrayBuffer())}); }
    if (fl.length) { save(ZipStore.makeZip(fl), 'pdfs-klein.zip'); say(fl.length + ' Dateien als ZIP erstellt.', true); }
  };
  const mv = (i, d) => { const a = files.current, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; T(); };
  const rm = i => { files.current.splice(i, 1); T(); };
  const clearAll = () => { files.current = []; setCurId(null); setSel(new Set()); setTab('merge'); say(''); T(); };

  const fl = files.current, has = fl.length > 0, ns = sel.size;
  const done = fl.filter(f => f.out);
  const tabs = [{id: 'merge', label: 'Fügen', icon: 'stack'}, {id: 'pages', label: 'Seiten', icon: 'image'}, {id: 'stamp', label: 'Stempel', icon: 'type'}, {id: 'info', label: 'Info', icon: 'doc'}, {id: 'shrink', label: 'Klein', icon: 'download'}];

  const primary = fn === 'merge' ? ['Zusammenfügen und speichern', merge, !has || busy]
    : fn === 'pages' ? ['Auswahl speichern', () => fromSel(true), !cur || !ns || busy]
    : fn === 'stamp' ? ['Stempeln und speichern', stampSave, !cur || busy || (!stm.num && !stm.mark.trim())]
    : fn === 'info' ? ['Angaben speichern', () => infoSave(false), !cur || busy]
    : ['Verkleinern', shrink, !has || busy];

  const work = !has
    ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="stack"/><strong>PDFs auswählen</strong><span>Tippen oder hierher ziehen. Die Dateien bleiben auf deinem Gerät.</span></button>`
    : (fn === 'stamp' || fn === 'info') && cur
      ? (fn === 'stamp' ? html`<div style="height:100%;display:grid;grid-template-rows:minmax(0,1fr) auto;justify-items:center;gap:6px;padding:4px"><canvas ref=${pvRef} width="10" height="14" style="max-width:100%;max-height:100%;min-height:0;background:#fff;border:1px solid var(--line);border-radius:6px"/><p class="pcount">${cur.name} · Seite 1 von ${cur.n}</p></div>`
        : html`<ul class="docs"><li><div><div class="nm">${cur.name}</div><div class="sub">${cur.n} Seiten · ${fmt(cur.size)}</div></div></li></ul>`)
    : fn === 'pages' && cur
      ? html`<div><div class="ptools">
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set(Array.from({length: cur.n}, (_, i) => i)))}>Alle</button>
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set())}>Keine</button>
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set(Array.from({length: cur.n}, (_, i) => i).filter(i => !sel.has(i))))}>Umkehren</button>
          <p class="pcount">${cur.name} · ${ns} von ${cur.n} Seiten gewählt</p></div>
          <${Pages} cur=${cur} sel=${sel} rot=${rot} ord=${ord} toggle=${toggle} canv=${canv} key=${cur.id}/></div>`
      : html`<ul class="docs">${fl.map((f, i) => html`<li>
          <div><div class="nm">${f.name}</div><div class="sub">${f.err ? 'Fehler: ' + f.err : f.out && fn === 'shrink'
            ? html`${f.n} Seiten · ${fmt(f.size)} → <b>${fmt(f.out.blob.size)}</b>${f.out.same ? ' (unverändert)' : ''}` : f.n + ' Seiten · ' + fmt(f.size)}</div></div>
          <div class="ctl">
            ${fn === 'merge' && html`<button class="ib sm" type="button" aria-label="Nach oben" disabled=${i === 0} onClick=${() => mv(i, -1)}>↑</button>
              <button class="ib sm" type="button" aria-label="Nach unten" disabled=${i === fl.length - 1} onClick=${() => mv(i, 1)}>↓</button>`}
            ${fn === 'shrink' && f.out && html`<button class="ib sm" type="button" aria-label="Ergebnis speichern" onClick=${() => save(f.out.blob, f.out.name)}><${Icon} n="download"/></button>`}
            <button class="ib sm" type="button" aria-label="Entfernen" onClick=${() => rm(i)}>✕</button></div>
          ${fn === 'merge' && adv && html`<input type="text" placeholder="Seiten, z. B. 1-3, 5 (leer = alle)" value=${f.range} aria-label=${'Seitenbereich für ' + f.name} onInput=${e => { f.range = e.target.value; }}/>`}</li>`)}</ul>`;

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work" key=${fn}>${work}</div>
    <div>
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + prog * 100 + '%'}/></div>`}
      ${fn === 'shrink' && done.length > 1 && html`<p class="sum">Gesamt ${fmt(done.reduce((a, f) => a + f.size, 0))} → ${fmt(done.reduce((a, f) => a + f.out.blob.size, 0))}</p>`}
      <div class="row2">
        <button class="ib" type="button" aria-label="PDFs hinzufügen" onClick=${() => fileRef.current.click()}><${Icon} n="plus"/></button>
        <button class="btn" type="button" disabled=${primary[2]} onClick=${primary[1]}>${busy ? 'Einen Moment …' : primary[0]}</button>
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" multiple accept="application/pdf,.pdf" tabindex="-1" onChange=${e => { if (e.target.files.length) add(e.target.files); e.target.value = ''; }}/>
  <//>`;

  const panels = {
    merge: html`<div><p class="hint">Ordne die Dateien in der Liste mit den Pfeilen in die richtige Reihenfolge.${adv ? ' Pro Datei kannst du einen Seitenbereich eintragen.' : ''}</p>
      ${adv && html`<${Text} label="Name der neuen Datei" v=${mName} set=${setMName} maxlength="60" autocomplete="off"/>`}
      <p class="safe"><${Icon} n="shield"/><span>Deine PDFs bleiben auf deinem Gerät. Es gibt keinen Server, der sie sehen könnte.</span></p>
      ${has && html`<button class="btn alt sm" type="button" style="margin-top:12px" onClick=${clearAll}>Alle entfernen</button>`}</div>`,
    pages: html`<div>
      ${fl.length > 1 && html`<${Pick} label="Datei" v=${String(cur ? cur.id : '')} set=${v => setCurId(+v)} opts=${fl.map(f => [String(f.id), f.name])}/>`}
      <${Text} label="Seiten wählen" v=${rangeTxt} set=${onRange} placeholder="zum Beispiel 1-3, 5, 8-" autocomplete="off"/>
      <p class="hint">Oder tippe auf die Seiten in der Vorschau. „Auswahl speichern“ behält nur diese Seiten. Mit „Nach vorn“ oder „Nach hinten“ ordnest du sie um.</p>
      <button class="btn alt sm full" type="button" disabled=${!cur || !ns || ns === (cur && cur.n) || busy} onClick=${() => fromSel(false)}>Rest ohne Auswahl speichern</button>
      <div class="g2" style="margin-top:10px"><button class="btn alt sm" type="button" disabled=${!ns || busy} onClick=${rotate}>Drehen ↻</button>
        <button class="btn alt sm" type="button" disabled=${!cur || busy} onClick=${reverse}>Umgekehrt</button>
        <button class="btn alt sm" type="button" disabled=${!ns || busy} onClick=${front}>Nach vorn</button>
        <button class="btn alt sm" type="button" disabled=${!ns || busy} onClick=${back}>Nach hinten</button></div>
      ${changed && html`<div class="g2" style="margin-top:10px"><button class="btn sm" type="button" disabled=${busy} onClick=${saveAll}>Alle Seiten speichern</button><button class="btn alt sm" type="button" onClick=${reset}>Zurücksetzen</button></div>`}
      ${adv && html`<div class="g2" style="margin-top:10px"><button class="btn alt sm full" type="button" disabled=${!cur || busy} onClick=${single}>Einzelseiten (ZIP)</button><span></span></div>
        <div class="g2" style="margin-top:10px;align-items:end"><${Text} label="Alle … Seiten teilen" type="number" inputmode="numeric" min="1" v=${chunk} set=${setChunk}/>
        <div class="fld"><button class="btn alt sm full" type="button" disabled=${!cur || busy} onClick=${chunked}>Teilen (ZIP)</button></div></div>`}</div>`,
    stamp: html`<div>
      ${fl.length > 1 && html`<${Pick} label="Datei" v=${String(cur ? cur.id : '')} set=${v => setCurId(+v)} opts=${fl.map(f => [String(f.id), f.name])}/>`}
      <${Toggle} label="Seitenzahlen" v=${stm.num} set=${sset('num')}/>
      ${stm.num && html`<div class="g2"><${Pick} label="Aussehen" v=${stm.fmt} set=${sset('fmt')} opts=${[['n', '3'], ['seite', 'Seite 3'], ['von', 'Seite 3 von 9'], ['slash', '3 / 9']]}/>
        <${Pick} label="Stelle" v=${stm.pos} set=${sset('pos')} opts=${[['bc', 'Unten Mitte'], ['br', 'Unten rechts'], ['bl', 'Unten links'], ['tc', 'Oben Mitte'], ['tr', 'Oben rechts'], ['tl', 'Oben links']]}/></div>
        ${adv && html`<div class="g2"><${Text} label="Erste Zahl" v=${stm.start} set=${sset('start')} inputmode="numeric" autocomplete="off"/><${Pick} label="Schriftgröße" v=${stm.size} set=${sset('size')} opts=${['8', '10', '12', '14'].map(x => [x, x + ' pt'])}/></div>
          <${Toggle} label="Erste Seite nicht nummerieren" v=${stm.skip} set=${sset('skip')}/>`}`}
      <${Text} label="Wasserzeichen (Text über jeder Seite)" v=${stm.mark} set=${sset('mark')} maxlength="40" autocomplete="off" placeholder="zum Beispiel ENTWURF oder VERTRAULICH"/>
      ${stm.mark.trim() && html`<${Seg} label="Farbe" v=${stm.color} set=${sset('color')} opts=${[['gray', 'Grau'], ['red', 'Rot'], ['blue', 'Blau']]}/>
        ${adv && html`<${Seg} label="Richtung" v=${stm.wpos} set=${sset('wpos')} opts=${[['diag', 'Schräg'], ['flat', 'Waagerecht']]}/><${Range} label="Deckkraft" v=${stm.op} set=${sset('op')} min=${10} max=${70} unit=" %"/>`}`}
      <p class="hint">Die Vorschau zeigt die erste Seite. Gespeichert wird eine neue Datei, das Original bleibt unverändert.${cur && isEdited(cur) ? ' Gedrehte und umgeordnete Seiten aus „Seiten“ sind schon berücksichtigt.' : ''}</p></div>`,
    info: html`<div>
      ${fl.length > 1 && html`<${Pick} label="Datei" v=${String(cur ? cur.id : '')} set=${v => setCurId(+v)} opts=${fl.map(f => [String(f.id), f.name])}/>`}
      <p class="hint">Viele PDFs verraten, wer sie mit welchem Programm erstellt hat. Hier siehst du das und kannst es ändern oder entfernen.${cur && isEdited(cur) ? ' Gedrehte und umgeordnete Seiten aus „Seiten“ werden mit gespeichert.' : ''}</p>
      <${Text} label="Titel" v=${meta.title} set=${v => setMeta(m => ({...m, title: v}))} maxlength="200" autocomplete="off"/>
      <${Text} label="Autor" v=${meta.author} set=${v => setMeta(m => ({...m, author: v}))} maxlength="200" autocomplete="off"/>
      ${adv && html`<${Text} label="Betreff" v=${meta.subject} set=${v => setMeta(m => ({...m, subject: v}))} maxlength="200" autocomplete="off"/>
        <${Text} label="Stichwörter (mit Komma)" v=${meta.keywords} set=${v => setMeta(m => ({...m, keywords: v}))} maxlength="200" autocomplete="off"/>`}
      <button class="btn alt sm full" type="button" disabled=${!cur || busy} onClick=${() => infoSave(true)}>Alle Angaben entfernen und speichern</button></div>`,
    shrink: html`<div>
      <${Seg} label="Methode" v=${preset} set=${setPreset} opts=${[['lossless', 'Verlustfrei'], ['medium', 'Mittel'], ['strong', 'Stark']]}/>
      <p class="hint">${HINTS[preset]}${fl.some(isEdited) ? ' Gedrehte und umgeordnete Seiten aus „Seiten“ werden mitgenommen.' : ''}</p>
      ${adv && preset !== 'lossless' && html`<div class="g2"><${Pick} label="Auflösung" v=${dpi} set=${setDpi} opts=${['72', '100', '130', '150', '200'].map(x => [x, x + ' dpi'])}/>
        <div><${Range} label="Qualität" v=${q} set=${setQ} min=${30} max=${95} unit=" %"/></div></div>
        <${Toggle} label="In Graustufen umwandeln" v=${gray} set=${setGray}/>`}
      ${done.length > 1 && html`<button class="btn alt sm full" type="button" onClick=${zipShrunk}>Alle als ZIP speichern</button>`}</div>`
  };
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="PDF-Werkzeug" current="pdf-werkzeug.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pick} dirty=${files.current.length > 0}/>`;
}
const Fragment = ({children}) => children;
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
