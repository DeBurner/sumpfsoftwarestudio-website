/* PDF bearbeiten als App: Text, Zeichnungen, Markierungen und Unterschrift in eine PDF setzen.
   Anzeige mit pdf.js, Schreiben mit pdf-lib (pdfedit-core.js). Alles läuft im Browser, die Datei wird nicht gespeichert. */
import {DocView, dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Area, Pick, Seg, Swatch, Range, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, save, fmtBytes, baseName} from './common.js';

const E = window.PDFEDIT, MKEY = 'sw-pdfedit-mode', SKEY = 'sw-pdf-sign', MAXBYTES = 100 * 1024 * 1024, MAXHIST = 80;
const FAM = {sans: 'Helvetica, Arial, "Liberation Sans", sans-serif', serif: '"Times New Roman", Times, "Liberation Serif", serif', mono: '"Courier New", Courier, "Liberation Mono", monospace'};
const HL = ['#ffe600', '#7ee07e', '#ff8fcf', '#7fd4ff'], INK = ['#1b3fa0', '#111111', '#c62828', '#2e7d32'], TXT = ['#111111', '#1b3fa0', '#c62828', '#2e7d32'];
const lib = () => import('./lib/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', location.href).href; return m; });
async function openJs(bytes) {
  const m = await lib();
  return m.getDocument({data: new Uint8Array(bytes.slice(0)), standardFontDataUrl: new URL('./lib/standard_fonts/', location.href).href, wasmUrl: new URL('./lib/wasm/', location.href).href, isEvalSupported: false}).promise;
}
let mctx = null;
const measure = (a) => {
  mctx = mctx || document.createElement('canvas').getContext('2d');
  mctx.font = (a.bold ? 'bold ' : '') + a.size + 'px ' + FAM[a.font || 'sans'];
  return Math.max(...String(a.text).split('\n').map(l => mctx.measureText(l).width), a.size);
};
const bbox = a => {
  if (a.t === 'text') return {x: a.x, y: a.y, w: a.text ? measure(a) : a.size * 2.4, h: String(a.text).split('\n').length * a.size * E.LEAD};
  if (a.t === 'ink') { const xs = a.pts.map(p => p[0]), ys = a.pts.map(p => p[1]), m = a.w / 2, x = Math.min(...xs) - m, y = Math.min(...ys) - m; return {x, y, w: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y}; }
  if (a.t === 'line') { const x = Math.min(a.x1, a.x2), y = Math.min(a.y1, a.y2); return {x, y, w: Math.abs(a.x2 - a.x1), h: Math.abs(a.y2 - a.y1)}; }
  return {x: a.x, y: a.y, w: a.w, h: a.h};
};
const shift = (a, dx, dy) => {
  const b = {...a};
  if (a.t === 'ink') b.pts = a.pts.map(p => [p[0] + dx, p[1] + dy]);
  else if (a.t === 'line') { b.x1 += dx; b.y1 += dy; b.x2 += dx; b.y2 += dy; }
  else { b.x += dx; b.y += dy; }
  return b;
};
const arrowHead = a => {
  const th = a.w2 || 2, L = Math.max(8, th * 4), ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
  return [0.45, -0.45].map(d => [a.x2 - L * Math.cos(ang - d), a.y2 - L * Math.sin(ang - d)]);
};

/* Eintrag um den Punkt (ox, oy) mit dem Faktor f vergrößern oder verkleinern */
const scaleA = (a, f, ox, oy) => {
  const X = v => ox + (v - ox) * f, Y = v => oy + (v - oy) * f, b = {...a};
  if (a.t === 'text') { b.x = X(a.x); b.y = Y(a.y); b.size = Math.round(a.size * f * 10) / 10; }
  else if (a.t === 'ink') { b.pts = a.pts.map(p => [X(p[0]), Y(p[1])]); b.w = Math.max(0.5, a.w * f); }
  else if (a.t === 'line') { b.x1 = X(a.x1); b.y1 = Y(a.y1); b.x2 = X(a.x2); b.y2 = Y(a.y2); }
  else { b.x = X(a.x); b.y = Y(a.y); b.w = a.w * f; b.h = a.h * f; }
  return b;
};
/* Grenzen, damit nichts unsichtbar klein oder riesig wird */
const fitF = (a, f) => {
  const b = bbox(a), m = Math.max(b.w, b.h, 1);
  if (a.t === 'text') f = Math.min(Math.max(f, 6 / a.size), 144 / a.size);
  return Math.min(Math.max(f, 8 / m), 2000 / m);
};

function Shape({a, sel, k = 1}) {
  const id = a.id, T = 28 * k, hit = {'data-id': id}, col = a.color;
  if (a.t === 'text') {
    if (!a.text) { const b = bbox(a); return html`<g ...${hit}><rect x=${b.x - 10 * k} y=${b.y - 10 * k} width=${b.w * 2.4 + 20 * k} height=${b.h + 20 * k} fill="transparent"/><text x=${a.x} y=${a.y + a.size * E.ASC} font-size=${a.size} font-family=${FAM[a.font || 'sans']} fill="#8a8a8a">Text …</text></g>`; }
    const lines = String(a.text).split('\n'), b = bbox(a);
    return html`<g ...${hit}><rect x=${b.x - 10 * k} y=${b.y - 10 * k} width=${b.w + 20 * k} height=${b.h + 20 * k} fill="transparent"/>${lines.map((l, i) => html`<text x=${a.x} y=${a.y + a.size * E.ASC + i * a.size * E.LEAD} font-size=${a.size} font-family=${FAM[a.font || 'sans']} font-weight=${a.bold ? 'bold' : 'normal'} fill=${col} style="white-space:pre">${l}</text>`)}</g>`;
  }
  if (a.t === 'ink') {
    const d = a.pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + (a.pts.length === 1 ? ' l0.1 0' : '');
    return html`<g ...${hit}><path d=${d} fill="none" stroke="transparent" stroke-width=${Math.max(a.w, T)} stroke-linecap="round" stroke-linejoin="round"/><path d=${d} fill="none" stroke=${col} stroke-width=${a.w} stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  if (a.t === 'hl') return html`<rect ...${hit} x=${a.x} y=${a.y} width=${a.w} height=${a.h} fill=${col} fill-opacity=${a.alpha == null ? 0.35 : a.alpha}/>`;
  if (a.t === 'redact') return html`<rect ...${hit} x=${a.x} y=${a.y} width=${a.w} height=${a.h} fill="rgba(0,0,0,.6)" stroke="#d33" stroke-dasharray="4 3" stroke-width="1"/>`;
  if (a.t === 'rect') return html`<rect ...${hit} x=${a.x} y=${a.y} width=${a.w} height=${a.h} fill="transparent" stroke=${col} stroke-width=${a.w2 || 2} pointer-events="all"/>`;
  if (a.t === 'line') {
    const heads = a.arrow ? arrowHead(a) : [];
    return html`<g ...${hit}><line x1=${a.x1} y1=${a.y1} x2=${a.x2} y2=${a.y2} stroke="transparent" stroke-width=${Math.max(a.w2 || 2, T)}/><line x1=${a.x1} y1=${a.y1} x2=${a.x2} y2=${a.y2} stroke=${col} stroke-width=${a.w2 || 2} stroke-linecap="round"/>${heads.map(h => html`<line x1=${h[0]} y1=${h[1]} x2=${a.x2} y2=${a.y2} stroke=${col} stroke-width=${a.w2 || 2} stroke-linecap="round"/>`)}</g>`;
  }
  if (a.t === 'img') return html`<image ...${hit} x=${a.x} y=${a.y} width=${a.w} height=${a.h} href=${a.url} preserveAspectRatio="none"/>`;
  return null;
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState(null), [tool, setTool] = useState(null);
  const [file, setFile] = useState(null), [pg, setPg] = useState(0), [dim, setDim] = useState({w: 595, h: 842}), [zoom, setZoom] = useState(1), [fitw, setFitw] = useState(() => !matchMedia('(min-width:900px)').matches), [size, setSize] = useState(0);
  const [hs, setHs] = useState({stack: [[]], i: 0}), [sel, setSel] = useState(null), [live, setLive] = useState(null), [draft, setDraft] = useState(null), [edit, setEdit] = useState(null);
  const [txt, setTxt] = useState(''), [fs, setFs] = useState('16'), [tc, setTc] = useState(TXT[0]), [font, setFont] = useState('sans'), [bold, setBold] = useState(false);
  const [pc, setPc] = useState(INK[0]), [pw, setPw] = useState(3), [shape, setShape] = useState('free'), [hand, setHand] = useState(false);
  const [hc, setHc] = useState(HL[0]), [mm, setMm] = useState('hl');
  const [sigW, setSigW] = useState(160), [sigData, setSigData] = useState(() => { const s = rd(SKEY); return s && /^data:image\/png;base64,/.test(s) && s.length < 400000 ? s : ''; }), [keep, setKeep] = useState(() => !!rd(SKEY));
  const [fields, setFields] = useState([]), [fv, setFv] = useState({});
  const [busy, setBusy] = useState(false), [over, setOver] = useState(false), [oname, setOname] = useState('');
  const [msg, say] = useToast();
  const pdfRef = useRef(null), cvRef = useRef(), svgRef = useRef(), workRef = useRef(), fileRef = useRef(), padRef = useRef(), taskRef = useRef(null), edRef = useRef();
  const uid = useRef(1), drag = useRef(null), stroke = useRef(null), pad = useRef({down: false, any: false}), fid = useRef(0);

  const closeSheet = () => setTab(matchMedia('(min-width:900px)').matches ? tool : null);
  /* Handy: nach dem Setzen auf der Seite die Optionen schließen, damit die Seite groß zu sehen ist */
  const afterPlace = () => { if (!matchMedia('(min-width:900px)').matches) setTab(null); };
  const list = live || hs.stack[hs.i], ann = hs.stack[hs.i];
  const selA = sel != null ? list.find(a => a.id === sel) : null;
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);

  /* Verlauf (Rückgängig und Wiederholen) */
  const commit = l => setHs(h => ({stack: [...h.stack.slice(Math.max(0, h.i - MAXHIST + 2), h.i + 1), l], i: Math.min(h.i, MAXHIST - 2) + 1}));
  const patch = (id, props) => setHs(h => { const s = h.stack.slice(); s[h.i] = s[h.i].map(a => a.id === id ? {...a, ...props} : a); return {...h, stack: s}; });
  const undo = () => { setHs(h => ({...h, i: Math.max(0, h.i - 1)})); setSel(null); setEdit(null); };
  const redo = () => { setHs(h => ({...h, i: Math.min(h.stack.length - 1, h.i + 1)})); setSel(null); setEdit(null); };
  const remove = id => { commit(ann.filter(a => a.id !== id)); setSel(null); setEdit(null); };
  /* Text direkt an der Stelle schreiben: Eingabefeld unter der Seite, die Seite bleibt sichtbar */
  const openEdit = id => { setSel(id); setEdit(id); };
  const finishEdit = () => {
    const a = ann.find(z => z.id === edit); setEdit(null); setSel(null);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (a && a.t === 'text' && !String(a.text).trim()) commit(ann.filter(z => z.id !== a.id));
  };
  const reveal = id => {
    const w = workRef.current, el = svgRef.current && svgRef.current.querySelector('[data-id="' + id + '"]'); if (!w || !el) return;
    const r = el.getBoundingClientRect(), wb = w.getBoundingClientRect();
    if (r.top < wb.top + 8 || r.bottom > wb.bottom - 8) w.scrollTop += r.top - wb.top - Math.min(wb.height * 0.25, 60);
    if (r.left < wb.left || r.right > wb.right) w.scrollLeft += r.left - wb.left - 16;
  };
  useEffect(() => {
    if (edit == null) return;
    const t = edRef.current; if (t && document.activeElement !== t) { t.focus({preventScroll: true}); const n = t.value.length; try { t.setSelectionRange(n, n); } catch (e) {} }
    const id = edit, f = () => setTimeout(() => reveal(id), 60), vv = window.visualViewport;
    const t1 = setTimeout(() => reveal(id), 80), t2 = setTimeout(() => reveal(id), 450);
    if (vv) vv.addEventListener('resize', f);
    return () => { clearTimeout(t1); clearTimeout(t2); if (vv) vv.removeEventListener('resize', f); };
  }, [edit]);
  useEffect(() => { if (edit != null && !ann.some(a => a.id === edit)) setEdit(null); });
  useEffect(() => {
    const k = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) { e.preventDefault(); remove(sel); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  /* Datei laden */
  async function load(f) {
    if (!f) return;
    if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) return say('Das ist keine PDF. Wähle eine Datei mit der Endung .pdf.');
    if (f.size > MAXBYTES) return say('Die Datei ist größer als 100 MB. Das ist für den Browser zu viel.');
    say('Wird gelesen …', true);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer()), d = await PDFLib.PDFDocument.load(bytes), n = d.getPageCount();
      const pdf = await openJs(bytes); if (pdfRef.current) { try { pdfRef.current.destroy(); } catch (e) {} } pdfRef.current = pdf;
      const first = !file, fl = await E.listFields(bytes);
      setFile({name: f.name, bytes, n, id: ++fid.current}); setOname(baseName(f.name) + '-bearbeitet'); setPg(0); setHs({stack: [[]], i: 0}); setSel(null); setZoom(1); setFields(fl); setFv(Object.fromEntries(fl.map(x => [x.name, x.value])));
      if (first) closeSheet();
      say(first ? dv('Wähle unten ein Werkzeug: Text, Stift, Marker oder Name.', 'Wähle oben rechts ein Werkzeug: Text, Stift, Marker oder Name.') : '', first);
    } catch (e) { say(/encrypt/i.test((e && e.message) || '') ? 'Die PDF ist passwortgeschützt und kann hier nicht bearbeitet werden.' : 'Die Datei konnte nicht gelesen werden. Ist es eine gültige PDF?'); }
  }
  const loadRef = useRef(); loadRef.current = load;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
      drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); if (e.dataTransfer.files.length) loadRef.current(e.dataTransfer.files[0]); }};
    Object.entries(on).forEach(([k, f]) => addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => removeEventListener(k, f));
  }, []);
  useEffect(() => { let t; const f = () => { clearTimeout(t); t = setTimeout(() => setSize(s => s + 1), 250); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  /* Auf dem Handy: Finger auf einem Eintrag verschiebt den Eintrag, nicht die Seite */
  const touchRef = useRef({sel: null, drawing: false}); touchRef.current = {sel, drawing: (tool === 'pen' || tool === 'mark') && !hand};
  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const f = e => { if (e.touches.length !== 1) return; if (e.target.closest && e.target.closest('[data-handle]')) { e.preventDefault(); return; } const t = e.target.closest && e.target.closest('[data-id]'); if (!t) return; const c = touchRef.current; if (!c.drawing || +t.getAttribute('data-id') === c.sel) e.preventDefault(); };
    el.addEventListener('touchstart', f, {passive: false}); return () => el.removeEventListener('touchstart', f);
  }, [file]);

  /* Seite zeichnen */
  useEffect(() => {
    if (!file || !pdfRef.current) return; let dead = false;
    (async () => {
      try {
        const page = await pdfRef.current.getPage(pg + 1), v1 = page.getViewport({scale: 1}); setDim({w: v1.width, h: v1.height});
        const box = workRef.current, cssW = Math.max(160, (box ? box.clientWidth : 340) - 12) * zoom, dpr = Math.min(2, window.devicePixelRatio || 1);
        let sc = cssW * dpr / v1.width; if (v1.width * v1.height * sc * sc > 14e6) sc = Math.sqrt(14e6 / (v1.width * v1.height));
        const v = page.getViewport({scale: sc}), cv = cvRef.current; if (!cv || dead) return;
        if (taskRef.current) { try { taskRef.current.cancel(); } catch (e) {} }
        /* Erst auf einer unsichtbaren Fläche zeichnen und dann austauschen: das alte Bild bleibt stehen, bis das neue fertig ist (kein Aufblitzen beim Zoomen) */
        const tmp = document.createElement('canvas'); tmp.width = Math.round(v.width); tmp.height = Math.round(v.height);
        const task = page.render({canvas: tmp, viewport: v, background: 'white'}); taskRef.current = task; await task.promise; page.cleanup();
        if (dead || !cvRef.current) return;
        cv.width = tmp.width; cv.height = tmp.height; cv.getContext('2d').drawImage(tmp, 0, 0);
      } catch (e) { if (!dead && !(e && /cancel/i.test(e.name + e.message))) say('Die Seite konnte nicht angezeigt werden.'); }
    })();
    return () => { dead = true; };
  }, [file && file.id, pg, zoom, size]);

  /* Eingaben auf der Seite */
  const drawing = (tool === 'pen' || tool === 'mark') && !hand;
  const pt = e => { const r = svgRef.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * dim.w, (e.clientY - r.top) / r.height * dim.h]; };
  const place = (x, y) => {
    if (tool === 'text') {
      const size2 = +fs, text = txt.trim() ? txt : '', a = {id: uid.current++, p: pg, t: 'text', x: Math.max(0, x), y: Math.max(0, y - size2 * 0.6), size: size2, color: tc, font, bold, text};
      commit([...ann, a]); setTxt(''); afterPlace(); openEdit(a.id);
    } else if (tool === 'sign' && sigData) placeSig(x, y);
  };
  const down = e => {
    if (!file || e.isPrimary === false) return;
    const [x, y] = pt(e), el = e.target.closest && e.target.closest('[data-id]');
    const grab = id => { const a = ann.find(z => z.id === id); if (!a) return false; e.preventDefault(); drag.current = {id, x, y, a, moved: false, was: sel === id}; setSel(id); svgRef.current.setPointerCapture(e.pointerId); return true; };
    const hd = e.target.closest && e.target.closest('[data-handle]');
    if (hd && selA) { e.preventDefault(); const b = bbox(selA); drag.current = {id: selA.id, a: selA, size: true, ox: b.x, oy: b.y, d0: Math.max(1, b.w + b.h), x, y, moved: false}; svgRef.current.setPointerCapture(e.pointerId); return; }
    if (edit != null && !(el && +el.getAttribute('data-id') === edit)) { finishEdit(); return; }
    if (el && +el.getAttribute('data-id') === sel && grab(sel)) return;
    if (drawing) {
      e.preventDefault(); svgRef.current.setPointerCapture(e.pointerId);
      if (tool === 'pen' && shape === 'free' || tool === 'pen' && !adv) { stroke.current = {kind: 'ink', pts: [[x, y]]}; setDraft({id: 0, p: pg, t: 'ink', pts: [[x, y]], w: pw, color: pc}); }
      else if (tool === 'pen') { stroke.current = {kind: shape, x, y}; setDraft(null); }
      else { stroke.current = {kind: mm, x, y}; setDraft(null); }
      stroke.current.hit = el ? +el.getAttribute('data-id') : null; stroke.current.sx = e.clientX; stroke.current.sy = e.clientY;
      return;
    }
    if (el) { grab(+el.getAttribute('data-id')); return; }
    setSel(null); place(x, y);
  };
  const move = e => {
    if (!file) return;
    const [x, y] = pt(e);
    if (drag.current) {
      const d = drag.current, dx = x - d.x, dy = y - d.y; if (Math.abs(dx) + Math.abs(dy) > 1) d.moved = true;
      if (d.size) {
        if (d.moved) {
          /* Marker und Schwärzen: Breite und Höhe getrennt ziehen (wie beim Aufziehen). Alles andere behält sein Verhältnis. */
          if (d.a.t === 'hl' || d.a.t === 'redact') setLive(ann.map(a => a.id === d.id ? {...d.a, w: Math.max(8, d.a.w + dx), h: Math.max(8, d.a.h + dy)} : a));
          else { const f = fitF(d.a, (d.d0 + dx + dy) / d.d0); setLive(ann.map(a => a.id === d.id ? scaleA(d.a, f, d.ox, d.oy) : a)); }
        }
        return;
      }
      if (d.moved) setLive(ann.map(a => a.id === d.id ? shift(d.a, dx, dy) : a)); return;
    }
    const s = stroke.current; if (!s) return;
    if (s.kind === 'ink') { const l = s.pts[s.pts.length - 1]; if (Math.hypot(x - l[0], y - l[1]) > 1.2) { s.pts.push([x, y]); setDraft(d => ({...d, pts: s.pts.slice()})); } }
    else setDraft(shapeFrom(s, x, y));
  };
  const shapeFrom = (s, x, y) => {
    const X = Math.min(s.x, x), Y = Math.min(s.y, y), W = Math.abs(x - s.x), H = Math.abs(y - s.y);
    if (s.kind === 'hl') return {id: 0, p: pg, t: 'hl', x: X, y: Y, w: W, h: H, color: hc, alpha: 0.35};
    if (s.kind === 'redact') return {id: 0, p: pg, t: 'redact', x: X, y: Y, w: W, h: H};
    if (s.kind === 'rect') return {id: 0, p: pg, t: 'rect', x: X, y: Y, w: W, h: H, color: pc, w2: pw};
    return {id: 0, p: pg, t: 'line', x1: s.x, y1: s.y, x2: x, y2: y, color: pc, w2: pw, arrow: s.kind === 'arrow'};
  };
  const up = e => {
    if (drag.current) {
      const d = drag.current; drag.current = null;
      if (d.moved && live && e.type !== 'pointercancel') { commit(live); } setLive(null);
      if (!d.size && !d.moved && d.was && e.type !== 'pointercancel' && d.a.t === 'text' && edit !== d.id) openEdit(d.id);
      return;
    }
    const s = stroke.current; if (!s) return; stroke.current = null;
    const d = draft; setDraft(null);
    if (s.hit != null && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) < 10) { setSel(s.hit); return; }
    if (!d) return;
    const tiny = d.t === 'ink' ? false : d.t === 'line' ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 4 : d.w < 4 || d.h < 4;
    if (tiny) return;
    const a = {...d, id: uid.current++}; commit([...ann, a]); setSel(a.id); afterPlace();
    if (a.t === 'redact') say('Schwärzen: Beim Speichern wird diese Seite zu einem Bild, damit der Text darunter weg ist.', true);
  };

  /* Unterschrift */
  const padPt = e => { const c = padRef.current, r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; };
  const padDown = e => { const c = padRef.current, x = c.getContext('2d'); e.preventDefault(); c.setPointerCapture(e.pointerId); const [px, py] = padPt(e); pad.current = {down: true, any: true, last: [px, py]};
    x.strokeStyle = '#111'; x.fillStyle = '#111'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.arc(px, py, 2.5, 0, 7); x.fill(); };
  const padMove = e => { if (!pad.current.down) return; const x = padRef.current.getContext('2d'), [px, py] = padPt(e), l = pad.current.last; x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(px, py); x.stroke(); pad.current.last = [px, py]; };
  const padUp = () => { pad.current.down = false; };
  const padClear = () => { const c = padRef.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); pad.current = {down: false, any: false}; };
  const cropPad = () => {
    const c = padRef.current, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return null;
    const m = 6, o = document.createElement('canvas'); o.width = x1 - x0 + 2 * m; o.height = y1 - y0 + 2 * m; o.getContext('2d').drawImage(c, x0 - m, y0 - m, o.width, o.height, 0, 0, o.width, o.height); return o.toDataURL('image/png');
  };
  const useSig = url => { setSigData(url); if (keep) wr(SKEY, url); };
  const takeSig = () => { const url = cropPad(); if (!url) return say('Male zuerst deine Unterschrift in das Feld.'); useSig(url); say(dv('Unterschrift übernommen. Tippe auf die Seite, wo sie hin soll.', 'Unterschrift übernommen. Klicke auf die Seite, wo sie hin soll.'), true); closeSheet(); };
  const placeSig = (x, y, urlArg) => {
    const url = urlArg || sigData, im = new Image();
    im.onload = () => { const w = sigW, h = w * im.height / im.width, a = {id: uid.current++, p: pg, t: 'img', x: Math.max(0, x === undefined ? dim.w / 2 - w / 2 : x - w / 2), y: Math.max(0, y === undefined ? dim.h * 0.7 : y - h / 2), w, h, url, png: Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0))};
      setHs(hh => { const l = [...hh.stack[hh.i], a]; return {stack: [...hh.stack.slice(0, hh.i + 1), l], i: hh.i + 1}; }); setSel(a.id); afterPlace(); };
    im.src = url;
  };

  /* Speichern */
  async function flatten(p, reds) {
    const page = await pdfRef.current.getPage(p + 1), v1 = page.getViewport({scale: 1}); let sc = 150 / 72; const mx = Math.max(v1.width, v1.height) * sc; if (mx > 2600) sc *= 2600 / mx;
    const v = page.getViewport({scale: sc}), cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
    await page.render({canvas: cv, viewport: v, background: 'white'}).promise;
    const x = cv.getContext('2d'); x.fillStyle = '#000'; reds.forEach(r => x.fillRect(r.x * sc, r.y * sc, r.w * sc, r.h * sc));
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.88)); page.cleanup();
    return {bytes: new Uint8Array(await blob.arrayBuffer()), w: v1.width, h: v1.height};
  }
  async function doSave() {
    if (busy || !file) return; setBusy(true); say('Wird gespeichert …', true);
    try {
      const ann = hs.stack[hs.i].filter(a => !(a.t === 'text' && !String(a.text).trim()));
      const bad = await E.checkText(ann); if (bad) throw new Error(bad);
      const reds = ann.filter(a => a.t === 'redact'), flat = {};
      for (const p of [...new Set(reds.map(a => a.p))]) flat[p] = await flatten(p, reds.filter(a => a.p === p));
      const changed = {}; fields.forEach(f => { if (fv[f.name] !== f.value) changed[f.name] = fv[f.name]; });
      const bytes = await E.save(file.bytes, ann, {flat, fields: changed});
      save(new Blob([bytes], {type: 'application/pdf'}), (oname.replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\.pdf$/i, '') || baseName(file.name) + '-bearbeitet') + '.pdf');
      say('Gespeichert (' + fmtBytes(bytes.length) + '). Das Original bleibt unverändert.', true);
    } catch (e) { say(e && e.message ? e.message : 'Das Speichern hat nicht geklappt.'); }
    setBusy(false);
  }

  /* Tabs */
  const pickTab = t => { if (edit != null) finishEdit(); if (t) { setTool(t === 'page' ? tool : t); } setTab(t); say(''); };
  const hasWork = ann.some(a => !(a.t === 'text' && !String(a.text).trim())) || fields.some(f => fv[f.name] !== f.value);
  const tools = [{id: 'text', label: 'Text', icon: 'type'}, {id: 'pen', label: 'Stift', icon: 'sliders'}, {id: 'mark', label: 'Marker', icon: 'palette'}, {id: 'sign', label: 'Name', icon: 'user'}, {id: 'page', label: 'Seite', icon: 'doc'}];
  const txtVal = selA && selA.t === 'text' ? selA.text : txt;
  const onTxt = v => { if (selA && selA.t === 'text') patch(selA.id, {text: v}); else setTxt(v); };
  const styleT = (k, setter) => v => { setter(v); if (selA && selA.t === 'text') patch(selA.id, {[k === 'size' ? 'size' : k]: k === 'size' ? +v : v}); };
  const delBtn = html`<button class="btn alt sm full" type="button" disabled=${!selA} onClick=${() => selA && remove(selA.id)} style="margin-top:10px"><${Icon} n="trash"/>Ausgewähltes löschen</button>`;
  const handTog = html`<${Toggle} label=${dv('Finger verschiebt die Seite (statt zu zeichnen)', 'Nicht zeichnen, nur die Seite verschieben')} v=${hand} set=${setHand}/>`;
  const here = ann.filter(a => a.p === pg).length;

  const panels = {
    text: html`<div><${Area} label="Text" v=${txtVal} set=${onTxt} rows="3" placeholder=${dv('Oder tippe auf die Seite und schreib dort', 'Oder klicke auf die Seite und schreib dort')} style="min-height:70px"/>
      <${Swatch} label="Farbe" v=${selA && selA.t === 'text' ? selA.color : tc} set=${styleT('color', setTc)} presets=${TXT}/>
      <${Pick} label="Größe" v=${selA && selA.t === 'text' ? String(selA.size) : fs} set=${styleT('size', setFs)} opts=${['10', '12', '14', '16', '20', '24', '32', '48'].map(x => [x, x + ' pt'])}/>
      ${adv && html`<${Seg} label="Schrift" v=${selA && selA.t === 'text' ? selA.font || 'sans' : font} set=${styleT('font', setFont)} opts=${[['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono']]}/>
        <${Toggle} label="Fett" v=${selA && selA.t === 'text' ? !!selA.bold : bold} set=${styleT('bold', setBold)}/>`}
      <button class="btn alt sm" type="button" style="margin:0 0 12px" disabled=${!file} onClick=${() => { if (document.activeElement) document.activeElement.blur(); closeSheet(); if (!selA) say(dv('Tippe auf die Stelle, wo der Text hin soll.', 'Klicke auf die Stelle, wo der Text hin soll.'), true); }}><${Icon} n="check"/>${selA && selA.t === 'text' ? 'Fertig' : 'Zur Seite'}</button>
      <p class="hint">${dv('Tippe auf die Stelle der Seite, wo der Text hin soll, und schreib im Feld unter der Seite. Die Seite bleibt dabei sichtbar. Jeden Eintrag tippst du an, um ihn auszuwählen. Dann kannst du ihn ziehen, mit − und + oder dem runden Griff in der Ecke in der Größe ändern und löschen. Einen ausgewählten Text tippst du noch einmal an, um ihn zu ändern.', 'Klicke auf die Stelle der Seite, wo der Text hin soll, und schreib im Feld unter der Seite. Die Seite bleibt dabei sichtbar. Jeden Eintrag klickst du an, um ihn auszuwählen. Dann kannst du ihn mit der Maus ziehen, mit − und + oder dem runden Griff in der Ecke in der Größe ändern und löschen. Einen ausgewählten Text klickst du noch einmal an, um ihn zu ändern.')}</p>${delBtn}</div>`,
    pen: html`<div><${Swatch} label="Farbe" v=${pc} set=${setPc} presets=${INK}/>
      <${Range} label="Dicke" v=${pw} set=${setPw} min=${1} max=${12} unit=" pt"/>
      ${adv && html`<${Seg} label="Form" v=${shape} set=${setShape} opts=${[['free', 'Frei'], ['line', 'Linie'], ['arrow', 'Pfeil'], ['rect', 'Rahmen']]}/>`}
      ${handTog}<p class="hint">${dv('Mit dem Finger oder Stift auf der Seite zeichnen. Kurz antippen wählt einen Eintrag aus, dann lässt er sich ziehen, in der Größe ändern und löschen. Ist der Schalter an, verschiebt der Finger die Seite.', 'Mit der Maus auf der Seite zeichnen. Ein Klick wählt einen Eintrag aus, dann lässt er sich ziehen, in der Größe ändern und löschen. Ist der Schalter an, wird nicht gezeichnet.')}</p>${delBtn}</div>`,
    mark: html`<div>${mm === 'hl' ? html`<${Swatch} label="Farbe" v=${hc} set=${setHc} presets=${HL}/>` : null}
      ${adv && html`<${Seg} label="Was?" v=${mm} set=${setMm} opts=${[['hl', 'Markieren'], ['redact', 'Schwärzen']]}/>`}
      ${handTog}
      <p class="hint">${mm === 'redact' ? 'Ziehe ein Rechteck über das, was weg soll. Beim Speichern wird die Seite zu einem Bild, damit der Text darunter wirklich verschwindet. Sie ist danach nicht mehr durchsuchbar.' : 'Ziehe ein Rechteck über den Text, den du hervorheben willst.'}</p>${delBtn}</div>`,
    sign: html`<div><canvas ref=${padRef} class="sigpad" width="600" height="220" onPointerDown=${padDown} onPointerMove=${padMove} onPointerUp=${padUp} onPointerCancel=${padUp} aria-label="Unterschrift malen"/>
      <div class="g2" style="margin:8px 0"><button class="btn alt sm" type="button" onClick=${padClear}>Löschen</button><button class="btn sm" type="button" onClick=${takeSig}>Übernehmen</button></div>
      ${sigData && html`<button class="btn alt sm full" type="button" disabled=${!file} onClick=${() => { placeSig(undefined, undefined); closeSheet(); }}>Unterschrift in die Seitenmitte setzen</button>`}
      <${Range} label="Größe" v=${selA && selA.t === 'img' ? Math.round(selA.w) : sigW} set=${v => { setSigW(v); if (selA && selA.t === 'img') patch(selA.id, {w: v, h: v * selA.h / selA.w}); }} min=${60} max=${320} unit=" pt"/>
      ${adv && html`<${Toggle} label="Unterschrift auf diesem Gerät merken" v=${keep} set=${v => { setKeep(v); if (v && sigData) wr(SKEY, sigData); if (!v) { try { localStorage.removeItem(SKEY); } catch (e) {} } }}/>
        <p class="hint">Gespeichert wird nur das Bild der Unterschrift, nur auf diesem Gerät. Mit dem Schalter aus wird es gelöscht.</p>`}
      <p class="safe"><${Icon} n="shield"/><span>Das ist ein Bild deiner Unterschrift, keine qualifizierte elektronische Signatur mit Zertifikat.</span></p>${delBtn}</div>`,
    page: html`<div>
      ${file && html`<${Text} label=${'Seite (1 bis ' + file.n + ')'} type="number" inputmode="numeric" min="1" max=${file.n} v=${pg + 1} set=${v => { const n = Math.floor(+v); if (n >= 1 && n <= file.n) { setPg(n - 1); setSel(null); } }}/>`}
      ${file && html`<${Text} label="Name der gespeicherten Datei" v=${oname} set=${setOname} maxlength="80" autocomplete="off"/>`}
      ${file && html`<button class="btn alt sm full" type="button" style="margin-bottom:8px" disabled=${busy} onClick=${() => { if (hasWork && !confirm('Deine Änderungen an dieser PDF gehen verloren. Eine andere PDF öffnen?')) return; fileRef.current.click(); }}>Andere PDF öffnen</button>`}
      <button class="btn alt sm full" type="button" disabled=${!here} onClick=${() => { commit(ann.filter(a => a.p !== pg)); setSel(null); }}>Alle Einträge dieser Seite entfernen</button>
      ${adv && fields.length > 0 && html`<div style="margin-top:14px"><div class="lbl">Formularfelder (${fields.length})</div>${fields.map(f => f.type === 'check'
        ? html`<${Toggle} key=${f.name} label=${f.name} v=${!!fv[f.name]} set=${v => setFv(o => ({...o, [f.name]: v}))}/>`
        : f.type === 'choice' ? html`<${Pick} key=${f.name} label=${f.name} v=${fv[f.name]} set=${v => setFv(o => ({...o, [f.name]: v}))} opts=${[['', '–'], ...f.options.map(x => [x, x])]}/>`
        : html`<${Text} key=${f.name} label=${f.name} v=${fv[f.name]} set=${v => setFv(o => ({...o, [f.name]: v}))} autocomplete="off"/>`)}</div>`}
      <p class="hint">Seiten drehen, löschen und ordnen geht im <a href="pdf-werkzeug.html">PDF-Werkzeug</a>. Vorhandenen Text kann dieses Werkzeug nicht ändern, nur etwas darüber setzen.</p>
      <p class="safe"><${Icon} n="shield"/><span>Deine PDF bleibt auf deinem Gerät. Es gibt keinen Server, der sie sehen könnte.</span></p></div>`
  };

  /* Bühne */
    const shown = [...list.filter(a => a.p === pg), ...(draft && draft.p === pg ? [draft] : [])];
  const sb = selA && selA.p === pg ? bbox(selA) : null;
  const resize = f => { if (!selA) return; const b = bbox(selA), g = fitF(selA, f); commit(ann.map(a => a.id === selA.id ? scaleA(a, g, b.x + b.w / 2, b.y + b.h / 2) : a)); };
  const kpx = svgRef.current && svgRef.current.clientWidth ? dim.w / svgRef.current.clientWidth : 1;
  const idle = html`<div><p class="hint">Es ist noch kein Werkzeug gewählt. Wähle oben Text, Stift, Marker oder Name. Bis dahin passiert beim Klicken auf die Seite nichts, nur vorhandene Einträge lassen sich auswählen.</p></div>`;
  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <${DocView} cls="pewrk" workRef=${workRef} zoom=${zoom} setZoom=${setZoom} max=${3} bar=${!!file}>${!file
      ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="doc"/><strong>PDF auswählen</strong><span>${dv('Tippen', 'Klicken')} oder hierher ziehen. Die Datei bleibt auf deinem Gerät.</span></button>`
      : html`<div class="pvwrap ${drawing ? 'draw' : ''} ${fitw ? 'fitw' : ''}" style=${'--ar:' + dim.w / dim.h + ';--z:' + zoom + ';aspect-ratio:' + dim.w + '/' + dim.h}>
          <canvas ref=${cvRef}/>
          <svg ref=${svgRef} viewBox=${'0 0 ' + dim.w + ' ' + dim.h} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
            ${shown.map(a => html`<${Shape} key=${a.id} a=${a} sel=${a.id === sel} k=${kpx}/>`)}
            ${sb && html`<rect data-id=${sel} class="pesel" x=${sb.x - 3} y=${sb.y - 3} width=${sb.w + 6} height=${sb.h + 6} fill="transparent" stroke="#2a6df4" stroke-width="1.5" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" pointer-events="all"/>`}
            ${sb && edit == null && html`<g data-handle="1" class="pehd"><circle cx=${sb.x + sb.w + 3} cy=${sb.y + sb.h + 3} r=${22 * kpx} fill="transparent"/><circle cx=${sb.x + sb.w + 3} cy=${sb.y + sb.h + 3} r=${8 * kpx} fill="#fff" stroke="#2a6df4" stroke-width="2" vector-effect="non-scaling-stroke"/></g>`}
          </svg></div>`}<//>
    <div>
      ${file && edit != null && selA && html`<div class="peed">
        <textarea ref=${edRef} rows=${Math.min(3, String(selA.text).split('\n').length)} value=${selA.text} placeholder="Text schreiben" aria-label="Text" onInput=${e => patch(selA.id, {text: e.target.value})}/>
        <button class="ib" type="button" aria-label="Text löschen" onClick=${() => remove(selA.id)}><${Icon} n="trash"/></button>
        <button class="btn sm" type="button" onClick=${finishEdit}><${Icon} n="check"/>Fertig</button></div>`}
      ${file && edit == null && sb && html`<div class="pnav pesbar">
        <button class="ib sm pesz" type="button" aria-label="Kleiner" onClick=${() => resize(1 / 1.2)}>−</button><button class="ib sm pesz" type="button" aria-label="Größer" onClick=${() => resize(1.2)}>+</button>
        <button class="btn alt sm" type="button" onClick=${() => remove(selA.id)}><${Icon} n="trash"/>Löschen</button>
        ${selA.t === 'text' && html`<button class="btn alt sm" type="button" onClick=${() => openEdit(selA.id)}><${Icon} n="type"/>Ändern</button>`}
        <button class="btn sm" type="button" onClick=${() => setSel(null)}><${Icon} n="check"/>Fertig</button></div>`}
      ${file && edit == null && !sb && html`<div class="pnav"><button class="ib sm" type="button" aria-label="Vorherige Seite" disabled=${pg === 0} onClick=${() => { setPg(pg - 1); setSel(null); }}>‹</button>
        <span>Seite ${pg + 1} von ${file.n}</span><button class="ib sm" type="button" aria-label="Nächste Seite" disabled=${pg >= file.n - 1} onClick=${() => { setPg(pg + 1); setSel(null); }}>›</button>
        <button class="btn alt sm pfit" type="button" aria-pressed=${fitw} onClick=${() => { setFitw(!fitw); if (workRef.current) workRef.current.scrollTop = 0; }}>${fitw ? 'Ganze Seite' : 'Breite'}</button></div>`}
      <div class="row2" hidden=${edit != null}>
        <button class="ib" type="button" aria-label="Rückgängig" disabled=${hs.i === 0} onClick=${undo}><${Icon} n="undo"/></button>
        <button class="ib" type="button" aria-label="Wiederholen" disabled=${hs.i >= hs.stack.length - 1} onClick=${redo} style="transform:scaleX(-1)"><${Icon} n="undo"/></button>
        ${file ? html`<button class="btn" type="button" disabled=${busy || !hasWork} onClick=${doSave}><${Icon} n="download"/>${busy ? 'Einen Moment …' : 'Speichern'}</button>`
          : html`<button class="btn" type="button" onClick=${() => fileRef.current.click()}><${Icon} n="plus"/>PDF wählen</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" accept="application/pdf,.pdf" tabindex="-1" onChange=${e => { const f = e.target.files[0]; e.target.value = ''; load(f); }}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (adv) { setShape('free'); setMm('hl'); } }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="PDF bearbeiten" current="pdf-bearbeiten.html" bar=${bar} stage=${stage} tabs=${tools} panels=${panels} tab=${tab} setTab=${pickTab} dirty=${!!file} idle=${idle}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
