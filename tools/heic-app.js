/* HEIC zu JPG als App. Alles läuft im Browser (eigener libheif-Decoder aus tools/lib), nichts wird hochgeladen. */
import {dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Pick, Seg, Range, Swatch, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes as fmt, baseName as base, rd, wr, save} from './common.js';

const MKEY = 'sw-heic-mode', MAXFILES = 50, MAXBYTES = 60 * 1024 * 1024, PIXEL_BUDGET = 60e6, H = window.HEIC;
const PRESETS = {small: {q: 70, hint: 'Klein: Qualität 70 %, für E-Mail und Chats.'}, good: {q: 85, hint: 'Gut: Qualität 85 %, kaum sichtbarer Verlust.'}, best: {q: 95, hint: 'Beste: Qualität 95 %, möglichst wenig Verlust, dafür größere Dateien.'}};
const EXT = {'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp'};
const enc = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));

/* libheif wird erst beim ersten Bild geladen (rund 2 MB, aus unserem eigenen Ordner) */
let heifP = null;
function heif() {
  return heifP || (heifP = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = new URL('./lib/libheif-bundle.js', import.meta.url).href;
    s.onload = async () => { try { ok(await window.libheif()); } catch (e) { no(e); } }; s.onerror = () => no(new Error('Der HEIC-Decoder konnte nicht geladen werden.'));
    document.head.appendChild(s);
  }).catch(e => { heifP = null; throw e; }));
}
async function decode(file, bytes) {
  try { const b = await createImageBitmap(file); if (b.width > 0) return b; } catch (e) { /* der Browser kann HEIC nicht selbst, dann unser Decoder */ }
  const lib = await heif(), dec = new lib.HeifDecoder(); let imgs;
  try { imgs = dec.decode(bytes); } catch (e) { throw new Error('Diese Datei lässt sich nicht als HEIC lesen.'); }
  if (!imgs || !imgs.length) throw new Error('In dieser Datei wurde kein Bild gefunden.');
  const im = imgs[0], w = im.get_width(), h = im.get_height();
  if (!w || !h || w * h > 150e6) { imgs.forEach(i => i.free && i.free()); throw new Error('Das Bild ist zu groß für den Browser.'); }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d'), data = ctx.createImageData(w, h);
  await new Promise((ok, no) => im.display(data, r => r ? ok() : no(new Error('Das Bild konnte nicht entschlüsselt werden.'))));
  imgs.forEach(i => i.free && i.free());
  ctx.putImageData(data, 0, 0);
  return createImageBitmap(cv);
}

async function convert(it, s) {
  if (!it.bytes) it.bytes = new Uint8Array(await it.file.arrayBuffer());
  if (!it.bmp) it.bmp = await decode(it.file, it.bytes);
  const bmp = it.bmp, w = bmp.width, h = bmp.height; let k = s.max && Math.max(w, h) > s.max ? s.max / Math.max(w, h) : 1;
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  const ctx = cv.getContext('2d');
  if (s.type === 'image/jpeg') { ctx.fillStyle = s.bg; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  let blob = await enc(cv, s.type, s.type === 'image/png' ? undefined : s.q), note = '';
  if (!blob) throw new Error('Dieses Format wird von deinem Browser nicht unterstützt.');
  if (s.type === 'image/jpeg' && s.keep !== 'none') {
    if (it.exif === undefined) it.exif = H.extractExif(it.bytes);
    if (it.exif) {
      const t = H.prepareExif(it.exif, s.keep === 'nogps'), j = t && H.injectExif(new Uint8Array(await blob.arrayBuffer()), t);
      if (j) blob = new Blob([j], {type: 'image/jpeg'}); else note = 'Die Aufnahmedaten sind zu groß und wurden nicht übernommen.';
    } else note = 'Diese Datei enthält keine Aufnahmedaten.';
  }
  return {blob, w: cv.width, h: cv.height, note, hadGps: !!(it.exif && H.hasGps(it.exif)), name: base(it.file.name) + s.suf + (EXT[blob.type] || '.jpg')};
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [preset, setPreset] = useState('good');
  const [o, setO] = useState({fmt: 'jpeg', q: 85, max: 0, keep: 'none', suf: '', bg: '#ffffff'});
  const [, tick] = useState(0);
  const [selId, setSelId] = useState(null);
  const [tab, setTab] = useState('files');
  const [msg, say] = useToast();
  const [over, setOver] = useState(false);
  const items = useRef([]), gen = useRef(0), fileRef = useRef(), nextId = useRef(1);
  const [pvUrl, setPvUrl] = useState(null);
  const setOpt = k => v => setO(p => ({...p, [k]: v}));
  const s = adv ? {type: 'image/' + o.fmt, q: o.q / 100, max: +o.max, keep: o.keep, suf: o.suf, bg: o.bg} : {type: 'image/jpeg', q: PRESETS[preset].q / 100, max: 0, keep: 'none', suf: '', bg: '#ffffff'};
  const skey = JSON.stringify(s), sel = items.current.find(i => i.id === selId) || null;
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);

  async function process() {
    const my = ++gen.current; let done = 0; const todo = items.current.slice();
    for (const it of todo) {
      if (my !== gen.current) return;
      if (it.skey === skey && it.out) { done++; continue; }
      if (items.current.length > 0 && it === todo[0] && !it.out) say('Wandle um …', true);
      try { it.out = await convert(it, s); it.err = null; it.skey = skey; }
      catch (e) { it.out = null; it.err = (e && e.message) || 'Bild konnte nicht gelesen werden.'; it.skey = skey; }
      /* Speicher sparen: entschlüsselte Bilder nur begrenzt behalten */
      const live = items.current.filter(x => x.bmp); let px = live.reduce((a, x) => a + x.bmp.width * x.bmp.height, 0);
      for (const x of live) { if (px <= PIXEL_BUDGET) break; if (x === it && live.length === 1) break; if (x.id !== selId) { px -= x.bmp.width * x.bmp.height; if (x.bmp.close) x.bmp.close(); x.bmp = null; } }
      done++; if (my === gen.current) { tick(n => n + 1); if (done < todo.length) say('Umgewandelt: ' + done + ' von ' + todo.length + ' …', true); }
    }
    if (my === gen.current) { const bad = items.current.filter(i => i.err).length; say(bad ? bad + ' Datei(en) konnten nicht umgewandelt werden. Details stehen in der Liste.' : ''); }
  }
  useEffect(() => { if (!items.current.length) return; const t = setTimeout(process, 300); return () => clearTimeout(t); }, [skey]);

  function add(files) {
    files = Array.from(files); const msgs = [];
    const ok = f => /\.(heic|heif)$/i.test(f.name) || /^image\/(heic|heif)/.test(f.type);
    const list = files.filter(ok);
    if (!list.length) return say('Das ist keine HEIC-Datei. Wähle Fotos mit der Endung .heic oder .heif aus.');
    if (files.length - list.length) msgs.push((files.length - list.length) + ' Datei(en) übersprungen, keine HEIC-Dateien.');
    const first = !items.current.length; let added = null, full = false;
    list.forEach(f => {
      if (items.current.length >= MAXFILES) { full = true; return; }
      if (f.size > MAXBYTES) { msgs.push(f.name + ' ist größer als 60 MB und wurde übersprungen.'); return; }
      const it = {id: nextId.current++, file: f}; items.current.push(it); added = it;
    });
    if (full) msgs.push('Es sind höchstens ' + MAXFILES + ' Fotos gleichzeitig möglich.');
    if (added) { setSelId(added.id); if (first && !matchMedia('(min-width:900px)').matches) setTab(null); }
    say(msgs.join(' ')); tick(n => n + 1); process();
  }
  const addRef = useRef(); addRef.current = add;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {
      dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) addRef.current(e.dataTransfer.files); }
    };
    Object.entries(on).forEach(([k, f]) => window.addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => window.removeEventListener(k, f));
  }, []);

  const pvBlob = sel && sel.out ? sel.out.blob : null;
  useEffect(() => { if (!pvBlob) { setPvUrl(null); return; } const u = URL.createObjectURL(pvBlob); setPvUrl(u); return () => URL.revokeObjectURL(u); }, [pvBlob]);

  const closeBmp = i => { if (i.bmp && i.bmp.close) i.bmp.close(); i.bmp = null; };
  const clearAll = () => { gen.current++; items.current.forEach(closeBmp); items.current = []; setSelId(null); say(''); setTab('files'); tick(n => n + 1); };
  const remove = id => { const i = items.current.find(x => x.id === id); closeBmp(i); items.current = items.current.filter(x => x.id !== id); if (selId === id) setSelId(items.current.length ? items.current[0].id : null); tick(n => n + 1); };
  const uniq = () => { const used = {}; return items.current.filter(i => i.out).map(it => { let n = it.out.name, i = 1; while (used[n.toLowerCase()]) { i++; n = n.replace(/(\.[^.]+)$/, '-' + i + '$1'); } used[n.toLowerCase()] = 1; return {name: n, blob: it.out.blob}; }); };
  async function zip() {
    const files = []; for (const f of uniq()) files.push({name: f.name, data: new Uint8Array(await f.blob.arrayBuffer())});
    if (files.length) { save(ZipStore.makeZip(files), 'fotos-jpg.zip'); say(files.length + ' Fotos als ZIP erstellt.', true); }
  }
  async function each() { const fl = uniq(); for (const f of fl) { save(f.blob, f.name); await new Promise(r => setTimeout(r, 400)); } say(fl.length + ' Fotos gespeichert. Falls dein Browser nachfragt, erlaube mehrere Downloads.', true); }

  const list = items.current, many = list.length > 1, doneN = list.filter(i => i.out).length;
  const sum = (() => { let a = 0, b = 0; list.forEach(i => { if (i.out) { a += i.file.size; b += i.out.blob.size; } }); return {a, b}; })();
  const metaText = !sel ? '' : sel.err ? sel.err : sel.out ? sel.out.w + ' × ' + sel.out.h + ' px · HEIC ' + fmt(sel.file.size) + ' → ' + fmt(sel.out.blob.size) + (sel.out.note ? ' · ' + sel.out.note : '') : 'Wird umgewandelt …';
  const ext = (EXT[s.type] || '.jpg').slice(1).toUpperCase();

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="frame">
      ${sel && pvUrl ? html`<img src=${pvUrl} alt=${'Vorschau von ' + sel.file.name}/>`
        : sel && !sel.err ? html`<div class="empty"><${Icon} n="camera"/><strong>Wird umgewandelt …</strong><span>Das erste Foto braucht einen Moment, weil der Decoder geladen wird.</span></div>`
        : sel && sel.err ? html`<div class="empty"><${Icon} n="camera"/><strong>Nicht möglich</strong><span>${sel.err}</span></div>`
        : html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}>
            <${Icon} n="camera"/><strong>HEIC-Fotos auswählen</strong><span>${dv('Tippen', 'Klicken')} oder hierher ziehen. Die Fotos bleiben auf deinem Gerät.</span></button>`}
    </div>
    <div>
      <p class="meta">${metaText}</p>
      ${doneN > 1 && html`<p class="sum">Gesamt ${fmt(sum.a)} → ${fmt(sum.b)}</p>`}
      <div class=${many ? 'g2' : ''} style="margin-top:8px">
        <button class="btn ${many ? "" : "full"}" type="button" disabled=${!(sel && sel.out)} onClick=${() => sel && sel.out && save(sel.out.blob, sel.out.name)}><${Icon} n="download"/>${many ? 'Dieses Foto' : 'Als ' + ext + ' speichern'}</button>
        ${many && html`<button class="btn alt" type="button" disabled=${!doneN} onClick=${zip}><${Icon} n="stack"/>Alle als ZIP</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" multiple accept=".heic,.heif,image/heic,image/heif" tabindex="-1" onChange=${e => { if (e.target.files.length) add(e.target.files); e.target.value = ''; }}/>
  <//>`;

  const tabs = [{id: 'files', label: 'Fotos', icon: 'camera'}, {id: 'set', label: 'Qualität', icon: 'sliders'}];
  if (adv) tabs.push({id: 'more', label: 'Experte', icon: 'palette'});
  const panels = {
    files: html`<div>
      <div class="g2" style="margin-bottom:12px">
        <button class="btn sm" type="button" onClick=${() => fileRef.current.click()}>${list.length ? 'Weitere Fotos' : 'Fotos wählen'}</button>
        <button class="btn alt sm" type="button" disabled=${!list.length} onClick=${clearAll}>Alle entfernen</button></div>
      <ul class="files">${list.map(it => html`<li><button type="button" aria-current=${it.id === selId} onClick=${() => { setSelId(it.id); setTab(null); }} style="grid-template-columns:minmax(0,1fr) auto auto">
        <span><span class="nm">${it.file.name}</span><span class="sz">${it.err ? it.err : it.out ? fmt(it.file.size) + ' → ' + fmt(it.out.blob.size) : 'Wird umgewandelt …'}</span></span>
        <span class="sv">${it.out ? '✓' : it.err ? '!' : '…'}</span><span class="sv" role="button" aria-label=${it.file.name + ' entfernen'} onClick=${e => { e.stopPropagation(); remove(it.id); }} style="padding:6px">✕</span></button></li>`)}</ul>
      ${many && doneN > 1 && html`<button class="btn alt sm full" type="button" onClick=${each}>Alle einzeln speichern</button>`}
      ${!list.length && html`<p class="hint">iPhone-Fotos haben oft die Endung .heic. Hier machst du daraus normale JPG-Bilder, die überall funktionieren. Die Umwandlung passiert auf deinem Gerät, es wird nichts hochgeladen.</p>`}</div>`,
    set: html`<div>
      <${Seg} label="Qualität" v=${preset} set=${setPreset} opts=${[['small', 'Klein'], ['good', 'Gut'], ['best', 'Beste']]}/>
      <p class="hint">${adv ? 'Im Experten-Modus gelten die Werte unter „Experte“.' : PRESETS[preset].hint}</p>
      <p class="safe"><${Icon} n="shield"/><span>Beim Umwandeln fallen Aufnahmeort und Kameradaten weg. Das ist gut, wenn du Fotos weitergibst.</span></p></div>`,
    more: html`<div>
      <div class="g2"><${Pick} label="Format" v=${o.fmt} set=${setOpt('fmt')} opts=${[['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]}/>
      <${Pick} label="Längste Seite" v=${String(o.max)} set=${setOpt('max')} opts=${[['0', 'Original'], ['1280', '1280 px'], ['1920', '1920 px'], ['2560', '2560 px'], ['3840', '3840 px']]}/></div>
      <${Range} label="Qualität" v=${o.q} set=${setOpt('q')} min=${40} max=${100} unit=" %"/>
      <${Pick} label="Aufnahmedaten (nur JPG)" v=${o.keep} set=${setOpt('keep')} opts=${[['none', 'Alle entfernen'], ['nogps', 'Behalten, aber ohne Ort'], ['all', 'Alles behalten, auch den Ort']]}/>
      <${Text} label="Anhang am Namen" maxlength="20" v=${o.suf} set=${setOpt('suf')} autocomplete="off" placeholder="zum Beispiel -klein"/>
      <${Swatch} label="Hintergrund bei Transparenz (JPG)" v=${o.bg} set=${setOpt('bg')} presets=${['#ffffff', '#000000', '#f8f5ef']}/>
      <p class="hint">Zu den Aufnahmedaten zählen Datum, Kameramodell und Einstellungen. „Ort“ meint die GPS-Angaben. Bei „Alles behalten“ steht der Aufnahmeort im Foto.</p></div>`
  };
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (tab === 'more') setTab('set'); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="HEIC zu JPG" current="heic-zu-jpg.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab} dirty=${items.current.length > 0}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
