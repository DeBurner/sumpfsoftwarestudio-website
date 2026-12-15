/* QR-Code-Generator als App. Rechenkern: qr-core.js (window.QR), ZIP: zip-store.js. Alles läuft im Browser. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Text, Area, Pick, Seg, Swatch, Range, Toggle, useToast, register} from '../assets/app/app.js';

const TYPES = [
  ['text','Text','link'], ['tel','Telefon','phone'], ['mail','E-Mail','mail'], ['wifi','WLAN','wifi'], ['vcard','Kontakt','card'], ['event','Termin','cal']
];
const SIMPLE_TYPES = ['text','tel','mail','wifi'];
const HINTS = {
  text:'Ein Link oder beliebiger Text.', tel:'Beim Scannen startet das Handy den Anruf.', mail:'Beim Scannen öffnet sich eine vorbereitete E-Mail.',
  wifi:'Gäste scannen und sind sofort verbunden.', vcard:'Beim Scannen kann das Handy den Kontakt speichern.', event:'Beim Scannen kann das Handy den Termin eintragen.'
};
const F0 = {text:'https://', tel:'', mail:'', sub:'', body:'', ssid:'', pw:'', sec:'WPA', hidden:'false', vn:'', vl:'', vo:'', vt:'', vm:'', vu:'', et:'', es:'', ee:'', el:''};
const O0 = {fg:'#000000', bg:'#ffffff', style:'square', size:512, ec:'M', cap:'', logoFrac:20};
const HKEY = 'sw-qr-history', MKEY = 'sw-qr-mode', OKEY = 'sw-qr-opts';
const NOSAVE = ['pw'];

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

const esc = s => s.replace(/([\\;,:"])/g, '\\$1');
const ics = s => s.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
const vc = s => s.replace(/([\\,;])/g, '\\$1');
const dt = v => v ? v.replace(/[-:]/g, '') + (v.length === 16 ? '00' : '') : '';
const lum = h => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };

function content(t, f) {
  if (t === 'text') return f.text;
  if (t === 'tel') { const n = f.tel.replace(/[^\d+]/g, ''); return n ? 'tel:' + n : ''; }
  if (t === 'mail') {
    const a = f.mail.trim(); if (!a) return '';
    const q = []; if (f.sub) q.push('subject=' + encodeURIComponent(f.sub)); if (f.body) q.push('body=' + encodeURIComponent(f.body));
    return 'mailto:' + a + (q.length ? '?' + q.join('&') : '');
  }
  if (t === 'wifi') {
    if (!f.ssid) return '';
    return 'WIFI:T:' + f.sec + ';S:' + esc(f.ssid) + ';' + (f.sec === 'nopass' ? '' : 'P:' + esc(f.pw) + ';') + 'H:' + f.hidden + ';;';
  }
  if (t === 'vcard') {
    const fn = f.vn.trim(), ln = f.vl.trim(), org = f.vo.trim();
    if (!fn && !ln && !org) return '';
    const L = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vc(ln) + ';' + vc(fn) + ';;;', 'FN:' + vc((fn + ' ' + ln).trim() || org)];
    if (org) L.push('ORG:' + vc(org)); if (f.vt.trim()) L.push('TEL:' + f.vt.trim()); if (f.vm.trim()) L.push('EMAIL:' + f.vm.trim());
    if (f.vu.trim() && f.vu.trim() !== 'https://') L.push('URL:' + f.vu.trim());
    L.push('END:VCARD'); return L.join('\n');
  }
  const title = f.et.trim(), st = dt(f.es);
  if (!title || !st) return '';
  const E = ['BEGIN:VEVENT', 'SUMMARY:' + ics(title), 'DTSTART:' + st];
  if (f.ee) E.push('DTEND:' + dt(f.ee)); if (f.el.trim()) E.push('LOCATION:' + ics(f.el.trim()));
  E.push('END:VEVENT'); return E.join('\n');
}

function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const slug = (s, i) => { const t = s.toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30); return String(i + 1).padStart(3, '0') + (t ? '-' + t : '') + '.png'; };
const toBlob = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));

function Content({type, setType, adv, f, set}) {
  const types = TYPES.filter(t => adv || SIMPLE_TYPES.includes(t[0]));
  const u = k => v => set(k, v);
  return html`<div>
    <div class="types" role="group" aria-label="Art des Inhalts">
      ${types.map(([id, label, ic]) => html`<button type="button" aria-pressed=${type === id} onClick=${() => setType(id)}><${Icon} n=${ic}/><span>${label}</span></button>`)}
    </div>
    <p class="hint">${HINTS[type]}</p>
    ${type === 'text' && html`<${Area} label="Text oder Link" v=${f.text} set=${u('text')} placeholder="https://beispiel.de"/>`}
    ${type === 'tel' && html`<${Text} label="Telefonnummer" type="tel" inputmode="tel" v=${f.tel} set=${u('tel')} placeholder="+49 170 1234567"/>`}
    ${type === 'mail' && html`<${Text} label="E-Mail-Adresse" type="email" inputmode="email" v=${f.mail} set=${u('mail')} placeholder="name@beispiel.de"/>
      <${Text} label="Betreff (optional)" v=${f.sub} set=${u('sub')}/><${Area} label="Nachricht (optional)" v=${f.body} set=${u('body')}/>`}
    ${type === 'wifi' && html`<${Text} label="Netzwerkname (SSID)" v=${f.ssid} set=${u('ssid')} autocomplete="off"/>
      <${Text} label="Passwort" type="password" v=${f.pw} set=${u('pw')} autocomplete="off"/>
      <div class="g2"><${Pick} label="Verschlüsselung" v=${f.sec} set=${u('sec')} opts=${[['WPA', 'WPA/WPA2/3'], ['WEP', 'WEP'], ['nopass', 'Offen']]}/>
      <${Pick} label="Versteckt?" v=${f.hidden} set=${u('hidden')} opts=${[['false', 'Nein'], ['true', 'Ja']]}/></div>`}
    ${type === 'vcard' && html`<div class="g2"><${Text} label="Vorname" v=${f.vn} set=${u('vn')} autocomplete="off"/><${Text} label="Nachname" v=${f.vl} set=${u('vl')} autocomplete="off"/></div>
      <${Text} label="Firma (optional)" v=${f.vo} set=${u('vo')}/>
      <div class="g2"><${Text} label="Telefon" type="tel" v=${f.vt} set=${u('vt')}/><${Text} label="E-Mail" type="email" v=${f.vm} set=${u('vm')}/></div>
      <${Text} label="Webseite" type="url" v=${f.vu} set=${u('vu')} placeholder="https://"/>`}
    ${type === 'event' && html`<${Text} label="Titel" v=${f.et} set=${u('et')}/>
      <div class="g2"><${Text} label="Beginn" type="datetime-local" v=${f.es} set=${u('es')}/><${Text} label="Ende (optional)" type="datetime-local" v=${f.ee} set=${u('ee')}/></div>
      <${Text} label="Ort (optional)" v=${f.el} set=${u('el')}/>`}
    ${!adv && html`<p class="safe"><${Icon} n="shield"/><span>Deine Eingaben bleiben in diesem Browser und werden nirgends hochgeladen.</span></p>`}
  </div>`;
}

function App() {
  const [adv, setAdv] = useState(() => store.get(MKEY, 'simple') === 'advanced');
  const [type, setTypeRaw] = useState('text');
  const [f, setF] = useState(F0);
  const [o, setO] = useState(() => ({...O0, ...store.get(OKEY, {})}));
  const [logo, setLogo] = useState(null);
  const [tab, setTab] = useState('content');
  const [msg, say] = useToast();
  const setMsg = ({t, ok}) => say(t, ok);
  const [meta, setMeta] = useState('');
  const [valid, setValid] = useState(false);
  const [hist, setHist] = useState(() => store.get(HKEY, []));
  const [batch, setBatch] = useState('');
  const [batchCap, setBatchCap] = useState(false);
  const [busy, setBusy] = useState(false);
  const cv = useRef(), qrRef = useRef(), fileRef = useRef();

  const setField = (k, v) => setF(p => ({...p, [k]: v}));
  const setOpt = k => v => setO(p => ({...p, [k]: v}));
  const t = adv || SIMPLE_TYPES.includes(type) ? type : 'text';
  const setType = x => setTypeRaw(x);
  const text = content(t, f);
  /* Einfach-Modus: immer Standardwerte, der Rest bleibt gespeichert */
  const eff = adv ? {...o, ec: logo ? 'H' : o.ec, logo: logo ? {img: logo.img, href: logo.href, frac: o.logoFrac / 100} : null} : {...O0, size: 512, logo: null};

  useEffect(() => { store.set(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  useEffect(() => { store.set(OKEY, o); }, [o]);

  useEffect(() => {
    const c = cv.current; let warn = '';
    qrRef.current = null; setMeta(''); setValid(false);
    if (!text || text === 'https://') {
      const x = c.getContext('2d'); c.width = c.height = 256; x.fillStyle = '#f3f0e6'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#8a8a7c'; x.font = '15px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText('Gib einen Inhalt ein', 128, 132);
      setMsg({t: '', ok: false}); return;
    }
    try { qrRef.current = QR.encode(text, eff.ec); } catch (e) { setMsg({t: e.message, ok: false}); return; }
    QR.toCanvas(qrRef.current, c, eff.size, {fg: eff.fg, bg: eff.bg, caption: adv ? eff.cap : '', style: eff.style, logo: eff.logo});
    setMeta(c.width + ' × ' + c.height + ' px · ' + qrRef.current.size + ' × ' + qrRef.current.size + ' Module');
    const l1 = lum(eff.fg), l2 = lum(eff.bg), ratio = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
    if (ratio < 3 || l1 > l2) warn = 'Achtung: Der Kontrast ist niedrig oder invertiert, manche Scanner lesen den Code dann nicht.';
    setMsg({t: warn, ok: false}); setValid(true);
  }, [text, adv, o, logo]);

  function addHist() {
    if (!text || text === 'https://') return;
    const ff = {}; Object.keys(f).forEach(k => { if (!NOSAVE.includes(k)) ff[k] = f[k]; });
    const label = text.replace(/^BEGIN:V\w+\n/, '').replace(/\n/g, ' · ').slice(0, 60);
    const h = [{t, f: ff, label, ts: Date.now()}, ...hist.filter(e => e.label !== label || e.t !== t)].slice(0, 8);
    setHist(h); store.set(HKEY, h);
  }
  const download = async kind => {
    if (!qrRef.current) return;
    if (kind === 'svg') save(new Blob([QR.toSvg(qrRef.current, {fg: eff.fg, bg: eff.bg, caption: adv ? eff.cap : '', style: eff.style, logo: eff.logo})], {type: 'image/svg+xml'}), 'qr-code.svg');
    else save(await toBlob(cv.current, kind === 'jpg' ? 'image/jpeg' : 'image/png', .95), 'qr-code.' + kind);
    addHist();
  };
  const canShare = !!(navigator.canShare && navigator.share);
  const share = async () => {
    try {
      const file = new File([await toBlob(cv.current, 'image/png')], 'qr-code.png', {type: 'image/png'});
      if (navigator.canShare({files: [file]})) { await navigator.share({files: [file]}); addHist(); }
    } catch (e) {}
  };

  function pickLogo(e) {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setMsg({t: 'Das Logo ist größer als 3 MB. Bitte ein kleineres Bild wählen.', ok: false}); e.target.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => { const im = new Image(); im.onload = () => setLogo({img: im, href: rd.result, name: file.name}); im.onerror = () => setMsg({t: 'Dieses Bild konnte nicht gelesen werden.', ok: false}); im.src = rd.result; };
    rd.readAsDataURL(file);
  }
  async function runBatch() {
    const lines = batch.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!lines.length) return setMsg({t: 'Trag zuerst mindestens eine Zeile ein.', ok: false});
    if (lines.length > 100) return setMsg({t: 'Es sind höchstens 100 Zeilen möglich.', ok: false});
    setBusy(true);
    try {
      const files = [], c = document.createElement('canvas');
      for (let i = 0; i < lines.length; i++) {
        const q = QR.encode(lines[i], eff.ec);
        QR.toCanvas(q, c, eff.size, {fg: eff.fg, bg: eff.bg, style: eff.style, logo: eff.logo, caption: batchCap ? lines[i] : eff.cap});
        files.push({name: slug(lines[i], i), data: new Uint8Array(await (await toBlob(c, 'image/png')).arrayBuffer())});
      }
      save(ZipStore.makeZip(files), 'qr-codes.zip');
      setMsg({t: lines.length + ' QR-Codes als ZIP erstellt.', ok: true});
    } catch (e) { setMsg({t: e.message || 'Das hat nicht geklappt.', ok: false}); }
    setBusy(false);
  }
  const loadHist = e => { setF(p => ({...p, ...e.f})); setTypeRaw(e.t); setTab('content'); };
  const clearHist = () => { setHist([]); store.set(HKEY, []); setMsg({t: 'Verlauf gelöscht.', ok: true}); };
  const jsonRef = useRef();
  const backup = () => save(new Blob([JSON.stringify({sumpfsoftware: 'qr', version: 1, options: o, history: hist}, null, 2)], {type: 'application/json'}), 'qr-code-daten.json');
  function restore(e) {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    file.text().then(t => {
      const d = JSON.parse(t); if (!d || d.sumpfsoftware !== 'qr') throw 0;
      const x = d.options || {}, n = {...O0};
      if (/^#[0-9a-f]{6}$/i.test(x.fg)) n.fg = x.fg; if (/^#[0-9a-f]{6}$/i.test(x.bg)) n.bg = x.bg;
      if (['square', 'rounded', 'dots'].includes(x.style)) n.style = x.style; if ([256, 512, 1024, 2048].includes(+x.size)) n.size = +x.size;
      if (['L', 'M', 'Q', 'H'].includes(x.ec)) n.ec = x.ec; if (typeof x.cap === 'string') n.cap = x.cap.slice(0, 60);
      if (+x.logoFrac >= 10 && +x.logoFrac <= 28) n.logoFrac = +x.logoFrac;
      const h = (Array.isArray(d.history) ? d.history : []).filter(e => e && TYPES.some(t => t[0] === e.t) && e.f && typeof e.label === 'string').slice(0, 8)
        .map(e => { const f = {}; Object.keys(F0).forEach(k => { if (!NOSAVE.includes(k) && typeof e.f[k] === 'string') f[k] = e.f[k].slice(0, 2000); }); return {t: e.t, f, label: e.label.slice(0, 60), ts: +e.ts || Date.now()}; });
      setO(n); setHist(h); store.set(HKEY, h); setMsg({t: 'Daten geladen.', ok: true});
    }).catch(() => setMsg({t: 'Die Datei ist keine passende QR-Datei.', ok: false}));
  }

  const tabs = adv
    ? [{id: 'content', label: 'Inhalt', icon: 'link'}, {id: 'style', label: 'Stil', icon: 'palette'}, {id: 'logo', label: 'Logo', icon: 'image'},
       {id: 'batch', label: 'Mehrere', icon: 'stack'}, {id: 'hist', label: 'Verlauf', icon: 'clock'}, {id: 'export', label: 'Export', icon: 'download'}]
    : [{id: 'content', label: 'Inhalt', icon: 'link'}];

  const panels = {
    content: html`<${Content} type=${t} setType=${setType} adv=${adv} f=${f} set=${setField}/>`,
    style: html`<div>
      <${Swatch} label="Vordergrund" v=${o.fg} set=${setOpt('fg')} presets=${['#000000', '#244a37', '#1b3a6b', '#7a1f2b']}/>
      <${Swatch} label="Hintergrund" v=${o.bg} set=${setOpt('bg')} presets=${['#ffffff', '#f8f5ef', '#e2d9cb', '#fff6c9']}/>
      <${Seg} label="Muster" v=${o.style} set=${setOpt('style')} opts=${[['square', 'Eckig'], ['rounded', 'Rund'], ['dots', 'Punkte']]}/>
      <${Seg} label="Fehlerkorrektur" v=${logo ? 'H' : o.ec} set=${setOpt('ec')} disabled=${!!logo} opts=${[['L', 'Niedrig'], ['M', 'Mittel'], ['Q', 'Hoch'], ['H', 'Max']]}/>
      <p class="hint">Dunkel auf hell liest sich am besten. Die drei Eckquadrate bleiben immer eckig. Mit Logo ist die Fehlerkorrektur automatisch auf „Max".</p></div>`,
    logo: html`<div>
      <input ref=${fileRef} class="sr" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange=${pickLogo} tabindex="-1"/>
      <div class="g2" style="margin-bottom:14px">
        <button class="btn alt sm" type="button" onClick=${() => fileRef.current.click()}>${logo ? 'Logo ändern' : 'Logo wählen'}</button>
        <button class="btn alt sm" type="button" disabled=${!logo} onClick=${() => { setLogo(null); fileRef.current.value = ''; }}>Logo entfernen</button>
      </div>
      ${logo && html`<${Range} label="Größe des Logos" v=${o.logoFrac} set=${setOpt('logoFrac')} min=${10} max=${28} unit=" %"/>`}
      <${Text} label="Text unter dem QR-Code" v=${o.cap} set=${setOpt('cap')} maxlength="60" placeholder="Zum Beispiel: Scan mich"/>
      <p class="hint">Das Bild bleibt in deinem Browser.</p></div>`,
    batch: html`<div>
      <${Area} label="Eine Zeile pro Code (höchstens 100)" v=${batch} set=${setBatch} placeholder=${'https://beispiel.de/eins\nhttps://beispiel.de/zwei'} style="min-height:120px"/>
      <${Toggle} label="Zeile auch als Text unter den Code" v=${batchCap} set=${setBatchCap}/>
      <button class="btn full" type="button" disabled=${busy} onClick=${runBatch}>${busy ? 'Wird erstellt …' : 'Alle als ZIP speichern'}</button>
      <p class="hint" style="margin-top:10px">Farben, Muster, Logo und Größe gelten für alle Codes.</p></div>`,
    hist: html`<div>
      ${hist.length ? html`<ul class="list">${hist.map(e => html`<li><button type="button" onClick=${() => loadHist(e)}><span>${e.label}</span><em>${(TYPES.find(x => x[0] === e.t) || [])[1] || ''}</em></button></li>`)}</ul>
        `
        : html`<p class="hint">Hier erscheinen deine letzten Codes, sobald du einen speicherst. Sie bleiben nur auf diesem Gerät. Passwörter werden nie gespeichert.</p>`}
      <button class="btn alt sm full" type="button" disabled=${!hist.length} onClick=${clearHist}>Verlauf löschen</button>
      <div class="lbl" style="margin-top:14px">Daten</div>
      <input ref=${jsonRef} class="sr" type="file" accept="application/json,.json" onChange=${restore} tabindex="-1"/>
      <div class="g2"><button class="btn alt sm" type="button" onClick=${backup}>Daten sichern</button><button class="btn alt sm" type="button" onClick=${() => jsonRef.current.click()}>Daten laden</button></div>
      <p class="hint" style="margin-top:8px">Sichert Verlauf und Stil als Datei, zum Beispiel für ein anderes Gerät. WLAN-Passwörter sind nie enthalten.</p></div>`,
    export: html`<div>
      <${Seg} label="Größe" v=${o.size} set=${v => setOpt('size')(+v)} opts=${[[256, '256'], [512, '512'], [1024, '1024'], [2048, '2048']]}/>
      <div class="g2"><button class="btn alt" type="button" disabled=${!valid} onClick=${() => download('png')}>PNG</button>
        <button class="btn alt" type="button" disabled=${!valid} onClick=${() => download('jpg')}>JPG</button></div>
      <button class="btn alt full" type="button" style="margin-top:10px" disabled=${!valid} onClick=${() => download('svg')}>SVG (Vektor)</button>
      <p class="hint" style="margin-top:10px">SVG bleibt in jeder Größe scharf, zum Beispiel für den Druck.</p></div>`
  };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="frame"><canvas ref=${cv} width="256" height="256" aria-label="Vorschau des QR-Codes"/></div>
    <div>
      <p class="meta">${meta}</p>
      <div class="actions" style="margin-top:8px">
        <button class="btn" type="button" disabled=${!valid} onClick=${() => download('png')}><${Icon} n="download"/>PNG speichern</button>
        ${canShare && html`<button class="ib" type="button" disabled=${!valid} aria-label="Teilen" onClick=${share}><${Icon} n="share"/></button>`}
      </div>
    </div>
  <//>`;

  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); setTab('content'); }}
    style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;

  return html`<${Shell} title="QR-Code" current="qr-code.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
const Fragment = ({children}) => children;

render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
