/* Bild und PDF als App: Bilder zu einem PDF, PDF-Seiten zu Bildern. pdf-lib (global PDFLib) und pdf.js laufen lokal im Browser. */
import {dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Pick, Seg, Range, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes as fmt, baseName as base, rd, wr, save} from './common.js';

const MKEY = 'sw-bildpdf-mode', MAXIMG = 60, MAXIMGBYTES = 40 * 1024 * 1024, MAXPDFBYTES = 150 * 1024 * 1024, MAXTHUMBS = 150, MAXPAGES = 200;
const SIZES = {small: {max: 1400, q: .7, t: 'Klein: Fotos auf höchstens 1400 Pixel, gut für E-Mail.'}, mid: {max: 2000, q: .82, t: 'Mittel: höchstens 2000 Pixel, für Bildschirm und normalen Druck.'}, large: {max: 3200, q: .92, t: 'Groß: höchstens 3200 Pixel, für scharfen Druck.'}, orig: {max: 0, q: .95, t: 'Original: keine Verkleinerung, die Datei kann groß werden.'}};
const PAGES = {auto: null, a4: [595.28, 841.89], letter: [612, 792]};
const MARGIN = {0: 0, 1: 28, 2: 56};
const tick = () => new Promise(r => setTimeout(r, 0));
const enc = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));

let pdfjsP = null;
const lib = () => pdfjsP || (pdfjsP = import('./lib/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', location.href).href; return m; }));
const closeJs = pdf => { try { if (pdf.loadingTask && pdf.loadingTask.destroy) pdf.loadingTask.destroy(); else if (pdf.destroy) pdf.destroy(); } catch (e) {} };
async function openJs(bytes) {
  const m = await lib();
  return m.getDocument({data: new Uint8Array(bytes.slice(0)), standardFontDataUrl: new URL('./lib/standard_fonts/', location.href).href, wasmUrl: new URL('./lib/wasm/', location.href).href, isEvalSupported: false}).promise;
}
function parseRange(str, n) {
  const out = [], seen = {};
  (str || '').split(/[,;\s]+/).filter(Boolean).forEach(x => {
    const m = /^(\d+)?(?:-(\d+)?)?$/.exec(x);
    if (!m || (!m[1] && !m[2])) throw new Error('„' + x + '“ ist kein gültiger Seitenbereich. Erlaubt ist zum Beispiel 1-3, 5, 8-');
    let a, b; if (x.indexOf('-') < 0) a = b = +m[1]; else { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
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

/* Seitengröße und Platz des Bildes in PDF-Punkten (1 pt = 1/72 Zoll) */
function layout(w, h, page, orient, m) {
  let pw, ph;
  if (!PAGES[page]) { const k = 841.89 / Math.max(w, h); pw = w * k + 2 * m; ph = h * k + 2 * m; }
  else { [pw, ph] = PAGES[page]; const land = orient === 'land' || (orient === 'auto' && w > h); if (land) [pw, ph] = [ph, pw]; }
  const aw = pw - 2 * m, ah = ph - 2 * m, k = Math.min(aw / w, ah / h), iw = w * k, ih = h * k;
  return {pw, ph, x: (pw - iw) / 2, y: (ph - ih) / 2, w: iw, h: ih};
}
async function hasAlpha(cv) {
  const k = Math.min(1, 512 / Math.max(cv.width, cv.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cv.width * k)); c.height = Math.max(1, Math.round(cv.height * k));
  const x = c.getContext('2d'); x.drawImage(cv, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true; return false;
}
async function imageToPdf(items, o, onp) {
  const doc = await PDFLib.PDFDocument.create(), sz = SIZES[o.size];
  for (let i = 0; i < items.length; i++) {
    const it = items[i], bmp = await createImageBitmap(it.file); let k = sz.max && Math.max(bmp.width, bmp.height) > sz.max ? sz.max / Math.max(bmp.width, bmp.height) : 1;
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, cv.width, cv.height); if (bmp.close) bmp.close();
    const alpha = await hasAlpha(cv);
    if (!alpha) { const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const x2 = c2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, c2.width, c2.height); x2.drawImage(cv, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(c2, 0, 0); }
    const blob = await enc(cv, alpha ? 'image/png' : 'image/jpeg', sz.q); if (!blob) throw new Error('Ein Bild konnte nicht verarbeitet werden.');
    const bytes = new Uint8Array(await blob.arrayBuffer()), img = alpha ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const L = layout(cv.width, cv.height, o.page, o.orient, MARGIN[o.margin]), pg = doc.addPage([L.pw, L.ph]);
    pg.drawImage(img, {x: L.x, y: L.y, width: L.w, height: L.h}); onp((i + 1) / items.length); await tick();
  }
  doc.setCreator('Sumpfsoftwarestudio'); doc.setProducer('Sumpfsoftwarestudio');
  return new Blob([await doc.save({useObjectStreams: true})], {type: 'application/pdf'});
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('pdf'), [fn, setFn] = useState('pdf');
  const [o, setO] = useState({size: 'mid', page: 'auto', orient: 'auto', margin: '0', name: 'bilder'});
  const [im, setIm] = useState({fmt: 'jpeg', dpi: '150', q: 90});
  const [, force] = useState(0), T = () => force(n => n + 1);
  const [msg, say] = useToast();
  const [busy, setBusy] = useState(false), [prog, setProg] = useState(-1), [over, setOver] = useState(false);
  const [sel, setSel] = useState(new Set()), [rangeTxt, setRangeTxt] = useState('');
  const imgs = useRef([]), pdf = useRef(null), uid = useRef(0), imgRef = useRef(), pdfRef = useRef(), canv = useRef([]), thumbGen = useRef(0);
  const setOpt = k => v => setO(p => ({...p, [k]: v})), setIm_ = k => v => setIm(p => ({...p, [k]: v}));
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const pick = t => { if (t && t !== fn) say(''); if (t) setFn(t); setTab(t); };
  const narrow = () => !matchMedia('(min-width:900px)').matches;

  function addImages(list) {
    list = Array.from(list); const ok = list.filter(f => /^image\/(jpeg|png|webp|avif|bmp|gif)$/.test(f.type)), msgs = [], first = !imgs.current.length;
    if (!ok.length) return say(list.some(f => /\.(heic|heif)$/i.test(f.name)) ? 'HEIC-Fotos wandelst du zuerst im Werkzeug „HEIC zu JPG“ um.' : 'Das ist kein unterstütztes Bild (JPG, PNG, WebP, AVIF, BMP oder GIF).');
    if (list.length - ok.length) msgs.push((list.length - ok.length) + ' Datei(en) übersprungen, kein unterstütztes Bildformat.');
    let added = 0;
    ok.forEach(f => {
      if (imgs.current.length >= MAXIMG) { if (!msgs.some(m => m.includes('höchstens'))) msgs.push('Es sind höchstens ' + MAXIMG + ' Bilder gleichzeitig möglich.'); return; }
      if (f.size > MAXIMGBYTES) { msgs.push(f.name + ' ist größer als 40 MB und wurde übersprungen.'); return; }
      imgs.current.push({id: ++uid.current, file: f, thumb: URL.createObjectURL(f)}); added++;
    });
    say(msgs.join(' ')); if (added && first && narrow()) setTab(null); T();
  }
  async function addPdf(list) {
    list = Array.from(list); const f = list.find(x => x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
    if (!f) return say('Das ist keine PDF-Datei.');
    if (f.size > MAXPDFBYTES) return say(f.name + ' ist größer als 150 MB.');
    say('Wird gelesen …', true);
    try {
      const bytes = await f.arrayBuffer(), doc = await PDFLib.PDFDocument.load(bytes);
      pdf.current = {name: f.name, size: f.size, bytes, n: doc.getPageCount()}; setSel(new Set(Array.from({length: pdf.current.n}, (_, i) => i))); setRangeTxt('');
      say(list.length > 1 ? 'Es wird nur die erste PDF geöffnet.' : ''); if (narrow()) setTab(null); T();
    } catch (e) { say(/encrypt/i.test((e && e.message) || '') ? 'Die PDF ist passwortgeschützt und kann hier nicht geöffnet werden.' : 'Die Datei konnte nicht gelesen werden.'); }
  }
  const addRef = useRef(); addRef.current = list => { const a = Array.from(list), hasPdf = a.some(x => x.type === 'application/pdf' || /\.pdf$/i.test(x.name)); if (fn === 'img' || (hasPdf && !a.some(x => /^image\//.test(x.type)))) { if (fn !== 'img') pick('img'); addPdf(a); } else addImages(a); };
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {
      dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) addRef.current(e.dataTransfer.files); }
    };
    Object.entries(on).forEach(([k, f]) => window.addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => window.removeEventListener(k, f));
  }, []);

  /* Seiten-Miniaturen der geöffneten PDF */
  const P = pdf.current;
  useEffect(() => {
    if (fn !== 'img' || !P) return; const my = ++thumbGen.current; let doc = null;
    (async () => {
      await tick();
      try {
        doc = await openJs(P.bytes);
        for (let p = 0; p < Math.min(P.n, MAXTHUMBS); p++) {
          if (my !== thumbGen.current) { closeJs(doc); return; }
          const page = await doc.getPage(p + 1), v1 = page.getViewport({scale: 1}), v = page.getViewport({scale: Math.min(2, 200 / Math.max(v1.width, v1.height))}), cv = canv.current[p]; if (!cv) continue;
          cv.width = Math.round(v.width); cv.height = Math.round(v.height); await page.render({canvas: cv, viewport: v, background: 'white'}).promise; page.cleanup(); if (p % 6 === 5) await tick();
        }
        closeJs(doc);
      } catch (e) { if (my === thumbGen.current) say('Die Vorschau konnte nicht ganz erstellt werden. Das Speichern klappt trotzdem.'); }
    })();
    return () => { thumbGen.current++; };
  }, [fn, P]);

  const guard = async fnc => { setBusy(true); setProg(0); say('Einen Moment …', true); try { await fnc(); } catch (e) { say((e && e.message) || 'Das hat nicht geklappt. Versuche es mit weniger oder kleineren Dateien.'); } setBusy(false); setTimeout(() => setProg(-1), 600); };
  const makePdf = () => guard(async () => {
    const blob = await imageToPdf(imgs.current, o, setProg), nm = (o.name || 'bilder').replace(/[\\/:*?"<>|]+/g, '').trim() || 'bilder';
    save(blob, nm.replace(/\.pdf$/i, '') + '.pdf'); say('PDF mit ' + imgs.current.length + ' Seite(n) erstellt (' + fmt(blob.size) + ').', true);
  });
  const makeImages = () => guard(async () => {
    const pages = Array.from(sel).sort((a, b) => a - b); if (!pages.length) throw new Error('Wähle mindestens eine Seite aus.');
    if (pages.length > MAXPAGES) throw new Error('Es sind höchstens ' + MAXPAGES + ' Seiten auf einmal möglich. Wähle weniger Seiten aus.');
    const doc = await openJs(P.bytes), png = im.fmt === 'png', ext = png ? '.png' : '.jpg', dpi = +im.dpi, files = [], cv = document.createElement('canvas'), b = base(P.name);
    for (let i = 0; i < pages.length; i++) {
      const page = await doc.getPage(pages[i] + 1), v1 = page.getViewport({scale: 1}); let sc = dpi / 72; const mx = Math.max(v1.width, v1.height) * sc; if (mx > 7000) sc *= 7000 / mx;
      const v = page.getViewport({scale: sc}); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      await page.render({canvas: cv, viewport: v, background: 'white'}).promise; page.cleanup();
      const blob = await enc(cv, png ? 'image/png' : 'image/jpeg', im.q / 100); if (!blob) throw new Error('Eine Seite konnte nicht gespeichert werden.');
      files.push({name: b + '-seite-' + String(pages[i] + 1).padStart(3, '0') + ext, blob}); setProg((i + 1) / pages.length); await tick();
    }
    closeJs(doc);
    if (files.length === 1) { save(files[0].blob, files[0].name); say('Seite gespeichert (' + fmt(files[0].blob.size) + ').', true); return; }
    const zf = []; for (const f of files) zf.push({name: f.name, data: new Uint8Array(await f.blob.arrayBuffer())});
    save(ZipStore.makeZip(zf), b + '-bilder.zip'); say(files.length + ' Seiten als ZIP gespeichert.', true);
  });

  const mv = (i, d) => { const a = imgs.current, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; T(); };
  const rm = i => { URL.revokeObjectURL(imgs.current[i].thumb); imgs.current.splice(i, 1); T(); };
  const clearImgs = () => { imgs.current.forEach(i => URL.revokeObjectURL(i.thumb)); imgs.current = []; setTab('pdf'); say(''); T(); };
  const clearPdf = () => { pdf.current = null; setSel(new Set()); say(''); setTab('img'); T(); };
  const toggle = i => setSel(s => { const c = new Set(s); c.has(i) ? c.delete(i) : c.add(i); setRangeTxt(toRange(c)); return c; });
  const setAll = s => { setSel(s); setRangeTxt(toRange(s)); };
  const onRange = v => { setRangeTxt(v); try { if (!v.trim()) { setSel(new Set()); return; } setSel(new Set(parseRange(v, P.n))); say(''); } catch (e) { say(e.message); } };

  const list = imgs.current, ns = sel.size;
  const tabs = [{id: 'pdf', label: 'Zu PDF', icon: 'docimg'}, {id: 'img', label: 'Zu Bild', icon: 'image'}];
  const work = fn === 'pdf'
    ? (!list.length ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => imgRef.current.click()}><${Icon} n="image"/><strong>Bilder auswählen</strong><span>${dv('Tippen', 'Klicken')} oder hierher ziehen. JPG, PNG, WebP, AVIF, BMP, GIF. Die Bilder bleiben auf deinem Gerät.</span></button>`
      : html`<ul class="docs thumbs">${list.map((it, i) => html`<li><img src=${it.thumb} alt=""/><div><div class="nm">${i + 1}. ${it.file.name}</div><div class="sub">${fmt(it.file.size)}</div></div>
          <div class="ctl"><button class="ib sm" type="button" aria-label="Nach oben" disabled=${i === 0} onClick=${() => mv(i, -1)}>↑</button><button class="ib sm" type="button" aria-label="Nach unten" disabled=${i === list.length - 1} onClick=${() => mv(i, 1)}>↓</button>
          <button class="ib sm" type="button" aria-label="Entfernen" onClick=${() => rm(i)}>✕</button></div></li>`)}</ul>`)
    : (!P ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => pdfRef.current.click()}><${Icon} n="docimg"/><strong>PDF auswählen</strong><span>${dv('Tippen', 'Klicken')} oder hierher ziehen. Die Datei bleibt auf deinem Gerät.</span></button>`
      : html`<div><div class="ptools"><button class="btn alt sm" type="button" onClick=${() => setAll(new Set(Array.from({length: P.n}, (_, i) => i)))}>Alle</button>
          <button class="btn alt sm" type="button" onClick=${() => setAll(new Set())}>Keine</button><button class="btn alt sm" type="button" onClick=${() => setAll(new Set(Array.from({length: P.n}, (_, i) => i).filter(i => !sel.has(i))))}>Umkehren</button>
          <p class="pcount">${P.name} · ${ns} von ${P.n} Seiten gewählt</p></div>
          <div class="pages">${Array.from({length: P.n}, (_, i) => html`<button type="button" class="pg" aria-pressed=${sel.has(i)} aria-label=${'Seite ' + (i + 1)} onClick=${() => toggle(i)}>
            <span class="box">${i < MAXTHUMBS && html`<canvas width="60" height="80" ref=${el => { canv.current[i] = el; }}/>`}</span><span class="no">${i + 1}</span></button>`)}</div></div>`);

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work" key=${fn}>${work}</div>
    <div>
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + prog * 100 + '%'}/></div>`}
      <div class="row2">
        <button class="ib" type="button" aria-label=${fn === 'pdf' ? 'Bilder hinzufügen' : 'Andere PDF wählen'} onClick=${() => (fn === 'pdf' ? imgRef : pdfRef).current.click()}><${Icon} n="plus"/></button>
        ${fn === 'pdf' ? html`<button class="btn" type="button" disabled=${!list.length || busy} onClick=${makePdf}>${busy ? 'Einen Moment …' : 'PDF erstellen'}</button>`
          : html`<button class="btn" type="button" disabled=${!P || !ns || busy} onClick=${makeImages}>${busy ? 'Einen Moment …' : ns > 1 ? ns + ' Seiten speichern' : 'Seite speichern'}</button>`}
      </div>
    </div>
    <input ref=${imgRef} class="sr" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif,image/bmp,image/gif" tabindex="-1" onChange=${e => { if (e.target.files.length) addImages(e.target.files); e.target.value = ''; }}/>
    <input ref=${pdfRef} class="sr" type="file" accept="application/pdf,.pdf" tabindex="-1" onChange=${e => { if (e.target.files.length) addPdf(e.target.files); e.target.value = ''; }}/>
  <//>`;

  const panels = {
    pdf: html`<div>
      <${Seg} label="Größe der Datei" v=${o.size} set=${setOpt('size')} opts=${[['small', 'Klein'], ['mid', 'Mittel'], ['large', 'Groß']].concat(adv ? [['orig', 'Original']] : [])}/>
      <p class="hint">${SIZES[o.size].t}</p>
      <${Seg} label="Seite" v=${o.page} set=${setOpt('page')} opts=${[['auto', 'Wie Bild'], ['a4', 'A4'], ['letter', 'Brief']]}/>
      ${adv && html`<${Seg} label="Ausrichtung" v=${o.orient} set=${setOpt('orient')} opts=${[['auto', 'Automatisch'], ['port', 'Hoch'], ['land', 'Quer']]} disabled=${o.page === 'auto'}/>
        <${Seg} label="Rand" v=${o.margin} set=${setOpt('margin')} opts=${[['0', 'Keiner'], ['1', 'Klein'], ['2', 'Groß']]}/>
        <${Text} label="Name der PDF" v=${o.name} set=${setOpt('name')} maxlength="60" autocomplete="off"/>`}
      <p class="safe"><${Icon} n="shield"/><span>Deine Bilder bleiben auf deinem Gerät. Die Reihenfolge änderst du in der Liste mit den Pfeilen.</span></p>
      ${list.length > 0 && html`<button class="btn alt sm" type="button" style="margin-top:12px" onClick=${clearImgs}>Alle Bilder entfernen</button>`}</div>`,
    img: html`<div>
      <${Seg} label="Format" v=${im.fmt} set=${setIm_('fmt')} opts=${[['jpeg', 'JPG'], ['png', 'PNG']]}/>
      <${Seg} label="Schärfe" v=${im.dpi} set=${setIm_('dpi')} opts=${[['100', 'Normal'], ['150', 'Gut'], ['300', 'Sehr scharf']]}/>
      <p class="hint">${im.fmt === 'png' ? 'PNG ist verlustfrei und eher groß. ' : ''}${im.dpi === '300' ? 'Sehr scharf braucht Zeit und Speicher. ' : ''}Mehrere Seiten kommen als ZIP.</p>
      ${P && html`<${Text} label="Seiten wählen" v=${rangeTxt} set=${onRange} placeholder="zum Beispiel 1-3, 5, 8-" autocomplete="off"/>`}
      ${adv && im.fmt === 'jpeg' && html`<${Range} label="JPG-Qualität" v=${im.q} set=${setIm_('q')} min=${50} max=${100} unit=" %"/>`}
      ${P && html`<button class="btn alt sm" type="button" style="margin-top:6px" onClick=${clearPdf}>Andere PDF wählen</button>`}</div>`
  };
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (o.size === 'orig') setOpt('size')('mid'); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Bild und PDF" current="bild-pdf.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pick} dirty=${imgs.current.length > 0 || !!pdf.current}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
