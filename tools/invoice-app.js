/* Rechnungsgenerator als App. Rechenkern und PDF-Erzeugung: invoice-core.js (window.INV). Alles läuft im Browser. */
import {DocView, dv, html, render, useState, useEffect, useRef, Shell, Icon, Text, Area, Pick, Toggle, useToast, register} from '../assets/app/app.js';

const MKEY = 'sw-inv-mode', DKEY = 'sw-inv-draft', RKEY = 'sw-inv-remember';
const rd = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const wr = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const clone = o => JSON.parse(JSON.stringify(o));
const LKEY = 'sw-inv-lib';
/* Gespeicherte Vorlagen (Kunden, Posten): nur, was du selbst per Knopf ablegst. Beim Laden alles prüfen. */
function loadLib() {
  const r = {cust: [], items: []};
  try {
    const o = JSON.parse(rd(LKEY) || '{}'), s = (v, n = 80) => String(v == null ? '' : v).slice(0, n);
    if (Array.isArray(o.cust)) r.cust = o.cust.slice(0, 30).filter(c => c && c.rec).map(c => { const b = INV.blank().rec, x = {}; Object.keys(b).forEach(k => { x[k] = s(c.rec[k]); }); return {rec: x}; }).filter(c => c.rec.name.trim());
    if (Array.isArray(o.items)) r.items = o.items.slice(0, 50).filter(i => i && i.it).map(i => { const b = INV.newItem(), x = {}; Object.keys(b).forEach(k => { x[k] = s(i.it[k], 400); }); return {it: x}; }).filter(i => i.it.desc.trim());
  } catch (e) {}
  return r;
}

/* Gespeicherte oder geladene Daten sicher in die Grundform einpassen */
function merge(d) {
  const base = INV.blank();
  ['sender', 'rec', 'inv'].forEach(g => { if (d[g]) Object.keys(base[g]).forEach(k => { if (d[g][k] != null) base[g][k] = typeof base[g][k] === 'boolean' ? !!d[g][k] : String(d[g][k]).slice(0, 400); }); });
  base.items = (Array.isArray(d.items) ? d.items : []).slice(0, 200).map(x => { const n = INV.newItem(); Object.keys(n).forEach(k => { if (x && x[k] != null) n[k] = String(x[k]).slice(0, 400); }); return n; });
  if (!base.items.length) base.items = [INV.newItem()];
  if (base.inv.mode === 'normal' && base.inv.klein) base.inv.mode = 'klein';
  return base;
}
function initial() {
  if (rd(RKEY) === '1') { try { const d = JSON.parse(rd(DKEY) || 'null'); if (d && d.sender && d.items) return merge(d); } catch (e) {} }
  return INV.blank();
}
function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const toB64 = buf => { const u = new Uint8Array(buf); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); };
const fromB64 = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

let pdfjsP = null;
const loadPdfjs = () => pdfjsP || (pdfjsP = import('./lib/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', location.href).href; return m; }));

function Items({st, adv, setSt, c, focus, lib, saveItem, useItem}) {
  const box = useRef();
  const upd = (i, k, v) => setSt(p => { const n = clone(p); n.items[i][k] = v; return n; });
  const mutate = fn => setSt(p => { const n = clone(p); fn(n.items); return n; });
  useEffect(() => {
    if (!focus || !box.current) return;
    const el = box.current.children[focus.i]; if (!el) return;
    el.scrollIntoView({block: 'nearest', behavior: 'smooth'}); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200);
    const t = el.querySelector('textarea'); if (t) t.focus({preventScroll: true});
  }, [focus]);
  const nv = INV.noVat();
  return html`<div>
    <p class="hint">${dv('Tippe', 'Klicke')} in der Vorschau auf eine Zeile, um sie hier zu korrigieren.</p>
    <div ref=${box}>${st.items.map((it, i) => {
      const r = c.rows[i];
      return html`<div class="itm" key=${i}>
        <div class="top"><span class="no">${i + 1}</span>
          <textarea rows="1" maxlength="400" placeholder="Beschreibung der Leistung" aria-label=${'Beschreibung Zeile ' + (i + 1)} value=${it.desc} onInput=${e => upd(i, 'desc', e.target.value)}/></div>
        <div class="g3">
          <${Text} label="Menge" inputmode="decimal" v=${it.qty} set=${v => upd(i, 'qty', v)}/>
          <${Text} label=${st.inv.gross && !nv ? 'Preis brutto' : 'Preis netto'} inputmode="decimal" v=${it.price} set=${v => upd(i, 'price', v)}/>
          ${adv ? html`<${Text} label="Einheit" placeholder="Std." v=${it.unit} set=${v => upd(i, 'unit', v)}/>` : html`<div class="fld"><span>Summe</span><div class="tot" style="padding-top:10px">${INV.eur(r ? r.net : 0)} €</div></div>`}
        </div>
        ${adv && html`<div class="g3">
          <${Text} label="Rabatt %" inputmode="decimal" placeholder="0" v=${it.disc} set=${v => upd(i, 'disc', v)}/>
          ${!nv ? html`<${Pick} label="MwSt" v=${it.vat} set=${v => upd(i, 'vat', v)} opts=${[['', 'Standard'], ['19', '19 %'], ['7', '7 %'], ['0', '0 %']]}/>` : html`<div/>`}
          <div class="fld"><span>Summe</span><div class="tot" style="padding-top:10px">${INV.eur(r ? r.net : 0)} €</div></div></div>`}
        <div class="bot"><span class="ctl">
          <button class="ib sm" type="button" aria-label="Nach oben" disabled=${i === 0} onClick=${() => mutate(a => { [a[i - 1], a[i]] = [a[i], a[i - 1]]; })}>↑</button>
          <button class="ib sm" type="button" aria-label="Nach unten" disabled=${i === st.items.length - 1} onClick=${() => mutate(a => { [a[i + 1], a[i]] = [a[i], a[i + 1]]; })}>↓</button>
          <button class="ib sm" type="button" aria-label="Zeile kopieren" onClick=${() => mutate(a => { a.splice(i + 1, 0, clone(a[i])); })}>⧉</button>
          <button class="ib sm" type="button" aria-label="Zeile als Vorlage merken" disabled=${!it.desc.trim()} onClick=${() => saveItem(it)}>★</button></span>
          <button class="ib sm" type="button" aria-label="Zeile löschen" onClick=${() => mutate(a => { if (a.length === 1) a[0] = INV.newItem(); else a.splice(i, 1); })}>✕</button></div>
      </div>`;
    })}</div>
    <button class="btn alt sm full" type="button" onClick=${() => setSt(p => { const n = clone(p); n.items.push(INV.newItem()); return n; })}>+ Zeile hinzufügen</button>
    ${lib.items.length > 0 && html`<div style="margin-top:12px"><${Pick} label="Gemerkten Posten einfügen" v="" set=${v => { if (v !== '') useItem(+v); }} opts=${[['', 'Auswählen …'], ...lib.items.map((x, i) => [String(i), x.it.desc.slice(0, 40) + (x.it.price ? ' · ' + x.it.price + ' €' : '')])]}/></div>`}
  </div>`;
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [st, setSt] = useState(initial);
  const [lib, setLib] = useState(loadLib);
  const [logo, setLogo] = useState(null);
  const [tab, setTab] = useState('sender');
  const [remember, setRemember] = useState(() => rd(RKEY) === '1');
  const [msg, say] = useToast();
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(null);
  const [rev, setRev] = useState(0);
  const [pvErr, setPvErr] = useState(false);
  const [full, setFull] = useState(false);
  const [zoom, setZoom] = useState(1);
  const lastTap = useRef(0), tapTimer = useRef(null), focusRel = useRef(null);
  const built = useRef({key: '', b: null});
  const paper = useRef(), logoRef = useRef(), jsonRef = useRef(), tok = useRef(0);

  INV.setCtx(st, adv ? 'advanced' : 'simple', logo && logo.bytes, logo && logo.type);
  const c = INV.calc(), hints = INV.hints(), bad = hints.bad, open = INV.openAmount(c), I = st.inv, S = st.sender, R = st.rec;
  const ang = I.type === 'Angebot', gut = I.type === 'Gutschrift', nv = INV.noVat();

  const u = path => v => setSt(p => { const n = clone(p); INV.set(n, path, v); return n; });
  const setMode = v => setSt(p => { const n = clone(p); n.inv.mode = v; n.inv.klein = v !== 'normal'; return n; });
  const fld = (label, path, props = {}) => { const id = props.id; return html`<${Text} label=${label} v=${INV.get(st, path) ?? ''} set=${u(path)} class=${id && bad[id] ? 'warn' : ''} ...${props}/>`; };

  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const putLib = n => { setLib(n); if (n.cust.length || n.items.length) wr(LKEY, JSON.stringify(n)); else { try { localStorage.removeItem(LKEY); } catch (e) {} } };
  const saveCust = () => {
    if (!R.name.trim()) return say('Trag zuerst den Namen des Kunden ein.');
    const same = lib.cust.findIndex(c => c.rec.name.trim().toLowerCase() === R.name.trim().toLowerCase()), n = {...lib, cust: lib.cust.slice()};
    if (same >= 0) n.cust[same] = {rec: clone(R)}; else { if (n.cust.length >= 30) return say('Es lassen sich höchstens 30 Kunden merken. Lösche unter „Mehr“ alte Vorlagen.'); n.cust.push({rec: clone(R)}); }
    putLib(n); say('Kunde gemerkt (nur auf diesem Gerät).', true);
  };
  const useCust = i => { setSt(p => { const n = clone(p); n.rec = clone(lib.cust[i].rec); return n; }); say(''); };
  const saveItem = it => {
    const n = {...lib, items: lib.items.slice()}; if (n.items.length >= 50) return say('Es lassen sich höchstens 50 Posten merken. Lösche unter „Mehr“ alte Vorlagen.');
    n.items = n.items.filter(x => x.it.desc.trim().toLowerCase() !== it.desc.trim().toLowerCase()); n.items.push({it: clone(it)}); putLib(n); say('Posten gemerkt (nur auf diesem Gerät).', true);
  };
  const useItem = i => setSt(p => { const n = clone(p), x = clone(lib.items[i].it); if (n.items.length === 1 && !INV.used(n.items[0])) n.items[0] = x; else n.items.push(x); return n; });
  const nextInvoice = () => { if (!confirm('Eine neue Rechnung beginnen? Absender und Zahlungsangaben bleiben, Kunde und Posten werden geleert.')) return;
    setSt(p => { const n = clone(p), b = INV.blank(); n.rec = b.rec; n.items = b.items; n.inv.date = b.inv.date; n.inv.pay = 'open'; n.inv.anz = ''; n.inv.payDate = ''; n.inv.payMethod = ''; n.inv.service = ''; n.inv.ref = '';
      const m = /(\d+)(\D*)$/.exec(n.inv.no); if (m) n.inv.no = n.inv.no.slice(0, m.index) + String(+m[1] + 1).padStart(m[1].length, '0') + m[2]; return n; });
    setTab('rec'); say('Neue Rechnung vorbereitet.', true); };
  useEffect(() => { if (remember) wr(DKEY, JSON.stringify(st)); }, [st, remember]);
  useEffect(() => { const f = () => setRev(n => n + 1); let t; const g = () => { clearTimeout(t); t = setTimeout(f, 300); }; addEventListener('resize', g); return () => removeEventListener('resize', g); }, []);

  /* Vorschau: PDF bauen, mit pdf.js in Bilder verwandeln */
  const dataKey = JSON.stringify(st) + adv + (logo ? logo.bytes.byteLength : 0);
  const key = dataKey + '|' + rev + '|' + full + '|' + zoom;
  useEffect(() => {
    const my = ++tok.current;
    const t = setTimeout(async () => {
      try {
        INV.setCtx(st, adv ? 'advanced' : 'simple', logo && logo.bytes, logo && logo.type);
        const b = built.current.key === dataKey ? built.current.b : await INV.buildPdf(); if (my !== tok.current) return;
        built.current = {key: dataKey, b};
        const m = await loadPdfjs();
        const task = m.getDocument({data: new Uint8Array(b.bytes.slice(0)), standardFontDataUrl: new URL('./lib/standard_fonts/', location.href).href, wasmUrl: new URL('./lib/wasm/', location.href).href, isEvalSupported: false});
        const pdf = await task.promise, host = paper.current; if (!host) return;
        const box = host.parentElement, aw = box.clientWidth - 4, ah = box.clientHeight - 4;
        /* Vollansicht: ganze Seite sichtbar (Breite und Höhe), sonst Breite des Fensters */
        const fit = Math.max(200, Math.min(aw, ah * (b.w / b.h), 900)), cw = Math.min(1600, (full ? fit : Math.max(240, Math.min(640, aw))) * zoom), dpr = Math.min(2, window.devicePixelRatio || 1), frag = document.createDocumentFragment();
        for (let p = 1; p <= pdf.numPages; p++) {
          if (my !== tok.current) { task.destroy(); return; }
          const page = await pdf.getPage(p), v1 = page.getViewport({scale: 1}), sc = cw / v1.width, v = page.getViewport({scale: sc * dpr});
          const w = document.createElement('div'); w.className = 'pgp'; w.style.width = cw + 'px';
          const cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
          await page.render({canvas: cv, viewport: v, background: 'white'}).promise; w.appendChild(cv);
          b.hits.filter(h => h.page === p - 1).forEach(h => {
            const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'hit';
            bt.style.top = ((b.h - h.y) * sc) + 'px'; bt.style.height = (h.h * sc) + 'px'; bt.style.width = '100%';
            bt.setAttribute('aria-label', 'Zeile ' + (h.idx + 1) + ' korrigieren');
            bt.dataset.idx = h.idx;
            w.appendChild(bt);
          });
          frag.appendChild(w); page.cleanup();
        }
        if (my !== tok.current) return;
        host.innerHTML = ''; host.appendChild(frag); task.destroy(); setPvErr(false);
        const f = focusRel.current, first = host.querySelector('canvas');
        if (zoom > 1 && f && first) { box.scrollLeft = Math.max(0, f.x * first.clientWidth - box.clientWidth / 2); box.scrollTop = Math.max(0, f.y * first.clientHeight - box.clientHeight / 2); }
        else if (zoom <= 1) { box.scrollLeft = 0; box.scrollTop = 0; }
        focusRel.current = null;
      } catch (e) { if (my === tok.current) setPvErr(true); }
    }, built.current.key === dataKey ? 20 : 350);
    return () => clearTimeout(t);
  }, [key]);

  /* Vorschau antippen: erster Tipp öffnet die Vollansicht. In der Vollansicht gilt: Doppeltipp = Zoom an/aus,
     einfacher Tipp = zurück, auf einer Rechnungszeile = diese Zeile korrigieren. */
  const leave = () => { setFull(false); setZoom(1); };
  const onPreview = e => {
    const now = Date.now(), hit = e.target && e.target.closest && e.target.closest('.hit');
    const cv = document.querySelector('.paper canvas'), r = cv && cv.getBoundingClientRect();
    if (now - lastTap.current < 300) {                     /* Doppeltipp */
      clearTimeout(tapTimer.current); lastTap.current = 0;
      if (r && e.clientX != null && zoom <= 1) focusRel.current = {x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height};
      setFull(true); setZoom(z => z > 1 ? 1 : 2.3); return;
    }
    lastTap.current = now;
    if (!full) { setFull(true); return; }
    const idx = hit ? +hit.dataset.idx : -1;
    clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { leave(); if (idx >= 0) { setTab('items'); setFocus({i: idx, n: Date.now()}); } }, 290);
  };
  useEffect(() => { if (!full) return; const k = e => { if (e.key === 'Escape') leave(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [full]);
  const fname = ext => 'Rechnung_' + (I.no.trim().replace(/[\\/:*?"<>|\s]+/g, '-') || 'neu') + '.' + ext;
  async function download() {
    setBusy(true);
    try {
      INV.setCtx(st, adv ? 'advanced' : 'simple', logo && logo.bytes, logo && logo.type);
      const b = await INV.buildPdf(); save(new Blob([b.bytes], {type: 'application/pdf'}), fname('pdf'));
      say(hints.length ? 'PDF gespeichert. Achtung: ' + hints.length + ' Hinweis(e), siehe „Mehr“.' : 'PDF gespeichert.', !hints.length);
    } catch (e) { say('Das PDF konnte nicht erstellt werden.'); }
    setBusy(false);
  }
  function pickLogo(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return say('Das Logo ist größer als 2 MB.');
    f.arrayBuffer().then(b => {
      const x = new Uint8Array(b); let type;
      if (x[0] === 0x89 && x[1] === 0x50) type = 'png'; else if (x[0] === 0xFF && x[1] === 0xD8) type = 'jpg'; else return say('Bitte ein PNG oder JPG wählen.');
      setLogo({bytes: b, type, name: f.name}); say('');
    });
  }
  function loadJson(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    f.text().then(t => {
      const o = JSON.parse(t), d = o && o.data; if (!d || !d.sender || !d.items) throw 0; setSt(merge(d));
      const l = o.logo; if (l && (l.type === 'png' || l.type === 'jpg') && typeof l.b64 === 'string' && l.b64.length < 3 * 1024 * 1024) setLogo({bytes: fromB64(l.b64), type: l.type, name: 'Logo'}); else setLogo(null);
      say('Rechnungsdaten geladen.', true);
    })
      .catch(() => say('Die Datei ist keine passende Rechnungsdatei.'));
  }
  const incNo = () => { const v = I.no, m = /(\d+)(\D*)$/.exec(v); if (!m) return; u('inv.no')(v.slice(0, m.index) + String(+m[1] + 1).padStart(m[1].length, '0') + m[2]); };
  const fmtIban = e => { const v = e.target.value.replace(/\s/g, '').toUpperCase(); if (/^[A-Z0-9]+$/.test(v)) u('sender.iban')(v.replace(/(.{4})/g, '$1 ').trim()); };

  const taxKeys = adv ? ['normal', 'klein', 'rc', 'eu', 'export'] : ['normal', 'klein']; if (!taxKeys.includes(I.mode)) taxKeys.push(I.mode);

  const panels = {
    sender: html`<div>
      ${fld('Name oder Firma', 'sender.name', {id: 's-name', autocomplete: 'organization', maxlength: 80})}
      ${fld('Straße und Hausnummer', 'sender.street', {id: 's-street', autocomplete: 'street-address', maxlength: 80})}
      <div class="g-zip">${fld('PLZ', 'sender.zip', {id: 's-zip', inputmode: 'numeric', maxlength: 10})}${fld('Ort', 'sender.city', {id: 's-city', maxlength: 60})}</div>
      ${fld('Steuernummer oder USt-IdNr.', 'sender.tax', {id: 's-tax', maxlength: 30})}
      ${adv && fld('USt-IdNr. (zusätzlich)', 'sender.vatId', {id: 's-vat', maxlength: 30})}
      <${Text} label="IBAN" v=${S.iban} set=${u('sender.iban')} onChange=${fmtIban} class=${bad['s-iban'] ? 'warn' : ''} maxlength="40" autocomplete="off" placeholder="DE00 0000 0000 0000 0000 00"/>
      ${adv && html`<div class="g2">${fld('BIC', 'sender.bic', {id: 's-bic', maxlength: 14})}${fld('Bank', 'sender.bank', {maxlength: 50})}</div>
        <div class="g2">${fld('E-Mail', 'sender.email', {id: 's-mail', maxlength: 60, inputmode: 'email'})}${fld('Telefon', 'sender.phone', {maxlength: 30, inputmode: 'tel'})}</div>
        <input ref=${logoRef} class="sr" type="file" accept="image/png,image/jpeg" onChange=${pickLogo} tabindex="-1"/>
        <div class="g2" style="margin-bottom:14px"><button class="btn alt sm" type="button" onClick=${() => logoRef.current.click()}>${logo ? 'Logo ändern' : 'Logo wählen'}</button>
          <button class="btn alt sm" type="button" disabled=${!logo} onClick=${() => setLogo(null)}>Logo entfernen</button></div>`}
      <${Pick} label="Umsatzsteuer-Fall" v=${I.mode} set=${setMode} opts=${taxKeys.map(k => [k, INV.TAX[k][0]])}/>
    </div>`,
    rec: html`<div>
      ${fld('Name oder Firma', 'rec.name', {id: 'r-name', maxlength: 80})}
      ${adv && fld('Zusatz (z. B. „z. Hd. Frau Müller“)', 'rec.extra', {maxlength: 80})}
      ${fld('Straße und Hausnummer', 'rec.street', {id: 'r-street', maxlength: 80})}
      <div class="g-zip">${fld('PLZ', 'rec.zip', {id: 'r-zip', inputmode: 'numeric', maxlength: 10})}${fld('Ort', 'rec.city', {id: 'r-city', maxlength: 60})}</div>
      ${adv && html`<div class="g2">${fld('Kundennummer', 'rec.no', {maxlength: 30})}${fld('USt-IdNr. Kunde', 'rec.vatId', {id: 'r-vat', maxlength: 30})}</div>`}
      ${lib.cust.length > 0 && html`<${Pick} label="Gemerkten Kunden einsetzen" v="" set=${v => { if (v !== '') useCust(+v); }} opts=${[['', 'Auswählen …'], ...lib.cust.map((c, i) => [String(i), c.rec.name])]}/>`}
      <button class="btn alt sm full" type="button" disabled=${!R.name.trim()} onClick=${saveCust}>Diesen Kunden merken</button>
    </div>`,
    inv: html`<div>
      ${adv && html`<${Pick} label="Art des Dokuments" v=${I.type} set=${u('inv.type')} opts=${['Rechnung', 'Abschlagsrechnung', 'Schlussrechnung', 'Gutschrift', 'Angebot'].map(x => [x, x])}/>`}
      <div class="with-btn">${fld(ang ? 'Angebotsnummer' : gut ? 'Gutschriftnummer' : 'Rechnungsnummer', 'inv.no', {id: 'i-no', maxlength: 30})}
        <button class="ib" type="button" aria-label="Nummer um 1 erhöhen" onClick=${incNo}><${Icon} n="plus"/></button></div>
      ${fld('Datum', 'inv.date', {id: 'i-date', type: 'date'})}
      <${Toggle} label="Seitenzahl unten (nur bei mehreren Seiten)" v=${I.pageNo !== false} set=${u('inv.pageNo')}/>
      ${adv && fld('Ihre Referenz oder Bezug', 'inv.ref', {maxlength: 60})}
      ${!ang && !gut && fld('Leistungsdatum oder -zeitraum', 'inv.service', {id: 'i-service', maxlength: 60, placeholder: 'z. B. März 2026'})}
      <div class="g2"><${Pick} label="Umsatzsteuer" v=${I.vat} set=${u('inv.vat')} disabled=${nv} opts=${[['19', '19 %'], ['7', '7 %'], ['0', '0 %']]}/>
        ${fld(ang ? 'Gültigkeit (Tage)' : 'Zahlungsziel (Tage)', 'inv.days', {type: 'number', inputmode: 'numeric', min: 0, max: 365})}</div>
      ${adv && html`<${Toggle} label="Preise inklusive MwSt eingeben (brutto)" v=${!!I.gross} set=${u('inv.gross')}/>
        <${Area} label="Text oben" v=${I.intro} set=${u('inv.intro')} maxlength="300" placeholder="z. B. Vielen Dank für Ihren Auftrag." style="min-height:70px"/>
        <${Area} label="Text unten" v=${I.outro} set=${u('inv.outro')} maxlength="300" placeholder="z. B. Ich freue mich auf die weitere Zusammenarbeit." style="min-height:70px"/>`}
    </div>`,
    items: html`<${Items} st=${st} adv=${adv} setSt=${setSt} c=${c} focus=${focus} lib=${lib} saveItem=${saveItem} useItem=${useItem}/>`,
    pay: html`<div>
      <${Pick} label="Stand der Zahlung" v=${I.pay} set=${u('inv.pay')} opts=${[['open', 'Noch offen'], ['paid', 'Betrag bereits erhalten'], ['anz', 'Anzahlung erhalten']]}/>
      ${I.pay !== 'open' && html`<div class="g2">${I.pay === 'anz' ? fld('Anzahlung (€)', 'inv.anz', {id: 'i-anz', inputmode: 'decimal'}) : html`<div/>`}${fld('Erhalten am', 'inv.payDate', {type: 'date'})}</div>
        ${adv && fld('Zahlungsart (z. B. „per Überweisung“)', 'inv.payMethod', {maxlength: 40})}`}
      ${adv && I.pay !== 'paid' && html`<div class="g2">${fld('Skonto in %', 'inv.skP', {id: 'i-skp', inputmode: 'decimal', placeholder: 'z. B. 2'})}${fld('Skonto-Frist (Tage)', 'inv.skD', {id: 'i-skd', inputmode: 'numeric'})}</div>
        <p class="hint">Mit Skonto bietet die Rechnung einen Nachlass, wenn der Kunde schneller zahlt. Er steht als Satz unter dem Betrag.</p>`}
      <${Toggle} label="GiroCode (QR zum Bezahlen) auf der Rechnung" v=${I.giro !== false} set=${u('inv.giro')}/>
      <p class="hint">Der Kunde scannt den Code mit seiner Banking-App. Betrag, IBAN und Verwendungszweck sind schon ausgefüllt (EPC-QR). Braucht eine gültige IBAN.</p>
    </div>`,
    more: html`<div>
      <ul class="hl" aria-live="polite">${hints.length ? hints.map(h => html`<li class=${h.sev === 'bad' ? 'bad' : ''}>${h.t}</li>`)
        : html`<li class="okk">Alle üblichen Pflichtangaben sind eingetragen und die Prüfungen sind in Ordnung. Lies die Rechnung trotzdem vor dem Versand noch einmal durch.</li>`}</ul>
      ${html`<div class="lbl">Daten</div>
        <${Toggle} label="Eingaben auf diesem Gerät merken" v=${remember} set=${v => { setRemember(v); if (v) { wr(RKEY, '1'); wr(DKEY, JSON.stringify(st)); } else { try { localStorage.removeItem(RKEY); localStorage.removeItem(DKEY); } catch (e) {} } }}/>
        <input ref=${jsonRef} class="sr" type="file" accept="application/json,.json" onChange=${loadJson} tabindex="-1"/>
        <div class="g2"><button class="btn alt sm" type="button" onClick=${() => save(new Blob([JSON.stringify({sumpfsoftware: 'rechnung', version: 1, data: st, logo: logo ? {type: logo.type, b64: toB64(logo.bytes)} : null}, null, 2)], {type: 'application/json'}), fname('json'))}>Daten sichern</button>
          <button class="btn alt sm" type="button" onClick=${() => jsonRef.current.click()}>Daten laden</button></div>
        <button class="btn alt sm full" type="button" style="margin-top:8px" onClick=${nextInvoice}>Nächste Rechnung (Absender bleibt)</button>
        ${(lib.cust.length > 0 || lib.items.length > 0) && html`<button class="btn alt sm full" type="button" style="margin-top:8px" onClick=${() => { if (confirm('Alle gemerkten Kunden und Posten (' + lib.cust.length + ' und ' + lib.items.length + ') von diesem Gerät löschen?')) { putLib({cust: [], items: []}); say('Vorlagen gelöscht.', true); } }}>Gemerkte Kunden und Posten löschen</button>`}
        <button class="btn alt sm full" type="button" style="margin-top:8px" onClick=${() => { if (confirm('Alle Eingaben löschen und neu beginnen?')) { setSt(INV.blank()); setLogo(null); say(''); } }}>Neu beginnen</button>
        <p class="hint" style="margin-top:8px">Die Datei enthält alle Angaben samt Logo. Damit öffnest du eine fertige Rechnung später wieder oder startest die nächste mit denselben Absenderdaten. Sie bleibt bei dir, nichts wird hochgeladen.</p>`}
      <p class="safe"><${Icon} n="shield"/><span>Deine Angaben bleiben auf deinem Gerät und werden nicht hochgeladen. Der Generator ersetzt keine Steuerberatung, du bleibst für die Angaben verantwortlich. Das PDF ist keine E-Rechnung (XRechnung oder ZUGFeRD).</span></p>
    </div>`
  };
  const tabs = [{id: 'sender', label: 'Von', icon: 'user'}, {id: 'rec', label: 'Kunde', icon: 'mail'}, {id: 'inv', label: 'Beleg', icon: 'doc'},
    {id: 'items', label: 'Posten', icon: 'list'}, ...(ang || gut ? [] : [{id: 'pay', label: 'Zahlung', icon: 'euro'}]), {id: 'more', label: 'Mehr', icon: 'check', badge: hints.length}];

  const sumText = !c.gross ? 'Noch keine Beträge' : (open !== c.gross ? 'Noch zu zahlen ' + INV.eur(open) + ' €' : 'Gesamt ' + INV.eur(c.gross) + ' €') + (nv ? '' : ' · MwSt ' + INV.eur(c.vatSum) + ' €');
  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <${DocView} zoom=${zoom} setZoom=${setZoom} max=${3} bar=${full} onFocal=${f => { focusRel.current = f; }} role="button" tabindex="0" aria-label=${full ? 'Vorschau verkleinern, doppelt tippen oder klicken zum Zoomen' : 'Vorschau in Vollansicht'} onClick=${onPreview} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPreview(e); } }}>${pvErr && html`<p class="hint" style="text-align:center">Die Vorschau konnte nicht erstellt werden.</p>`}<div class="paper" ref=${paper}></div><//>
    <div><p class="meta">${sumText}</p>
      <p class="pvhint">${full ? dv('Doppeltippen: zoomen · Antippen: zurück · Zeile antippen: korrigieren', 'Doppelklick: zoomen · Klick: zurück · Zeile anklicken: korrigieren') : dv('Vorschau antippen für die Vollansicht', 'Vorschau anklicken für die Vollansicht')}</p>
      <div class="row2" style="margin-top:8px"><button class="btn" type="button" disabled=${busy} onClick=${download}><${Icon} n="download"/>PDF speichern</button></div></div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Rechnung" current="rechnungsgenerator.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab} full=${full} onBack=${leave} dirty=${!remember && JSON.stringify(st) !== JSON.stringify(INV.blank())}/>`;
}
const Fragment = ({children}) => children;
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
