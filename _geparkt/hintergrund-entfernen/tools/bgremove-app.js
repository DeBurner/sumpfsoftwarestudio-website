/* Hintergrund entfernen als App: ein kleines KI-Modell (Silueta) läuft mit onnxruntime-web (WebAssembly) im Browser. Alles liegt lokal im Repo. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Seg, Range, Toggle, Swatch, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes, baseName, rd, wr, save} from './common.js';

const B = window.BG, MKEY = 'sw-bg-mode', S = 320, MAXEDGE = 3000, PREV = 1100, MAXBYTES = 60 * 1024 * 1024;
const dir = new URL('./lib/ort/', location.href).href, MODEL = new URL('./lib/models/silueta_320.onnx', location.href).href;
const EDGE = {hard: {soft: 0, contrast: 0.6}, normal: {soft: 1, contrast: 0.35}, soft: {soft: 3, contrast: 0.2}};
const toBlob = (cv, t, q) => new Promise(r => cv.toBlob(r, t, q));
let sessionP = null, ortM = null;

async function modelCached() { try { return !!(window.caches && await caches.match(MODEL)); } catch (e) { return false; } }
async function loadModel(onProg) {
  if (sessionP) return sessionP;
  sessionP = (async () => {
    const res = await fetch(MODEL); if (!res.ok) throw new Error('Das KI-Modell konnte nicht geladen werden. Prüfe deine Verbindung und versuche es noch einmal.');
    const total = +res.headers.get('content-length') || 44173029, rd2 = res.body.getReader(), parts = []; let got = 0;
    for (;;) { const {done, value} = await rd2.read(); if (done) break; parts.push(value); got += value.length; onProg(Math.min(1, got / total)); }
    const buf = new Uint8Array(got); let o = 0; parts.forEach(p => { buf.set(p, o); o += p.length; });
    ortM = ortM || await import('./lib/ort/ort.wasm.min.mjs'); const ort = ortM.default || ortM;
    ort.env.wasm.wasmPaths = dir; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
    return ort.InferenceSession.create(buf, {executionProviders: ['wasm'], graphOptimizationLevel: 'all'});
  })();
  sessionP.catch(() => { sessionP = null; });
  return sessionP;
}
async function predict(work) {
  const session = await loadModel(() => {}), ort = ortM.default || ortM;
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.drawImage(work, 0, 0, S, S);
  const inp = new ort.Tensor('float32', B.tensor(x.getImageData(0, 0, S, S).data, S), [1, 3, S, S]);
  const out = await session.run({[session.inputNames[0]]: inp}), d = out[session.outputNames[0]].data;
  return B.normalizeMask(d);
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('src'), [src, setSrc] = useState(null), [done, setDone] = useState(false), [needDl, setNeedDl] = useState(false);
  const [bgm, setBgm] = useState('alpha'), [c1, setC1] = useState('#ffffff'), [c2, setC2] = useState('#cfe3ff'), [bgImg, setBgImg] = useState(null), [shadow, setShadow] = useState(false);
  const [edge, setEdge] = useState('normal'), [shrink, setShrink] = useState(0), [soft, setSoft] = useState(1), [contrast, setContrast] = useState(0.35);
  const [mode, setMode] = useState('erase'), [bsize, setBsize] = useState(30), [hard, setHard] = useState(50);
  const [hist, setHist] = useState({s: [], i: 0}), [fmt, setFmt] = useState('png'), [q, setQ] = useState(90), [orig, setOrig] = useState(false);
  const [prog, setProg] = useState(-1), [step, setStep] = useState(''), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [ar, setAr] = useState(1);
  const [msg, say] = useToast();
  const cvRef = useRef(), fileRef = useRef(), bgRef = useRef(), baseRef = useRef(null), workRef = useRef(null), prevRef = useRef({}), stroke = useRef(null), cancel = useRef(false), drawTick = useRef(0), live = useRef(null);
  const strokes = hist.s.slice(0, hist.i);
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  useEffect(() => { modelCached().then(c => setNeedDl(!c)); }, []);

  async function take(files) {
    const f = Array.from(files || []).find(x => /^image\//.test(x.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(x.name)); if (!f) return files && files.length && say('Das ist kein Bild. Wähle ein Foto (JPG, PNG oder WebP).');
    if (f.size > MAXBYTES) return say('Das Bild ist größer als 60 MB. Das ist für den Browser zu viel.');
    say('Wird gelesen …', true);
    let bmp; try { bmp = await createImageBitmap(f); } catch (e) { return say(/heic|heif/i.test(f.type + f.name) ? 'HEIC-Fotos kann dieser Browser nicht lesen. Wandle sie zuerst mit „HEIC zu JPG“ um.' : 'Das Bild konnte nicht gelesen werden. Erlaubt sind JPG, PNG und WebP.'); }
    const [w, h] = B.fit(bmp.width, bmp.height, MAXEDGE), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const shrunk = w !== bmp.width; if (bmp.close) bmp.close();
    workRef.current = cv; baseRef.current = null; prevRef.current = {}; setSrc({name: f.name, w, h}); setAr(w / h); setDone(false); setHist({s: [], i: 0}); setTab(null);
    say(shrunk ? 'Das Foto ist sehr groß und wurde auf ' + w + ' × ' + h + ' Pixel verkleinert.' : '', true);
  }
  const takeRef = useRef(); takeRef.current = take;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); takeRef.current(e.dataTransfer.files); },
      paste: e => { const fs = e.clipboardData && e.clipboardData.files; if (fs && fs.length) { e.preventDefault(); takeRef.current(fs); } }};
    Object.entries(on).forEach(([k, f]) => addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => removeEventListener(k, f));
  }, []);

  async function run() {
    if (busy || !src) return; setBusy(true); cancel.current = false; say(''); setProg(0);
    try {
      if (!sessionP) { setStep('KI-Modell wird geladen'); await loadModel(p => setProg(p)); setNeedDl(false); }
      if (cancel.current) throw new Error('cancel');
      setStep('Hintergrund wird gesucht'); setProg(-1); await new Promise(r => setTimeout(r, 50));
      const t0 = Date.now(), m = await predict(workRef.current);
      if (cancel.current) throw new Error('cancel');
      baseRef.current = B.resizeMask(m, S, S, src.w, src.h); prevRef.current = {}; setDone(true); setHist({s: [], i: 0}); setTab(null);
      say('Fertig in ' + Math.max(1, Math.round((Date.now() - t0) / 1000)) + ' Sekunden. Mit dem Pinsel kannst du Reste nachbessern.', true);
    } catch (e) { if (!(e && e.message === 'cancel')) say(/laden|Modell|network|fetch/i.test((e && e.message) || '') ? e.message : 'Das hat nicht geklappt: ' + ((e && e.message) || 'unbekannter Fehler') + '. Versuche ein kleineres Foto.'); else say('Abgebrochen.', true); }
    setBusy(false); setProg(-1); setStep('');
  }

  /* Maske für eine Größe bauen: Modell-Maske, Pinselstriche, Randbearbeitung */
  function maskFor(w, h) {
    const base = baseRef.current, s = w / src.w; let m;
    if (w === src.w) m = base.slice(); else { const c = prevRef.current; if (!c.base || c.w !== w) prevRef.current = {w, base: B.resizeMask(base, src.w, src.h, w, h)}; m = prevRef.current.base.slice(); }
    const all = live.current ? [...strokes, live.current] : strokes; all.forEach(st => B.paintStroke(m, w, h, st, s));
    return B.refine(m, w, h, {contrast, shrink: shrink * s, soft: soft * s});
  }
  /* Ergebnis auf ein Canvas der Größe w x h zeichnen */
  function paint(cv, w, h, bgOverride) {
    cv.width = w; cv.height = h; const x = cv.getContext('2d'), work = workRef.current;
    if (!baseRef.current) { x.drawImage(work, 0, 0, w, h); return; }
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tx = tmp.getContext('2d'); tx.drawImage(work, 0, 0, w, h);
    const d = tx.getImageData(0, 0, w, h), out = B.composite(d.data, maskFor(w, h), w, h, null); const cut = document.createElement('canvas'); cut.width = w; cut.height = h; cut.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    const mode = bgOverride || bgm; x.clearRect(0, 0, w, h);
    if (mode === 'color') { x.fillStyle = c1; x.fillRect(0, 0, w, h); }
    else if (mode === 'grad') { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    else if (mode === 'image' && bgImg) { const k = Math.max(w / bgImg.width, h / bgImg.height), iw = bgImg.width * k, ih = bgImg.height * k; x.drawImage(bgImg, (w - iw) / 2, (h - ih) / 2, iw, ih); }
    else if (mode === 'white') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    if (shadow && adv) { x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = w * 0.03; x.shadowOffsetY = w * 0.012; x.drawImage(cut, 0, 0); x.restore(); } else x.drawImage(cut, 0, 0);
  }
  /* Vorschau neu zeichnen (gebündelt, damit Pinselstriche flüssig bleiben) */
  const redraw = () => { cancelAnimationFrame(drawTick.current); drawTick.current = requestAnimationFrame(() => { const cv = cvRef.current; if (!cv || !src) return; const [pw, ph] = B.fit(src.w, src.h, PREV); if (orig || !done) { cv.width = pw; cv.height = ph; cv.getContext('2d').drawImage(workRef.current, 0, 0, pw, ph); } else paint(cv, pw, ph); }); };
  useEffect(redraw, [src, done, orig, hist, bgm, c1, c2, bgImg, shadow, adv, soft, shrink, contrast, tab]);

  /* Pinsel */
  const painting = tab === 'brush' && done && !busy;
  const pt = e => { const r = cvRef.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * src.w, (e.clientY - r.top) / r.height * src.h]; };
  const radius = () => bsize / 100 * Math.min(src.w, src.h) * 0.12 + 2;
  const down = e => { if (!painting) return; e.preventDefault(); cvRef.current.setPointerCapture(e.pointerId); live.current = {pts: [pt(e)], r: radius(), v: mode === 'erase' ? 0 : 255, hard: hard / 100}; redraw(); };
  const move = e => { if (!live.current) return; const p = pt(e), l = live.current.pts[live.current.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.5) { live.current.pts.push(p); redraw(); } };
  const up = () => { const st = live.current; live.current = null; if (st) setHist(h => ({s: [...h.s.slice(0, h.i), st], i: h.i + 1})); };

  async function exportIt() {
    if (!done || busy) return; setBusy(true); say('Wird gespeichert …', true); await new Promise(r => setTimeout(r, 30));
    try {
      const cv = document.createElement('canvas'), type = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
      paint(cv, src.w, src.h, fmt === 'jpg' && bgm === 'alpha' ? 'white' : null);
      const blob = await toBlob(cv, type, q / 100); if (!blob) throw new Error('Format nicht unterstützt');
      save(blob, baseName(src.name) + '-freigestellt.' + (fmt === 'jpg' ? 'jpg' : fmt)); say('Gespeichert (' + src.w + ' × ' + src.h + ' Pixel, ' + fmtBytes(blob.size) + '). Das Original bleibt unverändert.', true);
    } catch (e) { say('Das Speichern hat nicht geklappt. Versuche ein anderes Format, zum Beispiel PNG.'); }
    setBusy(false);
  }
  async function pickBg(f) { if (!f) return; try { setBgImg(await createImageBitmap(f)); setBgm('image'); } catch (e) { say('Das Hintergrundbild konnte nicht gelesen werden.'); } }

  const tabs = [{id: 'src', label: 'Bild', icon: 'image'}, {id: 'bg', label: 'Farbe', icon: 'palette'}, {id: 'edge', label: 'Kante', icon: 'sliders'}, {id: 'brush', label: 'Pinsel', icon: 'sparkle'}, {id: 'out', label: 'Export', icon: 'download'}];
  const setPreset = k => { setEdge(k); setSoft(EDGE[k].soft); setContrast(EDGE[k].contrast); };
  const panels = {
    src: html`<div><button class="btn sm full" type="button" onClick=${() => fileRef.current.click()}><${Icon} n="image"/>Foto wählen</button>
      <p class="hint">Auf dem Handy kannst du auch direkt ein Foto aufnehmen. Am PC geht auch Einfügen mit Strg+V oder Ziehen auf die Seite.</p>
      ${src && html`<p class="sum">${src.name} · ${src.w} × ${src.h} Pixel</p>`}
      <p class="hint">${needDl ? 'Beim ersten Mal lädt das Tool ein KI-Modell (44 MB) von dieser Website. Das ist keine Verbindung zu Dritten. Danach hält es dein Browser bereit.' : 'Das KI-Modell ist schon auf deinem Gerät.'} Am besten klappt es mit einem klaren Motiv vor ruhigem Hintergrund. Haare, Glas und feine Kanten sind schwierig, dafür gibt es den Pinsel.</p>
      <p class="safe"><${Icon} n="shield"/><span>Dein Foto bleibt auf deinem Gerät. Es gibt keinen Server, der es sehen könnte.</span></p></div>`,
    bg: html`<div><${Seg} label="Hintergrund" v=${bgm} set=${setBgm} opts=${[['alpha', 'Durchsichtig'], ['color', 'Farbe'], ['grad', 'Verlauf'], ['image', 'Bild']]}/>
      ${(bgm === 'color' || bgm === 'grad') && html`<${Swatch} label=${bgm === 'grad' ? 'Farbe oben' : 'Farbe'} v=${c1} set=${setC1} presets=${['#ffffff', '#000000', '#f2e9dc', '#cfe3ff', '#ffd9d9']}/>`}
      ${bgm === 'grad' && html`<${Swatch} label="Farbe unten" v=${c2} set=${setC2} presets=${['#cfe3ff', '#ffe9b8', '#d8f0dc', '#e4dcff', '#244a37']}/>`}
      ${bgm === 'image' && html`<button class="btn alt sm full" type="button" onClick=${() => bgRef.current.click()}>${bgImg ? 'Anderes Hintergrundbild wählen' : 'Hintergrundbild wählen'}</button>`}
      ${adv && html`<${Toggle} label="Schatten unter dem Motiv" v=${shadow} set=${setShadow}/>`}
      <p class="hint">${bgm === 'alpha' ? 'Das Schachbrett zeigt, was durchsichtig ist. Speichere als PNG oder WebP, damit es durchsichtig bleibt.' : 'Für JPG brauchst du einen Hintergrund, sonst wird er weiß.'}</p></div>`,
    edge: html`<div><${Seg} label="Rand" v=${edge} set=${setPreset} opts=${[['hard', 'Hart'], ['normal', 'Normal'], ['soft', 'Weich']]}/>
      <${Range} label="Rand nach innen ziehen" v=${shrink} set=${setShrink} min=${0} max=${8} unit=" px"/>
      ${adv && html`<${Range} label="Weichzeichnen" v=${soft} set=${setSoft} min=${0} max=${10} unit=" px"/><${Range} label="Schärfe des Übergangs" v=${Math.round(contrast * 100)} set=${v => setContrast(v / 100)} min=${0} max=${90} unit=" %"/>`}
      <p class="hint">Bleibt ein heller Saum am Motiv, ziehe den Rand etwas nach innen.</p></div>`,
    brush: html`<div><${Seg} label="Pinsel" v=${mode} set=${setMode} opts=${[['erase', 'Wegradieren'], ['keep', 'Zurückholen']]}/>
      <${Range} label="Größe" v=${bsize} set=${setBsize} min=${5} max=${100} unit=" %"/>
      ${adv && html`<${Range} label="Härte" v=${hard} set=${setHard} min=${0} max=${100} unit=" %"/>`}
      <div class="g2" style="margin-top:8px"><button class="btn alt sm" type="button" disabled=${hist.i === 0} onClick=${() => setHist(h => ({...h, i: h.i - 1}))}>Rückgängig</button><button class="btn alt sm" type="button" disabled=${hist.i >= hist.s.length} onClick=${() => setHist(h => ({...h, i: h.i + 1}))}>Wiederholen</button></div>
      <p class="hint">${done ? 'Male mit dem Finger auf das Bild. Solange dieser Reiter offen ist, scrollt das Bild nicht.' : 'Erst „Hintergrund entfernen“ drücken, dann kannst du nachbessern.'}</p></div>`,
    out: html`<div><${Seg} label="Format" v=${fmt} set=${setFmt} opts=${[['png', 'PNG'], ['webp', 'WebP'], ['jpg', 'JPG']]}/>
      ${fmt !== 'png' && html`<${Range} label="Qualität" v=${q} set=${setQ} min=${50} max=${100} unit=" %"/>`}
      <button class="btn sm full" type="button" disabled=${!done || busy} onClick=${exportIt}><${Icon} n="download"/>Speichern</button>
      <p class="hint">PNG und WebP behalten die Durchsichtigkeit, JPG nicht. Gespeichert wird in der Größe, in der das Foto bearbeitet wurde (höchstens ${MAXEDGE} Pixel an der langen Kante).</p></div>`
  };
  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work bgwork">${!src
      ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="image"/><strong>Foto wählen</strong><span>Tippen, einfügen oder hierher ziehen. Das Foto bleibt auf deinem Gerät.</span></button>`
      : html`<div class="bgpv ${painting ? 'draw' : ''} ${done && bgm === 'alpha' && !orig ? 'chk' : ''}" style=${'--ar:' + ar}><canvas ref=${cvRef} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}/></div>`}</div>
    <div>
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + Math.round(prog * 100) + '%'}/></div><p class="sum">${step} ${Math.round(prog * 100)} %</p>`}
      ${busy && prog < 0 && html`<p class="sum">${step} …</p>`}
      <div class="row2">
        <button class="ib" type="button" aria-label="Foto wählen" disabled=${busy} onClick=${() => fileRef.current.click()}><${Icon} n="plus"/></button>
        ${done && html`<button class="ib" type="button" aria-label="Original zeigen" aria-pressed=${orig} onPointerDown=${() => setOrig(true)} onPointerUp=${() => setOrig(false)} onPointerLeave=${() => setOrig(false)} onPointerCancel=${() => setOrig(false)} style=${orig ? 'background:var(--mint)' : ''}><${Icon} n="swap"/></button>`}
        ${busy ? html`<button class="btn alt" type="button" onClick=${() => { cancel.current = true; }}>Abbrechen</button>`
          : done ? html`<button class="btn" type="button" onClick=${exportIt}><${Icon} n="download"/>Speichern</button>`
          : html`<button class="btn" type="button" disabled=${!src} onClick=${run}><${Icon} n="sparkle"/>${needDl && src ? 'Modell laden (44 MB) und starten' : 'Hintergrund entfernen'}</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" accept="image/*" tabindex="-1" onChange=${e => { const f = e.target.files; take(f); e.target.value = ''; }}/>
    <input ref=${bgRef} class="sr" type="file" accept="image/*" tabindex="-1" onChange=${e => { const f = e.target.files[0]; e.target.value = ''; pickBg(f); }}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Hintergrund entfernen" current="hintergrund-entfernen.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${t => { setTab(t); say(''); }}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
