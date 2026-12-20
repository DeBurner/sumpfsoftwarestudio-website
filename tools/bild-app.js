/* Bild-Kompressor als App. Alles läuft im Browser, nichts wird hochgeladen. */
import {DocView, dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Pick, Seg, Range, Swatch, useToast, register} from '../assets/app/app.js';

const MKEY = 'sw-img-mode', MAXFILES = 50, MAXBYTES = 40 * 1024 * 1024;
const PRESETS = {
  strong: {q: 60, max: 1600, hint: 'Sehr klein, für E-Mail und Chats: höchstens 1600 Pixel, Qualität 60 %.'},
  balanced: {q: 80, max: 2560, hint: 'Guter Mittelweg: höchstens 2560 Pixel, Qualität 80 %, kaum sichtbarer Verlust.'},
  best: {q: 92, max: 0, hint: 'Möglichst wenig Verlust: Pixelgröße bleibt, Qualität 92 %.'}
};
const RATIOS = {'1:1': 1, '4:3': 4 / 3, '3:4': 3 / 4, '3:2': 3 / 2, '2:3': 2 / 3, '16:9': 16 / 9, '9:16': 9 / 16, '4:5': 4 / 5, '5:4': 5 / 4};
const ED0 = {rot: 0, flip: false, ratio: 'orig', zoom: 100, px: 50, py: 50, mark: '', mpos: 'br', mcolor: 'white', mop: 70};
const EXT = {'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/png': '.png'};
const fmt = b => b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(2).replace('.', ',') + ' MB';
const pct = (a, b) => Math.max(0, Math.round((1 - b / a) * 100));
const base = n => n.replace(/\.[^.]+$/, '');
const enc = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));
const rd = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

async function hasAlpha(item) {
  if (item.alpha !== undefined) return item.alpha;
  const bmp = item.bmp, k = Math.min(1, 512 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let a = false;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { a = true; break; }
  return item.alpha = a;
}

/* Drehen, Spiegeln und Zuschneiden. Gibt das Bild (oder eine bearbeitete Fläche) und seine Größe zurück. */
function source(bmp, ed) {
  if (!ed.rot && !ed.flip && ed.ratio === 'orig' && ed.zoom <= 100) return {img: bmp, w: bmp.width, h: bmp.height, edited: false};
  const bw = bmp.width, bh = bmp.height, odd = ed.rot % 2 === 1, rw = odd ? bh : bw, rh = odd ? bw : bh, r = RATIOS[ed.ratio];
  let cw = rw, ch = rh; if (r) { if (rw / rh > r) cw = rh * r; else ch = rw / r; }
  cw /= ed.zoom / 100; ch /= ed.zoom / 100;
  const cx = (rw - cw) * ed.px / 100, cy = (rh - ch) * ed.py / 100, cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(cw)); cv.height = Math.max(1, Math.round(ch));
  const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.translate(-cx, -cy);
  if (ed.flip) { x.translate(rw, 0); x.scale(-1, 1); }
  if (ed.rot === 1) { x.translate(bh, 0); x.rotate(Math.PI / 2); } else if (ed.rot === 2) { x.translate(bw, bh); x.rotate(Math.PI); } else if (ed.rot === 3) { x.translate(0, bw); x.rotate(-Math.PI / 2); }
  x.drawImage(bmp, 0, 0);
  return {img: cv, w: cv.width, h: cv.height, edited: true};
}
function stampText(ctx, w, h, ed) {
  const size = Math.max(12, Math.round(Math.min(w, h * 1.4) * 0.05)), white = ed.mcolor === 'white';
  ctx.save(); ctx.globalAlpha = Math.min(1, ed.mop / 100); ctx.font = '600 ' + size + 'px "Instrument Sans", system-ui, sans-serif';
  ctx.fillStyle = white ? '#fff' : '#111'; ctx.shadowColor = white ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.5)'; ctx.shadowBlur = size * 0.2;
  if (ed.mpos === 'mid') { ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 7); ctx.font = '700 ' + Math.round(size * 2) + 'px "Instrument Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ed.mark, 0, 0); }
  else { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(ed.mark, w - size, h - size * 0.7); }
  ctx.restore();
}

async function run(item, s) {
  const src = source(item.bmp, s.ed), bmp = src.img, w = src.w, h = src.h, marked = !!s.ed.mark.trim(); let k = 1;
  if (s.max && Math.max(w, h) > s.max) k = s.max / Math.max(w, h);
  let type = s.fmt === 'auto' ? null : 'image/' + s.fmt;
  if (!type) {
    const o = item.file.type;
    if (o === 'image/jpeg' || o === 'image/webp') type = o;
    else if (o === 'image/png') type = (await hasAlpha(item)) ? 'image/webp' : 'image/jpeg';
    else type = 'image/jpeg';
  }
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  const draw = scale => {
    cv.width = Math.max(1, Math.round(w * scale)); cv.height = Math.max(1, Math.round(h * scale));
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (type === 'image/jpeg') { ctx.fillStyle = s.bg; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    if (marked) stampText(ctx, cv.width, cv.height, s.ed);
  };
  let blob, tries = 0;
  draw(k);
  if (s.kb && type !== 'image/png') {
    const target = s.kb * 1024;
    while (true) {
      let lo = 0.2, hi = Math.min(0.95, Math.max(s.q, 0.5)), best = null;
      for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, b = await enc(cv, type, m); if (b.size <= target) { best = b; lo = m; } else hi = m; }
      if (!best) { const b2 = await enc(cv, type, 0.2); if (b2.size <= target) best = b2; }
      if (best) { blob = best; break; }
      if (++tries > 8 || Math.min(cv.width, cv.height) < 80) { blob = await enc(cv, type, 0.2); break; }
      k *= 0.85; draw(k);
    }
  } else blob = await enc(cv, type, type === 'image/png' ? undefined : s.q);
  if (!blob) throw new Error('Dieses Format wird von deinem Browser nicht unterstützt.');
  let out = {blob, w: cv.width, h: cv.height, type: blob.type || type, name: base(item.file.name) + s.suf + (EXT[blob.type || type] || '.jpg'), same: false};
  if (!s.kb && s.fmt === 'auto' && !src.edited && !marked && blob.size >= item.file.size && cv.width === w && cv.height === h)
    out = {blob: item.file, w, h, type: item.file.type, name: item.file.name, same: true};
  return out;
}

function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [preset, setPreset] = useState('balanced');
  const [ed, setEd] = useState(ED0);
  const [o, setO] = useState({fmt: 'auto', q: 80, max: 2560, kb: '', suf: '-klein', bg: '#ffffff'});
  const [, tick] = useState(0);
  const [selId, setSelId] = useState(null);
  const [view, setView] = useState('out');
  const [tab, setTab] = useState('files');
  const [msg, say] = useToast();
  const [over, setOver] = useState(false);
  const items = useRef([]), gen = useRef(0), fileRef = useRef(), pv = useRef(null), nextId = useRef(1);
  const [pvUrl, setPvUrl] = useState(null), [zoom, setZoom] = useState(1);
  useEffect(() => { setZoom(1); }, [pvUrl]);
  const setOpt = k => v => setO(p => ({...p, [k]: v}));

  const edit = k => v => setEd(p => ({...p, [k]: v}));
  const edited = JSON.stringify(ed) !== JSON.stringify(ED0);
  const sfx = e => e ? '-bearbeitet' : '-klein';
  const s = adv ? {fmt: o.fmt, q: o.q / 100, max: +o.max, kb: +o.kb || 0, suf: o.suf, bg: o.bg, ed} : {fmt: 'auto', q: PRESETS[preset].q / 100, max: PRESETS[preset].max, kb: 0, suf: edited ? '-bearbeitet' : '-klein', bg: '#ffffff', ed};
  const skey = JSON.stringify(s);
  const sel = items.current.find(i => i.id === selId) || null;

  useEffect(() => { try { localStorage.setItem(MKEY, adv ? 'advanced' : 'simple'); } catch (e) {} }, [adv]);

  async function process() {
    const my = ++gen.current; let done = 0;
    for (const it of items.current) {
      if (my !== gen.current) return;
      try { if (!it.bmp) it.bmp = await createImageBitmap(it.file); it.out = await run(it, s); it.err = null; }
      catch (e) { it.out = null; it.err = (e && e.message) || 'Bild konnte nicht gelesen werden.'; }
      done++;
      if (my === gen.current) { tick(n => n + 1); if (done < items.current.length) say('Verarbeite ' + done + ' von ' + items.current.length + ' …', true); }
    }
    if (my === gen.current) say('');
  }
  useEffect(() => { if (!items.current.length) return; const t = setTimeout(process, 250); return () => clearTimeout(t); }, [skey]);

  function add(files) {
    files = Array.from(files);
    const list = files.filter(f => /^image\/(jpeg|png|webp|avif|bmp)$/.test(f.type)), msgs = [];
    if (!list.length) return say('Diese Datei ist kein unterstütztes Bild (JPG, PNG, WebP, AVIF oder BMP).');
    if (files.length - list.length) msgs.push((files.length - list.length) + ' Datei(en) übersprungen, kein unterstütztes Bildformat.');
    const first = !items.current.length; let added = null, full = false;
    list.forEach(f => {
      if (items.current.length >= MAXFILES) { full = true; return; }
      if (f.size > MAXBYTES) { msgs.push(f.name + ' ist größer als 40 MB und wurde übersprungen.'); return; }
      const it = {id: nextId.current++, file: f, thumb: URL.createObjectURL(f)}; items.current.push(it); added = it;
    });
    if (full) msgs.push('Es sind höchstens ' + MAXFILES + ' Bilder gleichzeitig möglich.');
    if (added) { setSelId(added.id); setView('out'); if (first) setTab(null); }
    say(msgs.join(' ')); tick(n => n + 1); process();
  }
  const addRef = useRef(); addRef.current = add;

  useEffect(() => {
    let depth = 0;
    const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {
      dragenter: e => { if (has(e)) { depth++; setOver(true); } },
      dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) addRef.current(e.dataTransfer.files); },
      paste: e => {
        const fs = []; Array.from((e.clipboardData && e.clipboardData.items) || []).forEach(it => { if (it.kind === 'file') { const f = it.getAsFile(); if (f && /^image\//.test(f.type)) fs.push(f); } });
        if (fs.length) { e.preventDefault(); addRef.current(fs.map((f, i) => f.name && f.name !== 'image.png' ? f : new File([f], 'einfuegen-' + (i + 1) + (f.type === 'image/jpeg' ? '.jpg' : '.png'), {type: f.type}))); }
      }
    };
    Object.entries(on).forEach(([k, f]) => window.addEventListener(k, f));
    return () => Object.entries(on).forEach(([k, f]) => window.removeEventListener(k, f));
  }, []);

  /* Vorschau-URL */
  const pvBlob = sel ? ((view === 'out' && sel.out) ? sel.out.blob : sel.file) : null;
  useEffect(() => {
    if (!pvBlob) { setPvUrl(null); return; }
    const u = URL.createObjectURL(pvBlob); setPvUrl(u); return () => URL.revokeObjectURL(u);
  }, [pvBlob]);

  const clearAll = () => { gen.current++; items.current.forEach(i => { URL.revokeObjectURL(i.thumb); if (i.bmp && i.bmp.close) i.bmp.close(); }); items.current = []; setSelId(null); say(''); setTab('files'); tick(n => n + 1); };
  const remove = id => { const i = items.current.find(x => x.id === id); URL.revokeObjectURL(i.thumb); items.current = items.current.filter(x => x.id !== id); if (selId === id) setSelId(items.current.length ? items.current[0].id : null); tick(n => n + 1); };

  const total = (() => { let a = 0, b = 0, n = 0; items.current.forEach(i => { if (i.out) { a += i.file.size; b += i.out.blob.size; n++; } }); return n ? {a, b, n} : null; })();
  async function zip() {
    const used = {}, files = [];
    for (const it of items.current) {
      if (!it.out) continue;
      let n = it.out.name, i = 1; while (used[n.toLowerCase()]) { i++; n = n.replace(/(\.[^.]+)$/, '-' + i + '$1'); }
      used[n.toLowerCase()] = 1; files.push({name: n, data: new Uint8Array(await it.out.blob.arrayBuffer())});
    }
    if (files.length) { save(ZipStore.makeZip(files), 'bilder-klein.zip'); say(files.length + ' Bilder als ZIP erstellt.', true); }
  }

  const many = items.current.length > 1;
  const metaText = !sel ? '' : sel.err ? sel.err : sel.out
    ? (sel.bmp ? sel.bmp.width + ' × ' + sel.bmp.height + ' → ' : '') + sel.out.w + ' × ' + sel.out.h + ' px · ' + fmt(sel.file.size) + ' → ' + fmt(sel.out.blob.size) + (sel.out.same ? ' · schon klein genug' : ' · −' + pct(sel.file.size, sel.out.blob.size) + ' %')
    : 'Wird verarbeitet …';

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <${DocView} cls="bwork" zoom=${zoom} setZoom=${setZoom} bar=${!!(sel && pvUrl)}
      after=${sel && pvUrl && sel.out && !sel.out.same ? html`<div class="ov"><${Seg} label="Ansicht" v=${view} set=${setView} opts=${[['out', 'Komprimiert'], ['orig', 'Original']]}/></div>` : null}>
      ${sel && pvUrl ? html`<img class="bimg" src=${pvUrl} alt=${'Vorschau von ' + sel.file.name} onLoad=${e => e.target.style.setProperty('--ar', e.target.naturalWidth / e.target.naturalHeight)}/>`
        : html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}>
            <${Icon} n="image"/><strong>Bilder auswählen</strong><span>${dv('Tippen', 'Klicken')}, hierher ziehen oder mit Strg+V einfügen. JPG, PNG, WebP, AVIF, BMP</span></button>`}
    <//>
    <div>
      <p class="meta">${metaText}</p>
      ${total && many && html`<p class="sum">Gesamt ${fmt(total.a)} → ${fmt(total.b)} (−${pct(total.a, total.b)} %)</p>`}
      <div class=${many ? 'g2' : ''} style="margin-top:8px">
        <button class="btn" type="button" disabled=${!(sel && sel.out)} onClick=${() => sel && sel.out && save(sel.out.blob, sel.out.name)}><${Icon} n="download"/>${many ? 'Dieses Bild' : 'Bild speichern'}</button>
        ${many && html`<button class="btn alt" type="button" disabled=${!total} onClick=${zip}><${Icon} n="stack"/>Alle als ZIP</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif,image/bmp" tabindex="-1"
      onChange=${e => { if (e.target.files.length) add(e.target.files); e.target.value = ''; }}/>
  <//>`;

  const tabs = adv
    ? [{id: 'files', label: 'Bilder', icon: 'image'}, {id: 'edit', label: 'Ändern', icon: 'refresh'}, {id: 'set', label: 'Stärke', icon: 'sliders'}, {id: 'more', label: 'Experte', icon: 'palette'}]
    : [{id: 'files', label: 'Bilder', icon: 'image'}, {id: 'edit', label: 'Ändern', icon: 'refresh'}, {id: 'set', label: 'Stärke', icon: 'sliders'}];

  const panels = {
    files: html`<div>
      <div class="g2" style="margin-bottom:12px">
        <button class="btn sm" type="button" onClick=${() => fileRef.current.click()}>${items.current.length ? 'Weitere Bilder' : 'Bilder wählen'}</button>
        <button class="btn alt sm" type="button" disabled=${!items.current.length} onClick=${clearAll}>Alle entfernen</button>
      </div>
      <ul class="files">${items.current.map(it => html`<li><button type="button" aria-current=${it.id === selId} onClick=${() => { setSelId(it.id); setView('out'); }} style="grid-template-columns:44px minmax(0,1fr) auto auto">
        <img src=${it.thumb} alt=""/><span><span class="nm">${it.file.name}</span><span class="sz">${it.err ? 'Fehler' : it.out ? fmt(it.file.size) + ' → ' + fmt(it.out.blob.size) : 'Wird verarbeitet …'}</span></span>
        <span class="sv">${it.out ? (it.out.same ? '=' : '−' + pct(it.file.size, it.out.blob.size) + ' %') : ''}</span><span class="sv" role="button" aria-label=${it.file.name + ' entfernen'} onClick=${e => { e.stopPropagation(); remove(it.id); }} style="padding:6px">✕</span></button></li>`)}</ul>
      ${!items.current.length && html`<p class="hint">Noch keine Bilder. Deine Bilder bleiben auf deinem Gerät, beim Verkleinern fallen versteckte Angaben wie Aufnahmeort und Kameradaten weg.</p>`}</div>`,
    edit: html`<div>
      <div class="g3" style="margin-bottom:12px;white-space:nowrap"><button class="btn alt sm" type="button" style="padding-inline:6px" aria-label="Nach links drehen" onClick=${() => setEd(p => ({...p, rot: (p.rot + 3) % 4}))}>↶ Links</button>
        <button class="btn alt sm" type="button" style="padding-inline:6px" aria-label="Nach rechts drehen" onClick=${() => setEd(p => ({...p, rot: (p.rot + 1) % 4}))}>↷ Rechts</button>
        <button class="btn alt sm" type="button" aria-pressed=${ed.flip} onClick=${() => setEd(p => ({...p, flip: !p.flip}))} style=${'padding-inline:6px;' + (ed.flip ? 'background:var(--moss-d);color:#fff' : '')}>Spiegeln</button></div>
      <${Pick} label="Zuschneiden auf" v=${ed.ratio} set=${edit('ratio')} opts=${[['orig', 'Nicht zuschneiden'], ['1:1', 'Quadrat 1:1'], ['4:3', 'Quer 4:3'], ['3:4', 'Hoch 3:4'], ['3:2', 'Quer 3:2'], ['2:3', 'Hoch 2:3'], ['16:9', 'Quer 16:9'], ['9:16', 'Hoch 9:16'], ['5:4', 'Quer 5:4'], ['4:5', 'Hoch 4:5 (Instagram)']]}/>
      ${(ed.ratio !== 'orig' || ed.zoom > 100) && html`<${Range} label="Ausschnitt vergrößern" v=${ed.zoom} set=${edit('zoom')} min=${100} max=${300} unit=" %"/>
        <${Range} label="Ausschnitt nach rechts" v=${ed.px} set=${edit('px')} min=${0} max=${100} unit=" %"/><${Range} label="Ausschnitt nach unten" v=${ed.py} set=${edit('py')} min=${0} max=${100} unit=" %"/>`}
      <${Text} label="Text ins Bild (zum Beispiel ein Name)" v=${ed.mark} set=${edit('mark')} maxlength="60" autocomplete="off" placeholder="leer = kein Text"/>
      ${ed.mark.trim() && html`<div class="g2"><${Seg} label="Stelle" v=${ed.mpos} set=${edit('mpos')} opts=${[['br', 'Unten rechts'], ['mid', 'Schräg Mitte']]}/><${Seg} label="Farbe" v=${ed.mcolor} set=${edit('mcolor')} opts=${[['white', 'Weiß'], ['black', 'Schwarz']]}/></div>
        ${adv && html`<${Range} label="Deckkraft" v=${ed.mop} set=${edit('mop')} min=${20} max=${100} unit=" %"/>`}`}
      <button class="btn alt sm full" type="button" disabled=${!edited} onClick=${() => setEd(ED0)}>Zurücksetzen</button>
      <p class="hint">Gilt für alle Bilder in der Liste. Die Vorschau zeigt das gewählte Bild. Gespeichert wird immer eine neue Datei.</p></div>`,
    set: html`<div>
      <${Seg} label="Wie stark?" v=${preset} set=${setPreset} opts=${[['strong', 'Klein'], ['balanced', 'Ausgewogen'], ['best', 'Beste Qualität']]}/>
      <p class="hint">${adv ? 'Im Experten-Modus gelten die Werte unter „Experte“.' : PRESETS[preset].hint}</p>
      <p class="safe"><${Icon} n="shield"/><span>Deine Bilder bleiben auf deinem Gerät und werden nicht hochgeladen.</span></p></div>`,
    more: html`<div>
      <div class="g2"><${Pick} label="Format" v=${o.fmt} set=${setOpt('fmt')} opts=${[['auto', 'Automatisch'], ['jpeg', 'JPG'], ['webp', 'WebP'], ['png', 'PNG']]}/>
      <${Pick} label="Längste Seite" v=${String(o.max)} set=${setOpt('max')} opts=${[['0', 'Original'], ['800', '800 px'], ['1280', '1280 px'], ['1600', '1600 px'], ['1920', '1920 px'], ['2560', '2560 px'], ['3840', '3840 px']]}/></div>
      <${Range} label="Qualität" v=${o.q} set=${setOpt('q')} min=${30} max=${100} unit=" %"/>
      <div class="g2"><${Text} label="Zielgröße in KB" type="number" inputmode="numeric" min="10" max="20000" step="10" v=${o.kb} set=${setOpt('kb')} placeholder="optional"/>
      <${Text} label="Anhang am Namen" maxlength="20" v=${o.suf} set=${setOpt('suf')} autocomplete="off"/></div>
      <${Swatch} label="Hintergrund (Transparenz → JPG)" v=${o.bg} set=${setOpt('bg')} presets=${['#ffffff', '#000000', '#f8f5ef']}/>
      <p class="hint">Mit Zielgröße sucht der Kompressor selbst die beste Qualität darunter. PNG ist verlustfrei, hier hilft nur kleinere Pixelgröße oder ein anderes Format.</p></div>`
  };

  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (tab === 'more') setTab('set'); }}
    style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Bild-Kompressor" current="bild-kompressor.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab} dirty=${items.current.length > 0}/>`;
}
const Fragment = ({children}) => children;
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
