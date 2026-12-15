/* JSON-Formatter als App. Verarbeitung nur im Browser, der Text wird nicht gespeichert. */
import {html, render, useState, useEffect, useMemo, useRef, Shell, Icon, Seg, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, save, fmtBytes, copyText} from './common.js';

const MKEY = 'sw-json-mode', J = window.JSONT, LIVE_MAX = 400000, FILE_MAX = 8 * 1024 * 1024;
const PRIMARY = {fmt: 'Formatieren', min: 'Minimieren', chk: 'Prüfen'};

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [text, setText] = useState('');
  const [prev, setPrev] = useState(null);
  const [tab, setTab] = useState(null), [fn, setFn] = useState('fmt');
  const [indent, setIndent] = useState('2'), [sort, setSort] = useState(false);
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
    else { const r = J.check(text); if (!r.ok) return showErr(r); const st = J.stats(r.value); say('Gültiges JSON. ' + st.type + ', ' + st.keys + ' Namen, ' + st.depth + ' Ebenen tief.', true); }
  };
  const pickTab = t => { if (t === 'fmt' || t === 'min' || t === 'chk') setFn(t); setTab(t); say(''); };
  const copy = async () => { if (text) say(await copyText(text) ? 'Kopiert.' : 'Kopieren hat nicht geklappt. Markiere den Text von Hand.', true); };
  const onFile = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > FILE_MAX) return say('Die Datei ist größer als 8 MB. Das ist für den Browser zu viel.');
    try { const t = await f.text(); setPrev(text); setText(t); say(f.name + ' geladen.', true); } catch (er) { say('Die Datei konnte nicht gelesen werden.'); }
  };

  const status = !text.trim() ? {k: 'idle', t: 'Füge JSON ein, es wird sofort geprüft.'}
    : big ? {k: 'idle', t: 'Der Text ist groß (' + fmtBytes(text.length) + '). Geprüft wird beim Tippen auf „' + PRIMARY[fn] + '“.'}
    : live.ok ? {k: 'ok', t: 'Gültiges JSON · ' + J.stats(live.value).type + ' · ' + fmtBytes(new Blob([text]).size)}
    : {k: 'bad', t: live.message + (live.hint ? ' ' + live.hint : '')};

  const tabs = [{id: 'fmt', label: 'Format', icon: 'braces'}, {id: 'min', label: 'Mini', icon: 'stack'}, {id: 'chk', label: 'Prüfen', icon: 'check'}, {id: 'file', label: 'Datei', icon: 'doc'}];
  const panels = {
    fmt: html`<div><p class="hint">Macht aus einer langen Zeile eine übersichtliche Struktur.</p>
      ${adv && html`<${Seg} label="Einrückung" v=${indent} set=${setIndent} opts=${[['2', '2 Leerzeichen'], ['4', '4 Leerzeichen'], ['tab', 'Tab']]}/><${Toggle} label="Namen alphabetisch sortieren" v=${sort} set=${setSort}/>`}</div>`,
    min: html`<div><p class="hint">Entfernt alle überflüssigen Leerzeichen und Zeilenumbrüche. Praktisch zum Einbetten oder Senden.</p>
      ${adv && html`<${Toggle} label="Namen alphabetisch sortieren" v=${sort} set=${setSort}/>`}</div>`,
    chk: html`<div><p class="hint">Sagt dir, ob der Text gültiges JSON ist. Bei einem Fehler siehst du Zeile und Spalte und die Stelle wird im Text markiert.</p></div>`,
    file: html`<div><div class="g2"><button class="btn alt sm" type="button" onClick=${() => fileRef.current.click()}>Datei öffnen</button>
      <button class="btn alt sm" type="button" disabled=${!text} onClick=${() => { save(new Blob([text], {type: 'application/json'}), 'daten.json'); say('Datei gespeichert.', true); }}>Als Datei speichern</button></div>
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
        <button class="btn" type="button" disabled=${!text.trim()} onClick=${() => run()}>${PRIMARY[fn]}</button></div>
    </div>
    <input ref=${fileRef} class="sr" type="file" accept=".json,application/json,text/plain" tabindex="-1" onChange=${onFile}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="JSON" current="json-formatter.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pickTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
