/* Generationen-Übersetzer, Prototyp. Nur Text, nichts wird gespeichert oder gesendet. */
import {html, render, useState, useMemo, Shell, Toggle, Icon} from '../assets/app/app.js';
import {Fragment, copyText} from './common.js';

const G = window.GEN, SATZ = window.SATZ;
const MAIL = 'info@sumpfsoftware.de';
/* Schlüssel, Überschrift, Farbe der Kartenkante, Sprüche aus welcher Liste in generationen-core.js */
const STIMMEN = [['normal', 'Deutsch', '#8a8c80', null], ['alpha', 'Alpha', '#2e5b44', 'bj'], ['boomer', 'Boomer', '#8a4b0f', 'jb']];
const BEISPIELE = ['Mein Freund hat ein gutes Auto.', 'Ich verstehe den Lehrer nicht.', 'Das war eine tolle Feier in unserem Haus.',
  'Digga, die Sause war mega, aber mein Kumpel ist voll lost.', 'Das Essen war sehr lecker.', 'Deine Schuhe gefallen mir.'];

function App() {
  const [text, setText] = useState('');
  const [tab, setTab] = useState(null);
  const [mitWuerze, setMitWuerze] = useState(true);
  const [wurf, setWurf] = useState(() => Math.floor(Math.random() * 100000));
  const [kopiert, setKopiert] = useState('');
  const satz = text.trim();
  const [gemeldet, setGemeldet] = useState('');
  /* Nur in der privaten Vorschau vorhanden: speichert die Meldung, statt eine E-Mail vorzubereiten */
  const melden = async () => {
    setGemeldet('läuft');
    const ok = await window.GEN_MELDEN({satz, ...Object.fromEntries(fassungen.map(f => [f.id, f.text])), zeit: new Date().toISOString()});
    setGemeldet(ok ? satz : 'fehler');
  };
  const fassungen = useMemo(() => STIMMEN.map(([id, name, farbe, spruch], i) => {
    const zufall = G.wuerfel(wurf + i * 7919), t = SATZ.sprich(satz, id, zufall);
    const teile = mitWuerze && spruch ? G.verkleide(t, spruch, zufall) : t;
    return {id, name, farbe, teile, text: teile.map(x => x.t).join('')};
  }), [satz, wurf, mitWuerze]);
  const neu = f => v => { f(v); setKopiert(''); };
  const feedback = () => {
    const body = ['Mein Satz:', satz, '', ...fassungen.map(f => f.name + ': ' + f.text), '', 'Was fehlt oder ist falsch?', ''].join('\r\n');
    location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Feedback Generationen-Übersetzer') + '&body=' + encodeURIComponent(body);
  };

  const tabs = [{id: 'ex', label: 'Beispiele', icon: 'list'}, {id: 'opt', label: 'Optionen', icon: 'sparkle'}];
  const panels = {
    ex: html`<div>${BEISPIELE.map(b => html`<button class="btn alt sm full" type="button" style="margin-bottom:8px" onClick=${() => { neu(setText)(b); setTab(null); }}>${b}</button>`)}</div>`,
    opt: html`<div><${Toggle} label="Sprüche dazudichten" v=${mitWuerze} set=${neu(setMitWuerze)}/>
      <p class="hint" style="margin-top:12px">Prototyp mit wenigen Wörtern. Übersetzt wird nur, was schon eingepflegt ist.</p>
      <p class="hint">Wortformen: <a href="https://github.com/languagetool-org/german-pos-dict" rel="noopener" target="_blank">german-pos-dict</a> (LanguageTool, Grundlage Morphy), Häufigkeiten: wordfreq. Die daraus erzeugte Wortliste steht unter <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" rel="noopener" target="_blank">CC BY-SA 4.0</a>.</p>
      <p class="hint">${window.GEN_MELDEN ? '„Stimmt nicht“ speichert den Satz und die drei Fassungen in deiner privaten Vorschau. Dort kann Claude sie nachlesen.' : 'Feedback geht als E-Mail an ' + MAIL + '. Du siehst den Text vorher und schickst ihn selbst ab.'}</p></div>`
  };

  const stage = html`<${Fragment}>
    <div style="display:grid;grid-template-rows:auto minmax(0,1fr);gap:10px;min-height:0">
      <textarea class="txt" rows="2" value=${text} onInput=${e => neu(setText)(e.target.value)} spellcheck="false" autocomplete="off" aria-label="Dein Satz"
        placeholder="Schreib hier einen Satz, egal in welcher Sprache der Generationen."
        style="width:100%;height:clamp(64px,14dvh,120px);resize:none;border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 14px;font-size:16px"/>
      <div style="overflow:auto;display:grid;gap:8px;align-content:start;min-height:0">
        ${fassungen.map(f => html`<section key=${f.id} aria-label=${f.name} style=${'background:var(--surface);border:1px solid var(--line);border-left:5px solid ' + f.farbe + ';border-radius:14px;padding:4px 6px 10px 12px'}>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <h2 style=${'margin:0;font-size:.82rem;letter-spacing:.04em;text-transform:uppercase;color:' + f.farbe}>${f.name}</h2>
            <button class="ib" type="button" aria-label=${f.name + ' kopieren'} disabled=${!satz} style=${satz ? '' : 'visibility:hidden'} onClick=${async () => setKopiert(await copyText(f.text) ? f.id : '')}><${Icon} n=${kopiert === f.id ? 'check' : 'copy'}/></button>
          </div>
          <div key=${f.text} data-text style="font-size:1.08rem;padding-right:8px;overflow-wrap:anywhere">${satz ? f.teile.map(x => x.neu ? html`<mark style="background:var(--mint);border-radius:4px">${x.t}</mark>` : html`<span>${x.t}</span>`) : html`<span style="color:var(--muted)">…</span>`}</div>
        </section>`)}
      </div>
    </div>
    <div>
      ${gemeldet === 'fehler' && html`<p class="meta" role="alert">Speichern hat nicht geklappt. Mach bitte einen Screenshot.</p>`}
      <div class="row2">${window.GEN_MELDEN
        ? html`<button class="btn alt" type="button" disabled=${!satz || gemeldet === satz || gemeldet === 'läuft'} onClick=${melden}><${Icon} n=${gemeldet === satz && satz ? 'check' : 'mail'}/>${gemeldet === satz && satz ? 'Gemeldet' : 'Stimmt nicht'}</button>`
        : html`<button class="ib" type="button" aria-label="Feedback per E-Mail" disabled=${!satz} onClick=${feedback}><${Icon} n="mail"/></button>`}
        <button class="btn" type="button" style="flex:1" disabled=${!satz} onClick=${() => { setWurf(wurf + 1); setKopiert(''); }}><${Icon} n="refresh"/>Neu würfeln</button></div>
    </div>
  <//>`;
  return html`<${Shell} title="Generationen (Prototyp)" current="generationen-uebersetzer.html" stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
