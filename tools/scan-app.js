/* Dokument-Scanner als App: Blatt fotografieren, Ecken finden, gerade rücken, Scan-Look, als PDF speichern.
   Rechenkern in scan-core.js (window.SCAN), PDF mit pdf-lib (global PDFLib). Alles läuft im Browser, nichts wird gespeichert. */
import {DocView, dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Seg, Range, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes as fmt, rd, wr, save} from './common.js';

const S = window.SCAN, MKEY = 'sw-scan-mode', MAXPAGES = 40, MAXBYTES = 40 * 1024 * 1024, PV = 1400, DET = 400, RES = 1000;
const QUAL = {small: {side: 1400, q: .6, t: 'Klein: gut für E-Mail und zum Hochladen.'}, mid: {side: 2000, q: .75, t: 'Mittel: scharf auf dem Bildschirm und beim Drucken.'}, high: {side: 2800, q: .88, t: 'Groß: sehr scharf, die Datei wird größer.'}};
const LOOK = {scan: 'Scan: Papier wird weiß, Schrift und Farben bleiben kräftig. Für die meisten Dokumente am besten.', color: 'Farbe: das Foto mit ausgeglichenen Farben, gut für Bilder und Ausweise.', gray: 'Grau: ohne Farbe, ruhiges Bild.', bw: 'S/W: nur Schwarz und Weiß, sehr klein und gut lesbar bei Text.', none: 'Original: das Foto ohne Änderung, nur gerade gerückt.'};
const PAGES = {a4: [595.28, 841.89], letter: [612, 792]};
const tick = () => new Promise(r => setTimeout(r, 0));
const enc = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pixels = cv => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
const toCanvas = img => { const c = canvas(img.width, img.height); c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0); return c; };
const convex = q => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-9) return false; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false; } return true; };

/* Foto laden: Vorschau (höchstens PV Pixel) und Ecken suchen */
async function readPage(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(/\.(heic|heif)$/i.test(file.name) ? 'HEIC-Fotos wandelst du zuerst im Werkzeug „HEIC zu JPG“ um.' : file.name + ' konnte nicht als Bild gelesen werden.'); }
  const k = Math.min(1, PV / Math.max(bmp.width, bmp.height)), pv = canvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
  const x = pv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, pv.width, pv.height); if (bmp.close) bmp.close();
  const kd = Math.min(1, DET / Math.max(pv.width, pv.height)), dc = canvas(Math.max(1, Math.round(pv.width * kd)), Math.max(1, Math.round(pv.height * kd)));
  dc.getContext('2d').drawImage(pv, 0, 0, dc.width, dc.height);
  const det = S.detect(pixels(dc));
  return {pv, q: det.quad, found: det.found, auto: det.quad.map(p => p.slice()), autoFound: det.found};
}
/* Ergebnis einer Seite rechnen: aus einem Quellbild (Canvas) mit Ecken, Look und Drehung */
function process(src, pg, look, o, side) {
  const img = pixels(src), qpx = pg.q.map(p => [p[0] * src.width, p[1] * src.height]), [w, h] = S.outSize(qpx, side);
  return toCanvas(S.rotate(S.filter(S.warp(img, qpx, w, h), look, o), pg.rot));
}
async function fullCanvas(pg, side) {
  const bmp = await createImageBitmap(pg.file), k = Math.min(1, side * 1.4 / Math.max(bmp.width, bmp.height)), c = canvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close(); return c;
}
function layout(w, h, page, m) {
  let pw, ph;
  if (!PAGES[page]) { const k = 841.89 / Math.max(w, h); pw = w * k + 2 * m; ph = h * k + 2 * m; }
  else { [pw, ph] = PAGES[page]; if (w > h) [pw, ph] = [ph, pw]; }
  const k = Math.min((pw - 2 * m) / w, (ph - 2 * m) / h), iw = w * k, ih = h * k;
  return {pw, ph, x: (pw - iw) / 2, y: (ph - ih) / 2, w: iw, h: ih};
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('pages'), [view, setView] = useState('corners'), [cur, setCur] = useState(0);
  const [look, setLook] = useState('scan'), [lo, setLo] = useState({bright: 0, contrast: 0});
  const [o, setO] = useState({qual: 'mid', page: 'a4', margin: '0', name: 'scan'});
  const [, force] = useState(0), T = () => force(n => n + 1);
  const [msg, say] = useToast();
  const [busy, setBusy] = useState(false), [prog, setProg] = useState(-1), [over, setOver] = useState(false), [loading, setLoading] = useState(false);
  const pages = useRef([]), uid = useRef(0), pickRef = useRef(), camRef = useRef(), wrapRef = useRef(), cvRef = useRef(), lensRef = useRef(), drag = useRef(null), gen = useRef(0);
  const [lens, setLens] = useState(null), [zoom, setZoom] = useState(1);
  useEffect(() => { setZoom(1); }, [cur, view]);
  const setOpt = k => v => setO(p => ({...p, [k]: v}));
  const narrow = () => !matchMedia('(min-width:900px)').matches;
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const list = pages.current, P = list[cur];
  const lk = adv ? look : (look === 'none' ? 'scan' : look), lopt = adv ? lo : {bright: 0, contrast: 0};

  /* Vorschau des Ergebnisses (klein, aus dem Vorschaubild) */
  function preview(pg) {
    const c = process(pg.pv, pg, lk, lopt, RES);
    return enc(c, 'image/jpeg', .85).then(b => { if (pg.url) URL.revokeObjectURL(pg.url); pg.url = URL.createObjectURL(b); pg.rw = c.width; pg.rh = c.height; });
  }
  const refreshOne = async pg => { try { await preview(pg); T(); } catch (e) { say('Die Vorschau konnte nicht erstellt werden. Prüfe die Ecken.'); } };
  useEffect(() => { // Look geändert: alle Seiten neu
    const my = ++gen.current;
    (async () => { const a = pages.current.slice(), c = a[cur]; if (c) await refreshOne(c); for (const pg of a) { if (my !== gen.current) return; if (pg !== c) { await tick(); try { await preview(pg); } catch (e) {} } } T(); })();
  }, [lk, lopt.bright, lopt.contrast]);

  async function add(files) {
    files = Array.from(files).filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) return say('Das ist kein Bild. Wähle ein Foto (JPG, PNG, WebP).');
    const msgs = [], first = pages.current.length; let added = 0; setLoading(true); say('Fotos werden gelesen …', true);
    for (const f of files) {
      if (pages.current.length >= MAXPAGES) { msgs.push('Es sind höchstens ' + MAXPAGES + ' Seiten möglich.'); break; }
      if (f.size > MAXBYTES) { msgs.push(f.name + ' ist größer als 40 MB und wurde übersprungen.'); continue; }
      try { const pg = {id: ++uid.current, file: f, rot: 0, ...(await readPage(f))}; pages.current.push(pg); await preview(pg); added++; T(); await tick(); }
      catch (e) { msgs.push(e.message); }
    }
    setLoading(false);
    if (!added) return say(msgs.join(' ') || 'Das hat nicht geklappt.');
    const np = pages.current[first];
    setCur(first); setView('corners'); if (narrow()) setTab(null); else setTab('corners');
    const info = np.found ? 'Blatt erkannt. Prüfe die vier Punkte und ' + dv('tippe', 'klicke') + ' auf „Fertig“.' : 'Die Ecken wurden nicht sicher erkannt. Zieh die vier Punkte auf die Ecken des Blatts.';
    say([added > 1 ? added + ' Seiten hinzugefügt.' : '', info, ...msgs].filter(Boolean).join(' '), np.found && !msgs.length); T();
  }
  const addRef = useRef(); addRef.current = add;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {
      dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) addRef.current(e.dataTransfer.files); },
      paste: e => { const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); addRef.current(fs); } }
    };
    Object.entries(on).forEach(([k, f]) => window.addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => window.removeEventListener(k, f));
  }, []);

  /* Vorschaubild für die Ecken zeichnen */
  useEffect(() => { const c = cvRef.current; if (!c || !P || view !== 'corners') return; c.width = P.pv.width; c.height = P.pv.height; c.getContext('2d').drawImage(P.pv, 0, 0); }, [P && P.id, view]);

  /* Ecken ziehen, mit Lupe über dem Finger */
  const pos = e => { const r = wrapRef.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
  function drawLens(pt) {
    const c = lensRef.current; if (!c || !P) return; const x = c.getContext('2d'), z = 2.6, s = c.width, sx = pt[0] * P.pv.width, sy = pt[1] * P.pv.height, r = wrapRef.current.getBoundingClientRect(), k = P.pv.width / r.width, half = s / 2 / z * k;
    x.fillStyle = '#222'; x.fillRect(0, 0, s, s); x.drawImage(P.pv, sx - half, sy - half, half * 2, half * 2, 0, 0, s, s);
    x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(s / 2 - 12, s / 2); x.lineTo(s / 2 + 12, s / 2); x.moveTo(s / 2, s / 2 - 12); x.lineTo(s / 2, s / 2 + 12); x.stroke();
    x.strokeStyle = '#244a37'; x.lineWidth = 1.5; x.stroke();
  }
  const hDown = i => e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = pos(e); drag.current = {i, dx: P.q[i][0] - x, dy: P.q[i][1] - y}; setLens({i}); requestAnimationFrame(() => drawLens(P.q[i])); };
  const hMove = e => { const d = drag.current; if (!d) return; const [x, y] = pos(e); const p = [Math.min(1, Math.max(0, x + d.dx)), Math.min(1, Math.max(0, y + d.dy))]; P.q[d.i] = p; T(); drawLens(p); };
  const hUp = () => { if (!drag.current) return; drag.current = null; setLens(null); if (!convex(P.q)) P.q = S.order(P.q); if (convex(P.q)) refreshOne(P); else say('Die vier Punkte liegen ungünstig. Zieh sie auf die Ecken des Blatts.'); T(); };

  const setPage = i => { setCur(i); };
  const autoDetect = () => { if (!P) return; P.q = P.auto.map(p => p.slice()); refreshOne(P); say(P.autoFound ? 'Ecken automatisch gesetzt.' : 'Das Blatt wurde nicht sicher erkannt. Zieh die Punkte von Hand.', P.autoFound); T(); };
  const fullImg = () => { if (!P) return; P.q = [[0, 0], [1, 0], [1, 1], [0, 1]]; refreshOne(P); say('Das ganze Foto wird verwendet.', true); T(); };
  const rotate = () => { if (!P) return; P.rot = (P.rot + 1) % 4; refreshOne(P); setView('result'); };
  const mv = (i, d) => { const a = pages.current, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; if (cur === i) setCur(j); else if (cur === j) setCur(i); T(); };
  const rm = i => { const a = pages.current; if (a[i].url) URL.revokeObjectURL(a[i].url); a.splice(i, 1); setCur(c => Math.max(0, Math.min(c > i ? c - 1 : c, a.length - 1))); if (!a.length) { setView('corners'); setTab('pages'); } say('Seite gelöscht.', true); T(); };
  const clearAll = () => { pages.current.forEach(p => p.url && URL.revokeObjectURL(p.url)); pages.current = []; setCur(0); setView('corners'); setTab('pages'); say(''); T(); };

  const guard = async fnc => { setBusy(true); setProg(0); say('Einen Moment …', true); try { await fnc(); } catch (e) { say((e && e.message) || 'Das hat nicht geklappt. Versuche es mit weniger Seiten oder der Größe „Klein“.'); } setBusy(false); setTimeout(() => setProg(-1), 600); };
  const fname = () => ((o.name || 'scan').replace(/[\\/:*?"<>|]+/g, '').trim() || 'scan').replace(/\.(pdf|jpg)$/i, '');
  const bad = () => pages.current.findIndex(p => !convex(p.q));
  const makePdf = () => guard(async () => {
    const b = bad(); if (b >= 0) { setCur(b); setView('corners'); throw new Error('Auf Seite ' + (b + 1) + ' liegen die Ecken ungünstig. Zieh sie auf die Ecken des Blatts.'); }
    const Q = QUAL[o.qual], doc = await PDFLib.PDFDocument.create(), m = o.margin === '1' ? 28 : 0, a = pages.current;
    for (let i = 0; i < a.length; i++) {
      const src = await fullCanvas(a[i], Q.side); await tick();
      const c = process(src, a[i], lk, lopt, Q.side), blob = await enc(c, 'image/jpeg', Q.q); if (!blob) throw new Error('Eine Seite konnte nicht verarbeitet werden.');
      const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer())), L = layout(c.width, c.height, o.page, m), pg = doc.addPage([L.pw, L.ph]);
      pg.drawImage(img, {x: L.x, y: L.y, width: L.w, height: L.h}); setProg((i + 1) / a.length); await tick();
    }
    doc.setCreator('Sumpfsoftwarestudio'); doc.setProducer('Sumpfsoftwarestudio');
    const out = new Blob([await doc.save({useObjectStreams: true})], {type: 'application/pdf'});
    save(out, fname() + '.pdf'); say('PDF mit ' + a.length + ' Seite' + (a.length > 1 ? 'n' : '') + ' gespeichert (' + fmt(out.size) + ').', true);
  });
  const makeJpg = () => guard(async () => {
    const b = bad(); if (b >= 0) { setCur(b); setView('corners'); throw new Error('Auf Seite ' + (b + 1) + ' liegen die Ecken ungünstig. Zieh sie auf die Ecken des Blatts.'); }
    const Q = QUAL[o.qual], a = pages.current, files = [];
    for (let i = 0; i < a.length; i++) {
      const src = await fullCanvas(a[i], Q.side); await tick(); const c = process(src, a[i], lk, lopt, Q.side), blob = await enc(c, 'image/jpeg', Math.max(Q.q, .8));
      files.push({name: fname() + (a.length > 1 ? '-seite-' + String(i + 1).padStart(2, '0') : '') + '.jpg', blob}); setProg((i + 1) / a.length); await tick();
    }
    if (files.length === 1) { save(files[0].blob, files[0].name); say('Bild gespeichert (' + fmt(files[0].blob.size) + ').', true); return; }
    const zf = []; for (const f of files) zf.push({name: f.name, data: new Uint8Array(await f.blob.arrayBuffer())});
    save(ZipStore.makeZip(zf), fname() + '-bilder.zip'); say(files.length + ' Bilder als ZIP gespeichert.', true);
  });

  const pick = t => { setTab(t); if (t === 'corners') setView('corners'); else if (t === 'look' || t === 'pdf') setView('result'); };
  const tabs = [{id: 'pages', label: 'Seiten', icon: 'stack'}, {id: 'corners', label: 'Ecken', icon: 'crop'}, {id: 'look', label: 'Look', icon: 'palette'}, {id: 'pdf', label: 'PDF', icon: 'download'}];

  const poly = P ? P.q.map(p => (p[0] * 100).toFixed(2) + ',' + (p[1] * 100).toFixed(2)).join(' ') : '';
  const work = !P
    ? html`<button type="button" class="empty ${over ? 'over' : ''}" disabled=${loading} onClick=${() => pickRef.current.click()}><${Icon} n="scan"/><strong>${loading ? 'Wird gelesen …' : 'Dokument fotografieren'}</strong><span>${dv('Tippen', 'Klicken')}, dann Kamera oder ein vorhandenes Foto wählen. Leg das Blatt auf einen dunklen Untergrund. Die Fotos bleiben auf deinem Gerät.</span></button>`
    : view === 'corners'
      ? html`<div class="scwrap" ref=${wrapRef} style=${'--ar:' + P.pv.width / P.pv.height}>
          <canvas class="scimg" ref=${cvRef}/>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d=${'M0 0H100V100H0Z M' + poly.replace(/ /g, ' L') + 'Z'} fill="rgba(20,24,20,.45)" fill-rule="evenodd"/>
            <polygon points=${poly} fill="none" stroke="#7ee0a8" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
          ${P.q.map((p, i) => html`<button type="button" class="schd ${lens && lens.i === i ? 'on' : ''}" style=${'left:' + p[0] * 100 + '%;top:' + p[1] * 100 + '%'} aria-label=${['Ecke oben links', 'Ecke oben rechts', 'Ecke unten rechts', 'Ecke unten links'][i]}
              onPointerDown=${hDown(i)} onPointerMove=${hMove} onPointerUp=${hUp} onPointerCancel=${hUp}></button>`)}
          ${lens && html`<canvas class="sclens ${P.q[lens.i][1] < 0.3 ? 'low' : ''} ${P.q[lens.i][0] > 0.5 ? 'left' : ''}" width="220" height="220" ref=${lensRef}/>`}
        </div>`
      : html`<div class="scres">${P.url && html`<img src=${P.url} alt=${'Ergebnis Seite ' + (cur + 1)} onLoad=${e => e.target.parentNode.style.setProperty('--ar', e.target.naturalWidth / e.target.naturalHeight)}/>`}</div>`;

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast sctoast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <${DocView} cls="scwork" zoom=${zoom} setZoom=${setZoom} bar=${!!P}>${work}<//>
    <div>
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + prog * 100 + '%'}/></div>`}
      ${P && html`<div class="pnav"><button class="ib sm" type="button" aria-label="Vorherige Seite" disabled=${cur === 0} onClick=${() => setPage(cur - 1)}>‹</button>
        <span>${cur + 1} von ${list.length}</span><button class="ib sm" type="button" aria-label="Nächste Seite" disabled=${cur >= list.length - 1} onClick=${() => setPage(cur + 1)}>›</button>
        <button class="ib sm" type="button" aria-label="Diese Seite löschen" disabled=${busy} onClick=${() => rm(cur)}><${Icon} n="trash"/></button>
        ${view === 'corners' ? html`<button class="btn alt sm" type="button" onClick=${() => { if (!convex(P.q)) return say('Die vier Punkte liegen ungünstig. Zieh sie auf die Ecken des Blatts.'); say(''); setView('result'); if (tab === 'corners') setTab(narrow() ? null : 'look'); }}><${Icon} n="check"/>Fertig</button>`
          : html`<button class="btn alt sm" type="button" onClick=${() => { setView('corners'); if (!narrow()) setTab('corners'); }}><${Icon} n="crop"/>Ecken</button>`}</div>`}
      <div class="row2">
        <button class="ib" type="button" aria-label="Seite fotografieren" disabled=${loading || busy} onClick=${() => camRef.current.click()}><${Icon} n="camera"/></button>
        ${P ? html`<button class="btn" type="button" disabled=${busy || loading} onClick=${makePdf}><${Icon} n="download"/>${busy ? 'Einen Moment …' : 'PDF speichern'}</button>`
          : html`<button class="btn" type="button" disabled=${loading} onClick=${() => pickRef.current.click()}><${Icon} n="plus"/>Foto wählen</button>`}
      </div>
    </div>
    <input ref=${pickRef} class="sr" type="file" multiple accept="image/*" tabindex="-1" onChange=${e => { const f = e.target.files; if (f.length) add(f); e.target.value = ''; }}/>
    <input ref=${camRef} class="sr" type="file" accept="image/*" capture="environment" tabindex="-1" onChange=${e => { const f = e.target.files; if (f.length) add(f); e.target.value = ''; }}/>
  <//>`;

  const panels = {
    pages: html`<div>
      <div class="row2 scadd"><button class="btn alt" type="button" disabled=${loading} onClick=${() => camRef.current.click()}><${Icon} n="camera"/>Kamera</button>
        <button class="btn alt" type="button" disabled=${loading} onClick=${() => pickRef.current.click()}><${Icon} n="image"/>Galerie</button></div>
      ${list.length ? html`<ul class="docs thumbs" key="list">${list.map((p, i) => html`<li key=${p.id} class=${i === cur ? 'cur' : ''}>
          <button type="button" class="scth" aria-label=${'Seite ' + (i + 1) + ' anzeigen'} onClick=${() => setPage(i)}>${p.url && html`<img src=${p.url} alt=""/>`}</button>
          <div><div class="nm">Seite ${i + 1}</div><div class="sub">${p.found ? 'Blatt erkannt' : 'Ecken von Hand'}${p.rot ? ' · gedreht' : ''}</div></div>
          <div class="ctl"><button class="ib sm" type="button" aria-label="Nach oben" disabled=${i === 0} onClick=${() => mv(i, -1)}>↑</button><button class="ib sm" type="button" aria-label="Nach unten" disabled=${i === list.length - 1} onClick=${() => mv(i, 1)}>↓</button>
          <button class="ib sm" type="button" aria-label="Seite entfernen" onClick=${() => rm(i)}>✕</button></div></li>`)}</ul>`
        : html`<p class="hint">Fotografiere ein Blatt nach dem anderen. Jedes Foto wird eine Seite. Am besten von oben, bei gutem Licht, auf einem dunklen Tisch.</p>`}
      ${list.length > 1 && html`<button class="btn alt sm" type="button" style="margin-top:12px" onClick=${clearAll}>Alle Seiten entfernen</button>`}
      <p class="safe"><${Icon} n="shield"/><span>Deine Fotos bleiben auf deinem Gerät. Es gibt keinen Server, der sie sehen könnte.</span></p></div>`,
    corners: html`<div>
      <p class="hint">${P ? 'Zieh die vier Punkte auf die Ecken des Blatts. Beim Ziehen zeigt eine Lupe die Stelle unter ' + dv('deinem Finger', 'dem Mauszeiger') + '.' : 'Wähle zuerst ein Foto.'}</p>
      <div class="row2 scadd"><button class="btn alt" type="button" disabled=${!P} onClick=${autoDetect}><${Icon} n="sparkle"/>Automatisch</button>
        <button class="btn alt" type="button" disabled=${!P} onClick=${fullImg}><${Icon} n="image"/>Ganzes Foto</button></div>
      <div class="row2 scadd"><button class="btn alt" type="button" disabled=${!P} onClick=${rotate}><${Icon} n="refresh"/>Seite drehen</button></div></div>`,
    look: html`<div>
      <${Seg} label="Look" v=${lk} set=${setLook} opts=${[['scan', 'Scan'], ['color', 'Farbe'], ['gray', 'Grau'], ['bw', 'S/W']].concat(adv ? [['none', 'Original']] : [])}/>
      <p class="hint">${LOOK[lk]} Gilt für alle Seiten.</p>
      ${adv && html`<${Range} label="Helligkeit" v=${lo.bright} set=${v => setLo(p => ({...p, bright: v}))} min=${-50} max=${50}/>
        ${lk !== 'bw' && html`<${Range} label="Kontrast" v=${lo.contrast} set=${v => setLo(p => ({...p, contrast: v}))} min=${-50} max=${50}/>`}`}</div>`,
    pdf: html`<div>
      <${Seg} label="Größe der Datei" v=${o.qual} set=${setOpt('qual')} opts=${[['small', 'Klein'], ['mid', 'Mittel'], ['high', 'Groß']]}/>
      <p class="hint">${QUAL[o.qual].t}</p>
      <${Seg} label="Seite" v=${o.page} set=${setOpt('page')} opts=${[['a4', 'A4'], ['letter', 'Brief'], ['auto', 'Wie Scan']]}/>
      <${Text} label="Name der Datei" v=${o.name} set=${setOpt('name')} maxlength="60" autocomplete="off"/>
      ${adv && html`<${Seg} label="Rand" v=${o.margin} set=${setOpt('margin')} opts=${[['0', 'Keiner'], ['1', 'Klein']]}/>
        <button class="btn alt sm" type="button" disabled=${!list.length || busy} onClick=${makeJpg}><${Icon} n="image"/>Als Bilder speichern (JPG)</button>`}
      <p class="hint">Den Text aus deinem Scan kopieren: Öffne die PDF danach in <a href="text-erkennen.html">Text aus Bild</a>.</p>
      <p class="safe"><${Icon} n="shield"/><span>Die PDF entsteht in deinem Browser. Nichts wird hochgeladen.</span></p></div>`
  };
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Dokument-Scanner" current="dokument-scanner.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pick} dirty=${list.length > 0}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
