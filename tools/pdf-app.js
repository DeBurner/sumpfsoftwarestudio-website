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

function Pages({cur, sel, rot, toggle, canv}) {
  const n = cur.n;
  return html`<div class="pages">${Array.from({length: n}, (_, i) => html`<button type="button" class="pg" aria-pressed=${sel.has(i)} aria-label=${'Seite ' + (i + 1)} onClick=${() => toggle(i)}>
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
  const [sel, setSel] = useState(new Set());
  const [rot, setRot] = useState([]);
  const [rangeTxt, setRangeTxt] = useState('');
  const [mName, setMName] = useState('zusammengefuegt');
  const [chunk, setChunk] = useState('5');
  const [preset, setPreset] = useState('lossless');
  const [dpi, setDpi] = useState('130'), [q, setQ] = useState(70), [gray, setGray] = useState(false);
  const [prog, setProg] = useState(-1);
  const files = useRef([]), uid = useRef(0), fileRef = useRef(), canv = useRef([]), thumbGen = useRef(0);
  const T = () => force(n => n + 1);
  const cur = files.current.find(f => f.id === curId) || files.current[0] || null;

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
        const it = {id: ++uid.current, name: f.name, size: f.size, bytes, n: doc.getPageCount(), range: '', out: null, err: null};
        files.current.push(it); last = it;
      } catch (e) { msgs.push(f.name + ': ' + (/encrypt/i.test((e && e.message) || '') ? 'Die PDF ist passwortgeschützt und kann hier nicht bearbeitet werden.' : 'Die Datei konnte nicht gelesen werden.')); }
    }
    say(msgs.join(' '));
    if (last && fn === 'pages') setCurId(last.id);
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
    setSel(new Set()); setRot(new Array(cur.n).fill(0)); setRangeTxt('');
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

  const toggle = i => { const s = new Set(sel); s.has(i) ? s.delete(i) : s.add(i); setSel(s); setRangeTxt(toRange(s)); };
  const setSelAll = s => { setSel(s); setRangeTxt(toRange(s)); };
  const onRange = v => {
    setRangeTxt(v); if (!cur) return;
    if (!v.trim()) { setSel(new Set()); return; }
    try { setSel(new Set(parseRange(v, cur.n))); say(''); } catch (e) { say(e.message); }
  };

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
      const src = await PDFLib.PDFDocument.load(f.bytes), idx = (adv && f.range.trim()) ? parseRange(f.range, f.n) : src.getPageIndices();
      (await out.copyPages(src, idx)).forEach(p => out.addPage(p)); total += idx.length;
    }
    const bytes = await out.save();
    save(new Blob([bytes], {type: 'application/pdf'}), safeName(adv ? mName : '', 'zusammengefuegt') + '.pdf');
    say(fl.length + ' Dateien mit zusammen ' + total + ' Seiten zusammengefügt (' + fmt(bytes.length) + ').', true);
  });
  const fromSel = keep => guard(async () => {
    const src = await PDFLib.PDFDocument.load(cur.bytes), all = src.getPageIndices();
    const idx = keep ? Array.from(sel).sort((a, b) => a - b) : all.filter(i => !sel.has(i));
    if (!idx.length) throw new Error('Es würde keine Seite übrig bleiben.');
    const bytes = await (await newDoc(src, idx)).save();
    save(new Blob([bytes], {type: 'application/pdf'}), base(cur.name) + (keep ? '-auswahl' : '-gekuerzt') + '.pdf');
    say((keep ? 'Auswahl' : 'Rest') + ' mit ' + idx.length + ' Seiten gespeichert (' + fmt(bytes.length) + ').', true);
  });
  const rotate = () => { setRot(r => { const c = r.slice(); sel.forEach(i => { c[i] = ((c[i] || 0) + 90) % 360; }); return c; }); say('Gedreht. Mit „Auswahl speichern“ bekommst du die Seiten gedreht.', true); };
  const zipParts = async (parts) => {
    const src = await PDFLib.PDFDocument.load(cur.bytes), fl = [], b = base(cur.name);
    for (let k = 0; k < parts.length; k++) {
      const bytes = await (await newDoc(src, parts[k])).save();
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
      try { fl[i].out = await shrinkOne(fl[i], o, p => setProg((i + p) / n)); } catch (e) { fl[i].err = (e && e.message) || 'nicht möglich'; }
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
  const tabs = [{id: 'merge', label: 'Zusammen', icon: 'stack'}, {id: 'pages', label: 'Seiten', icon: 'image'}, {id: 'shrink', label: 'Verkleinern', icon: 'download'}];

  const primary = fn === 'merge' ? ['Zusammenfügen und speichern', merge, !has || busy]
    : fn === 'pages' ? ['Auswahl speichern', () => fromSel(true), !cur || !ns || busy]
    : ['Verkleinern', shrink, !has || busy];

  const work = !has
    ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="stack"/><strong>PDFs auswählen</strong><span>Tippen oder hierher ziehen. Die Dateien bleiben auf deinem Gerät.</span></button>`
    : fn === 'pages' && cur
      ? html`<div><div class="ptools">
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set(Array.from({length: cur.n}, (_, i) => i)))}>Alle</button>
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set())}>Keine</button>
          <button class="btn alt sm" type="button" onClick=${() => setSelAll(new Set(Array.from({length: cur.n}, (_, i) => i).filter(i => !sel.has(i))))}>Umkehren</button>
          <p class="pcount">${cur.name} · ${ns} von ${cur.n} Seiten gewählt</p></div>
          <${Pages} cur=${cur} sel=${sel} rot=${rot} toggle=${toggle} canv=${canv} key=${cur.id}/></div>`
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
      <p class="hint">Oder tippe auf die Seiten in der Vorschau. „Auswahl speichern“ behält nur diese Seiten.</p>
      <button class="btn alt sm full" type="button" disabled=${!cur || !ns || ns === (cur && cur.n) || busy} onClick=${() => fromSel(false)}>Rest ohne Auswahl speichern</button>
      ${adv && html`<div class="g2" style="margin-top:10px">
        <button class="btn alt sm" type="button" disabled=${!ns || busy} onClick=${rotate}>Auswahl drehen ↻</button>
        <button class="btn alt sm" type="button" disabled=${!cur || busy} onClick=${single}>Einzelseiten (ZIP)</button></div>
        <div class="g2" style="margin-top:10px;align-items:end"><${Text} label="Alle … Seiten teilen" type="number" inputmode="numeric" min="1" v=${chunk} set=${setChunk}/>
        <div class="fld"><button class="btn alt sm full" type="button" disabled=${!cur || busy} onClick=${chunked}>Teilen (ZIP)</button></div></div>`}</div>`,
    shrink: html`<div>
      <${Seg} label="Methode" v=${preset} set=${setPreset} opts=${[['lossless', 'Verlustfrei'], ['medium', 'Mittel'], ['strong', 'Stark']]}/>
      <p class="hint">${HINTS[preset]}</p>
      ${adv && preset !== 'lossless' && html`<div class="g2"><${Pick} label="Auflösung" v=${dpi} set=${setDpi} opts=${['72', '100', '130', '150', '200'].map(x => [x, x + ' dpi'])}/>
        <div><${Range} label="Qualität" v=${q} set=${setQ} min=${30} max=${95} unit=" %"/></div></div>
        <${Toggle} label="In Graustufen umwandeln" v=${gray} set=${setGray}/>`}
      ${done.length > 1 && html`<button class="btn alt sm full" type="button" onClick=${zipShrunk}>Alle als ZIP speichern</button>`}</div>`
  };
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="PDF-Werkzeug" current="pdf-werkzeug.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pick}/>`;
}
const Fragment = ({children}) => children;
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
