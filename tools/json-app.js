/* JSON-Formatter als App. Verarbeitung nur im Browser, der Text wird nicht gespeichert. */
import {html, render, useState, useEffect, useMemo, useRef, Shell, Icon, Seg, Text, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, save, fmtBytes, copyText} from './common.js';

const MKEY = 'sw-json-mode', J = window.JSONT, LIVE_MAX = 400000, FILE_MAX = 8 * 1024 * 1024;
const PRIMARY = {fmt: 'Formatieren', min: 'Minimieren', chk: 'Prüfen', csv: 'Umwandeln', path: 'Wert holen'};

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [text, setText] = useState('');
  const [prev, setPrev] = useState(null);
  const [tab, setTab] = useState(null), [fn, setFn] = useState('fmt');
  const [indent, setIndent] = useState('2'), [sort, setSort] = useState(false), [sep, setSep] = useState('auto'), [path, setPath] = useState('');
  const [msg, say] = useToast();
  const ta = useRef(), fileRef = useRef();
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const big = text.length > LIVE_MAX;
  const live = useMemo(() => big ? null : J.check(text), [text, big]);
  const o = {indent: adv ? indent : '2', sort: adv && sort};

  const showErr = r => { say(r.message + (r.hint ? ' ' + r.hint : ''), false); const t = ta.current; if (t && r.pos >= 0) { t.focus(); try { t.setSelectionRange(r.pos, Math.min(text.length, r.pos + 1)); } catch (e) {} } };
  const apply = r => { if (!r.ok) return showErr(r); setPrev(text); setText(r.text); say('Fertig.', true); };
  const run = which => {
    const w = which || fn; if (!text.trim()) return say('Füge zuerst JSON ein.');
    if (w === 'fmt') apply(J.format(text, o));
    else if (w === 'min') apply(J.minify(text, o));
    else if (w === 'csv') {
      const sp = sep === 'auto' ? undefined : sep === 'tab' ? '\t' : sep;
      apply(live && live.ok ? J.toCsv(text, {sep: sp || ';'}) : J.fromCsv(text, {sep: sp}));
    } else if (w === 'path') {
      const r = J.check(text); if (!r.ok) return showErr(r);
      const g = J.getPath(r.value, path); if (!g.ok) return say(g.message);
      if (!g.found) return say('Den Pfad gibt es hier nicht. Gestoppt bei „' + g.at + '“.');
      apply({ok: true, text: JSON.stringify(g.value, null, 2)});
    }
    else { const r = J.check(text); if (!r.ok) return showErr(r); const st = J.stats(r.value); say('Gültiges JSON. ' + st.type + ', ' + st.keys + ' Namen, ' + st.depth + ' Ebenen tief.', true); }
  };
  const pickTab = t => { if (t === 'fmt' || t === 'min' || t === 'chk' || t === 'csv' || t === 'path') setFn(t); setTab(t); say(''); };
  const copy = async () => { if (text) say(await copyText(text) ? 'Kopiert.' : 'Kopieren hat nicht geklappt. Markiere den Text von Hand.', true); };
  const onFile = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > FILE_MAX) return say('Die Datei ist größer als 8 MB. Das ist für den Browser zu viel.');
    try { const t = await f.text(); setPrev(text); setText(t); say(f.name + ' geladen.', true); } catch (er) { say('Die Datei konnte nicht gelesen werden.'); }
  };

  const tbl = !big && text.trim() && live && !live.ok && fn === 'csv' ? J.parseCsv(text, sep === 'auto' ? undefined : sep === 'tab' ? '\t' : sep) : null;
  const pv = !big && fn === 'path' && path.trim() && live && live.ok ? J.getPath(live.value, path) : null;
  const status = !text.trim() ? {k: 'idle', t: 'Füge JSON ein, es wird sofort geprüft.'}
    : big ? {k: 'idle', t: 'Der Text ist groß (' + fmtBytes(text.length) + '). Geprüft wird beim Tippen auf „' + PRIMARY[fn] + '“.'}
    : tbl && tbl.ok && tbl.rows.length ? {k: 'ok', t: 'Tabelle erkannt · ' + (tbl.rows.length - 1) + ' Zeilen, ' + tbl.rows[0].length + ' Spalten'}
    : live.ok ? {k: 'ok', t: 'Gültiges JSON · ' + J.stats(live.value).type + ' · ' + fmtBytes(new Blob([text]).size)}
    : {k: 'bad', t: live.message + (live.hint ? ' ' + live.hint : '')};

  const tabs = [{id: 'fmt', label: 'Format', icon: 'braces'}, {id: 'min', label: 'Mini', icon: 'stack'}, {id: 'chk', label: 'Prüfen', icon: 'check'}, {id: 'csv', label: 'CSV', icon: 'list'}, {id: 'file', label: 'Datei', icon: 'doc'}];
  if (adv) tabs.splice(4, 0, {id: 'path', label: 'Pfad', icon: 'link'});
  const panels = {
    fmt: html`<div><p class="hint">Macht aus einer langen Zeile eine übersichtliche Struktur.</p>
      ${adv && html`<${Seg} label="Einrückung" v=${indent} set=${setIndent} opts=${[['2', '2 Leerzeichen'], ['4', '4 Leerzeichen'], ['tab', 'Tab']]}/><${Toggle} label="Namen alphabetisch sortieren" v=${sort} set=${setSort}/>`}</div>`,
    min: html`<div><p class="hint">Entfernt alle überflüssigen Leerzeichen und Zeilenumbrüche. Praktisch zum Einbetten oder Senden.</p>
      ${adv && html`<${Toggle} label="Namen alphabetisch sortieren" v=${sort} set=${setSort}/>`}</div>`,
    chk: html`<div><p class="hint">Sagt dir, ob der Text gültiges JSON ist. Bei einem Fehler siehst du Zeile und Spalte und die Stelle wird im Text markiert.</p></div>`,
    csv: html`<div><p class="hint">Macht aus JSON eine Tabelle (CSV) und aus einer Tabelle wieder JSON. Die Richtung erkennt die App am Text. Das Ergebnis lässt sich in Excel öffnen.</p>
      ${adv && html`<${Seg} label="Trenner" v=${sep} set=${setSep} opts=${[['auto', 'Auto'], [';', 'Semikolon'], [',', 'Komma'], ['tab', 'Tab']]}/>`}
      <p class="hint">${live && live.ok ? 'Im Feld steht JSON. Beim Umwandeln entsteht eine Tabelle. Verschachtelte Felder werden zu „a.b“, Listen bleiben als Text in einer Zelle.' : 'Im Feld steht keine JSON. Beim Umwandeln wird die erste Zeile als Spaltenkopf gelesen.'}</p></div>`,
    path: html`<div><${Text} label="Pfad" v=${path} set=${setPath} placeholder="nutzer.adressen[0].ort" autocomplete="off" autocapitalize="off" spellcheck="false"/>
      <p class="hint">${!path.trim() ? 'Gib einen Pfad ein, um nur einen Teil des JSON zu holen. Listen zählen ab 0.' : !pv ? 'Füge oben gültiges JSON ein.' : !pv.ok ? pv.message : !pv.found ? 'Diesen Pfad gibt es nicht (gestoppt bei „' + pv.at + '“).' : 'Gefunden: ' + J.stats(pv.value).type + (typeof pv.value !== 'object' || pv.value === null ? ' · ' + String(JSON.stringify(pv.value)).slice(0, 60) : '')}</p></div>`,
    file: html`<div><div class="g2"><button class="btn alt sm" type="button" onClick=${() => fileRef.current.click()}>Datei öffnen</button>
      <button class="btn alt sm" type="button" disabled=${!text} onClick=${() => { const isJ = live && live.ok; save(isJ ? new Blob([text], {type: 'application/json'}) : new Blob(['\uFEFF' + text], {type: 'text/csv'}), isJ ? 'daten.json' : 'daten.csv'); say('Datei gespeichert.', true); }}>Als Datei speichern</button></div>
      <p class="safe"><${Icon} n="shield"/><span>Die Datei wird nur in deinem Browser gelesen und nicht hochgeladen.</span></p></div>`
  };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work" style="overflow:hidden"><textarea ref=${ta} class="txt code" value=${text} onInput=${e => setText(e.target.value)} spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="off" aria-label="JSON"
      placeholder='{"name": "Beispiel", "liste": [1, 2, 3]}'/></div>
    <div>
      <p class="jstat ${status.k}" role="status">${status.t}</p>
      <div class="row2"><button class="ib" type="button" aria-label="Rückgängig" disabled=${prev === null} onClick=${() => { setText(prev); setPrev(null); say(''); }}><${Icon} n="undo"/></button>
        <button class="ib" type="button" aria-label="Kopieren" disabled=${!text} onClick=${copy}><${Icon} n="copy"/></button>
        <button class="btn" type="button" disabled=${!text.trim()} onClick=${() => run()}>${fn === 'csv' ? (live && live.ok ? 'In CSV umwandeln' : 'In JSON umwandeln') : PRIMARY[fn]}</button></div>
    </div>
    <input ref=${fileRef} class="sr" type="file" accept=".json,.csv,application/json,text/csv,text/plain" tabindex="-1" onChange=${onFile}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { if (adv && fn === 'path') { setFn('fmt'); if (tab === 'path') setTab('fmt'); } setAdv(!adv); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="JSON" current="json-formatter.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pickTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
