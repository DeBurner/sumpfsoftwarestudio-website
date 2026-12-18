/* Gemeinsame Bausteine der Sumpfsoftwarestudio-Tool-Apps (Preact + htm, lokal, ohne Build). */
import {html, render, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback} from './vendor/preact-htm.js';
import {HELP, HELP_ALL, dv, DEV, tr} from './help.js';
export {dv, DEV};
export {html, render, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback};

const P = {
  link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  wifi:'<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><path d="M12 20h.01"/>',
  card:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  stack:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download:'<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
  share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  menu:'<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  back:'<path d="m15 5-7 7 7 7"/>',
  sliders:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  euro:'<path d="M18 7a6 6 0 1 0 0 10M4 10h9M4 14h9"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  shield:'<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/>',
  type:'<path d="M4 6V4h16v2M12 4v16M9 20h6"/>',
  ruler:'<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
  percent:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  braces:'<path d="M9 4C6 4 6 6 6 8s0 4-3 4c3 0 3 2 3 4s0 4 3 4M15 4c3 0 3 2 3 4s0 4 3 4c-3 0-3 2-3 4s0 4-3 4"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  refresh:'<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
  swap:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.2.9-1.2 1.7v.4M12 16.8v.2"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  docimg:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><circle cx="10" cy="12" r="1.3"/><path d="m8 19 3-3 2 2 2-2 1 1"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  scan:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M4 12h16"/>',
  crop:'<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/>',
  sparkle:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>'
};
export const Icon = ({n}) => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{__html: P[n] || ''}}/>`;

/* Breites Fenster? Dann ist immer ein Reiter offen. */
function useWide() {
  const q = useMemo(() => matchMedia('(min-width:900px)'), []);
  const [w, setW] = useState(q.matches);
  useEffect(() => { const f = () => setW(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, [q]);
  return w;
}

const NAV = [
  ['Startseite','../index.html'],
  ['QR-Code','qr-code.html'], ['Rechnung','rechnungsgenerator.html'], ['Passwort','passwort-generator.html'], ['JSON','json-formatter.html'],
  ['PDF-Werkzeug','pdf-werkzeug.html'], ['PDF bearbeiten','pdf-bearbeiten.html'], ['Dokument-Scanner','dokument-scanner.html'], ['Text aus Bild','text-erkennen.html'],
  ['Bild-Kompressor','bild-kompressor.html'], ['HEIC zu JPG','heic-zu-jpg.html'], ['Bild und PDF','bild-pdf.html'], ['Video-Werkzeug','video-werkzeug.html'],
  ['Einheiten','einheiten-umrechner.html'], ['Datum und Alter','datumsrechner.html'], ['Prozent','prozent-rechner.html'], ['Wort-Zähler','wort-zaehler.html']
];
export function reportHref(tool) {
  const L = ['Hallo,','','ich habe auf '+tool+' einen Fehler gefunden.','','Was ist passiert?','(bitte hier beschreiben)','','Was hast du erwartet?','','',
    '--- Automatisch eingetragene Angaben ---','Es werden keine Dateien, Bilder, Eingaben oder Inhalte aus dem Tool mitgeschickt.','',
    'Seite: '+tool,'Browser: '+navigator.userAgent,'Fenstergröße: '+innerWidth+' x '+innerHeight,'Zeit: '+new Date().toLocaleString('de-DE'),'--- Ende der Angaben ---'];
  return 'mailto:info@sumpfsoftware.de?subject='+encodeURIComponent('Fehler: '+tool)+'&body='+encodeURIComponent(L.join('\r\n'));
}

async function wipeData() {
  [localStorage, sessionStorage].forEach(st => { try { Object.keys(st).filter(k => k.indexOf('sw-') === 0).forEach(k => st.removeItem(k)); } catch (e) {} });
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.indexOf('sw-') === 0).map(k => caches.delete(k))); } } catch (e) {}
  try { if (navigator.serviceWorker) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } } catch (e) {}
}

function Menu({tool, current, onClose}) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<div class="scrim" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="menu" role="dialog" aria-label="Menü">
      <h2>Tools</h2>
      ${NAV.map(([t, h]) => html`<a href=${h} aria-current=${h === current ? 'page' : null}>${t}</a>`)}
      <h2>Mehr</h2>
      <a href="https://ixilotl.de" style="display:block;line-height:1.3;padding:10px 12px"><span>Ixilotl, die Einmaleins-App für Kinder</span><br/><small style="font-weight:400;color:var(--muted)">In eigener Sache: ohne Werbung, ohne Abo</small></a>
      <a href="../wer-sind-wir.html">Wer wir sind</a>
      <a href="../datenschutz.html">Datenschutz</a>
      <a href="../impressum.html">Impressum</a>
      <a href="../software.html">Verwendete Software</a>
      <a href="#" onClick=${async e => { e.preventDefault(); if (confirm('Alle auf diesem Gerät gespeicherten Daten dieser Website löschen (Einstellungen, Entwürfe, Verlauf, Offline-Kopien)? Die Seite lädt danach neu.')) { await wipeData(); location.reload(); } }}>Gespeicherte Daten löschen</a>
      <a href=${reportHref(tool)} onClick=${e => { e.preventDefault(); location.href = reportHref(tool); }}>Fehler melden</a>
    </div>
  </div>`;
}

/* Rückfrage beim Verlassen, wenn eine Datei oder Eingabe nur im Arbeitsspeicher liegt */
function Leave({href, onClose, onGo}) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<div class="scrim" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="menu leave" role="alertdialog" aria-label="Seite verlassen">
      <h2>Seite verlassen?</h2>
      <p>Deine Datei und deine Änderungen werden beim Verlassen gelöscht. Sie liegen nur auf dieser Seite, nirgends sonst.</p>
      <div class="lvbtn"><button class="btn alt" type="button" onClick=${onClose}>Hier bleiben</button>
      <a class="btn" href=${href} onClick=${onGo}>Verlassen und löschen</a></div>
    </div>
  </div>`;
}

/* Kurze Anleitung zum Tool (Texte in help.js) */
function Help({title, h, onClose}) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<div class="scrim" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="menu help" role="dialog" aria-label=${'So geht ' + title}>
      <div class="helphd"><h2>So geht ${title}</h2><button class="ib" type="button" aria-label="Schließen" onClick=${onClose}>×</button></div>
      <p class="helpin">${tr(h.intro)}</p>
      <ol>${h.steps.map(([t, d]) => html`<li><strong>${t}</strong><span>${tr(d)}</span></li>`)}</ol>
      ${[...(h.tips || []), ...HELP_ALL].map(t => html`<p class="helptip">${tr(t)}</p>`)}
      <button class="btn full" type="button" onClick=${onClose}>Verstanden</button>
    </div>
  </div>`;
}

/* tabs: [{id,label,icon}], panels: {id: vnode}, tab: gewählt oder null (zu) */
/* Bildschirmtastatur erkennen: sichtbare Höhe deutlich kleiner als sonst und ein Textfeld hat den Fokus.
   Dann bekommt <html> die Klasse "kb", und das CSS blendet aus, was beim Tippen nur im Weg ist. */
(function watchKeyboard() {
  const vv = window.visualViewport; if (!vv) return; let maxH = vv.height, lastW = vv.width;
  const isText = a => a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(range|checkbox|radio|color|file|button|submit|reset)$/.test(a.type)) || a.isContentEditable);
  const up = () => {
    if (Math.abs(vv.width - lastW) > 40) { lastW = vv.width; maxH = vv.height; }
    maxH = Math.max(maxH, vv.height);
    document.documentElement.classList.toggle('kb', isText(document.activeElement) && vv.height < maxH * 0.8);
  };
  vv.addEventListener('resize', up); addEventListener('focusin', () => setTimeout(up, 350)); addEventListener('focusout', () => setTimeout(up, 120));
})();

export function Shell({title, current, back = '../index.html#tools', bar, stage, tabs, panels, tab, setTab, full, onBack, dirty, idle}) {
  const wide = useWide(), going = useRef(false);
  const [menu, setMenu] = useState(false), [help, setHelp] = useState(false), [leave, setLeave] = useState(false), h = HELP[current];
  useEffect(() => {
    if (!dirty) return;
    const f = e => { if (going.current) return; e.preventDefault(); e.returnValue = ''; };
    addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f);
  }, [!!dirty]);
  const ids = tabs.map(t => t.id);
  let cur = ids.includes(tab) ? tab : null;
  if (tabs.length === 1 || (wide && !cur && !idle)) cur = ids[0];
  return html`<div class=${full ? 'app is-full' : 'app'}>
    <header class="bar">
      <a class="ib" href=${back} aria-label=${full && onBack ? "Vollansicht schließen" : "Zurück zu den Tools"} onClick=${e => { if (full && onBack) { e.preventDefault(); onBack(); } else if (dirty) { e.preventDefault(); setLeave(true); } }}><${Icon} n="back"/></a>
      <h1>${title}</h1><div class="grow"></div>
      ${bar}
      ${h && html`<button class="ib hq" type="button" aria-label="Hilfe: So geht das Tool" onClick=${() => setHelp(true)}><${Icon} n="help"/></button>`}
      <button class="ib" type="button" aria-label="Menü" onClick=${() => setMenu(true)}><${Icon} n="menu"/></button>
    </header>
    <main class="stage">${stage}</main>
    ${cur ? html`<section class="sheet" role="tabpanel" key=${cur}>${panels[cur]}</section>` : wide && idle ? html`<section class="sheet" role="status">${idle}</section>` : null}
    ${tabs.length > 1 && html`<nav class="dock" role="tablist" aria-label="Funktionen">
      ${tabs.map(t => html`<button type="button" role="tab" aria-selected=${cur === t.id} onClick=${() => setTab(cur === t.id && !wide ? null : t.id)}>
        <${Icon} n=${t.icon}/><span>${t.label}</span>${t.badge ? html`<i class="tabbadge">${t.badge}</i>` : null}</button>`)}
    </nav>`}
    ${leave && html`<${Leave} href=${back} onClose=${() => setLeave(false)} onGo=${() => { going.current = true; }}/>`}
    ${help && h && html`<${Help} title=${title} h=${h} onClose=${() => setHelp(false)}/>`}
    ${menu && html`<${Menu} tool=${title} current=${current} onClose=${() => setMenu(false)}/>`}
  </div>`;
}

/* Bedienelemente */
export const Field = ({label, children}) => html`<label class="fld"><span>${label}</span>${children}</label>`;
export const Text = ({label, v, set, ...r}) => html`<${Field} label=${label}><input value=${v} onInput=${e => set(e.target.value)} ...${r}/><//>`;
export const Area = ({label, v, set, ...r}) => html`<${Field} label=${label}><textarea value=${v} onInput=${e => set(e.target.value)} ...${r}/><//>`;
export const Pick = ({label, v, set, opts, ...r}) => html`<${Field} label=${label}><select value=${v} onChange=${e => set(e.target.value)} ...${r}>${opts.map(([k, t]) => html`<option value=${k}>${t}</option>`)}</select><//>`;
export const Seg = ({label, v, set, opts, disabled}) => html`<div>${label && html`<div class="lbl">${label}</div>`}<div class="seg" role="group" aria-label=${label}>
  ${opts.map(([k, t]) => html`<button type="button" disabled=${disabled} aria-pressed=${String(v) === String(k)} onClick=${() => set(k)}>${t}</button>`)}</div></div>`;
export const Swatch = ({label, v, set, presets}) => html`<div><div class="lbl">${label}</div><div class="sw">
  ${presets.map(c => html`<button type="button" class="dot" style=${'background:' + c} aria-label=${c} aria-pressed=${v.toLowerCase() === c} onClick=${() => set(c)}></button>`)}
  <input type="color" value=${v} aria-label=${label + ' frei wählen'} onInput=${e => set(e.target.value)}/><output>${v}</output></div></div>`;
export const Range = ({label, v, set, min, max, unit = '', step, show = true}) => html`<${Field} label=${show ? label + ': ' + v + unit : label}><input class="rng" type="range" min=${min} max=${max} step=${step || 1} value=${v} onInput=${e => set(+e.target.value)}/><//>`;
export const Toggle = ({label, v, set}) => html`<label class="tog"><input type="checkbox" checked=${v} onChange=${e => set(e.target.checked)}/>${label}</label>`;

/* Hinweise, die nach einigen Sekunden von selbst verschwinden */
/* Dokument-Ansicht für alle Tools mit Arbeitsfläche: Zoom-Leiste über dem Dokument, Zwei-Finger-Zoom,
   Strg+Mausrad und Verschieben durch Wischen. zoom ist ein Vielfaches der eingepassten Größe (1 = eingepasst);
   die Tools skalieren ihr Dokument selbst über die CSS-Variable --z. */
export function DocView({zoom, setZoom, min = 1, max = 4, cls = '', workRef, bar = true, onFocal, after, children, ...rest}) {
  const ref = useRef(), zr = useRef(zoom), pend = useRef(null), A = useRef();
  zr.current = zoom;
  const clamp = z => Math.min(max, Math.max(min, Math.round(z * 100) / 100));
  const apply = (z, fx, fy, mx, my) => {
    z = clamp(z); if (z === zr.current) return;
    pend.current = {fx, fy, mx, my}; if (onFocal) onFocal({x: fx, y: fy}); setZoom(z);
  };
  A.current = apply;
  const center = z => {
    const el = ref.current; if (!el) { setZoom(clamp(z)); return; }
    apply(z, (el.scrollLeft + el.clientWidth / 2) / (el.scrollWidth || 1), (el.scrollTop + el.clientHeight / 2) / (el.scrollHeight || 1), el.clientWidth / 2, el.clientHeight / 2);
  };
  const fit = () => { pend.current = {fx: 0, fy: 0, mx: 0, my: 0}; if (onFocal) onFocal({x: 0.5, y: 0}); setZoom(min); const el = ref.current; if (el) { el.scrollLeft = 0; el.scrollTop = 0; } };
  const clr = useRef(null);
  useLayoutEffect(() => {
    const p = pend.current, el = ref.current; if (!p || !el) return; pend.current = null;
    el.scrollLeft = p.fx * el.scrollWidth - p.mx; el.scrollTop = p.fy * el.scrollHeight - p.my;
    if (clr.current) { clr.current(); clr.current = null; }
  }, [zoom]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    /* Zwei-Finger-Zoom live: Während die Finger sich bewegen, wird der Inhalt nur per CSS-Transformation
       vergrößert (flüssig, ohne Neuberechnung). Erst beim Loslassen wird der echte Zoom gesetzt. */
    let g = null;
    const two = e => { const a = e.touches[0], b = e.touches[1]; return {d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2}; };
    const kids = () => Array.from(el.children);
    const clearT = () => kids().forEach(c => { c.style.transform = ''; c.style.transformOrigin = ''; c.style.willChange = ''; });
    const ts = e => {
      if (e.touches.length === 2) {
        const p = two(e), r = el.getBoundingClientRect(); if (!p.d) { g = null; return; }
        g = {d0: p.d, z0: zr.current, p0: p, last: p, s: 1, fx: (el.scrollLeft + p.x - r.left) / (el.scrollWidth || 1), fy: (el.scrollTop + p.y - r.top) / (el.scrollHeight || 1)};
        kids().forEach(c => { const cr = c.getBoundingClientRect(); c.style.transformOrigin = (p.x - cr.left) + 'px ' + (p.y - cr.top) + 'px'; c.style.willChange = 'transform'; });
      } else if (g && e.touches.length < 2) end(false);
    };
    const tm = e => {
      if (e.touches.length !== 2 || !g) return; e.preventDefault();
      const p = two(e); g.last = p;
      g.s = clamp(g.z0 * p.d / g.d0) / g.z0;
      const t = 'translate(' + (p.x - g.p0.x) + 'px,' + (p.y - g.p0.y) + 'px) scale(' + g.s + ')';
      kids().forEach(c => { c.style.transform = t; });
    };
    const end = cancel => {
      if (!g) return; const q = g; g = null;
      const zf = clamp(q.z0 * q.s), r = el.getBoundingClientRect();
      if (cancel || zf === zr.current) { clearT(); return; }
      clr.current = clearT; A.current(zf, q.fx, q.fy, q.last.x - r.left, q.last.y - r.top);
    };
    const te = e => { if (e.touches.length < 2) end(false); };
    const tc = () => end(true);
    const wh = e => {
      if (!e.ctrlKey) return; e.preventDefault();
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      A.current(zr.current * Math.exp(-e.deltaY * 0.01), (el.scrollLeft + mx) / (el.scrollWidth || 1), (el.scrollTop + my) / (el.scrollHeight || 1), mx, my);
    };
    el.addEventListener('touchstart', ts, {passive: true}); el.addEventListener('touchmove', tm, {passive: false});
    el.addEventListener('touchend', te, {passive: true}); el.addEventListener('touchcancel', tc, {passive: true}); el.addEventListener('wheel', wh, {passive: false});
    return () => { el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', tc); el.removeEventListener('wheel', wh); };
  }, []);
  const setRef = el => { ref.current = el; if (workRef) workRef.current = el; };
  return html`<div class="dv">
    ${bar ? html`<div class="zbar" role="group" aria-label="Zoom">
      <button class="ib sm" type="button" aria-label="Verkleinern" disabled=${zoom <= min} onClick=${() => center(zoom / 1.25)}>−</button>
      <span class="zpct" aria-live="polite">${Math.round(zoom * 100)} %</span>
      <button class="ib sm" type="button" aria-label="Vergrößern" disabled=${zoom >= max} onClick=${() => center(zoom * 1.25)}>+</button>
      <button class="btn alt sm" type="button" disabled=${zoom <= min} onClick=${fit}>Einpassen</button></div>` : html`<div class="zbar zbar0"></div>`}
    <div class=${'work ' + cls + (zoom > min ? ' zm' : '')} ref=${setRef} style=${'--z:' + zoom} ...${rest}>${children}</div>
    ${after}
  </div>`;
}

/* Meldungen lassen sich wegklicken: Tippen auf die Meldung oder Esc schließt sie (gilt für alle Tools). */
let closeToast = null;
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { if (closeToast && e.target.closest && e.target.closest('.toast')) closeToast(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && closeToast && document.querySelector('.toast')) closeToast(); });
}

export function useToast() {
  const [msg, setMsg] = useState({t: '', ok: false});
  const timer = useRef();
  closeToast = () => { clearTimeout(timer.current); setMsg({t: '', ok: false}); };
  const say = useCallback((t, ok = false) => {
    clearTimeout(timer.current); setMsg({t, ok});
    if (t && ok) timer.current = setTimeout(() => setMsg({t: '', ok: false}), 6000);
  }, []);
  return [msg, say];
}

export function register(swPath) {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register(swPath).catch(() => {});
}
