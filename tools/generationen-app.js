/* Generationen-Übersetzer, Prototyp. Nur Text, nichts wird gespeichert oder gesendet. */
import {html, render, useState, useMemo, Shell, Seg, Toggle, Icon} from '../assets/app/app.js';
import {Fragment, copyText} from './common.js';

const G = window.GEN, SATZ = window.SATZ;
const MAIL = 'info@sumpfsoftware.de';
const STIMMEN = [['normal', 'Normal'], ['alpha', 'Alpha'], ['boomer', 'Boomer']];
const NAME = Object.fromEntries(STIMMEN);
const BEISPIELE = ['Mein Freund hat ein gutes Auto.', 'Ich verstehe den Lehrer nicht.', 'Das war eine tolle Feier in unserem Haus.',
  'Digga, die Sause war mega, aber mein Kumpel ist voll lost.', 'Das Essen war sehr lecker.', 'Deine Schuhe gefallen mir.'];

function App() {
  const [stimme, setStimme] = useState('alpha');
  const [text, setText] = useState('');
  const [tab, setTab] = useState(null);
  const [mitWuerze, setMitWuerze] = useState(true);
  const [wurf, setWurf] = useState(() => Math.floor(Math.random() * 100000));
  const [kopiert, setKopiert] = useState(false);
  const teile = useMemo(() => {
    const zufall = G.wuerfel(wurf), t = SATZ.sprich(text.trim(), stimme, zufall);
    return mitWuerze && stimme !== 'normal' ? G.verkleide(t, stimme === 'alpha' ? 'bj' : 'jb', zufall) : t;
  }, [text, stimme, wurf, mitWuerze]);
  const n = teile.filter(x => x.neu).length;
  const ergebnis = teile.map(x => x.t).join('');
  const neu = f => v => { f(v); setKopiert(false); };
  const feedback = () => {
    const body = ['Mein Satz:', text.trim(), '', 'Übersetzung (' + NAME[stimme] + '):', ergebnis, '',
      'Was fehlt oder ist falsch?', ''].join('\r\n');
    location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Feedback Generationen-Übersetzer') + '&body=' + encodeURIComponent(body);
  };

  const tabs = [{id: 'ex', label: 'Beispiele', icon: 'list'}, {id: 'opt', label: 'Optionen', icon: 'sparkle'}];
  const panels = {
    ex: html`<div>${BEISPIELE.map(b => html`<button class="btn alt sm full" type="button" style="margin-bottom:8px" onClick=${() => { neu(setText)(b); setTab(null); }}>${b}</button>`)}</div>`,
    opt: html`<div><${Toggle} label="Sprüche dazudichten" v=${mitWuerze} set=${neu(setMitWuerze)}/>
      <p class="hint" style="margin-top:12px">Durchstich mit wenigen Wörtern. Übersetzt wird nur, was schon eingepflegt ist.</p>
      <p class="hint">Feedback geht als E-Mail an ${MAIL}. Du siehst den Text vorher und schickst ihn selbst ab.</p></div>`
  };

  const stage = html`<${Fragment}>
    <div style="display:grid;grid-template-rows:auto minmax(0,1fr) minmax(0,1fr) auto;gap:8px;min-height:0">
      <${Seg} v=${stimme} set=${neu(setStimme)} opts=${STIMMEN}/>
      <div class="work" style="overflow:hidden"><textarea class="txt" value=${text} onInput=${e => neu(setText)(e.target.value)} spellcheck="false" autocomplete="off" aria-label="Dein Satz" placeholder="Zum Beispiel: Mein Freund hat ein gutes Auto."/></div>
      <div class="work" style="overflow:auto;padding:12px 14px;font-size:1.15rem" role="status" aria-label="Übersetzung">
        ${text.trim() ? html`<div key=${stimme + ergebnis}>${teile.map(x => x.neu ? html`<mark style="background:var(--mint);border-radius:4px">${x.t}</mark>` : html`<span>${x.t}</span>`)}</div>` : html`<span style="color:var(--muted)">Hier erscheint die Übersetzung.</span>`}</div>
      <p class="meta">${text.trim() ? (n ? n + (n === 1 ? ' Stelle übersetzt' : ' Stellen übersetzt') : 'Kein Wort aus dem Wörterbuch erkannt') : ''}</p>
    </div>
    <div class="row2"><button class="ib" type="button" aria-label="Neu würfeln" disabled=${!text.trim()} onClick=${() => { setWurf(wurf + 1); setKopiert(false); }}><${Icon} n="refresh"/></button>
      <button class="ib" type="button" aria-label="Feedback per E-Mail" disabled=${!text.trim()} onClick=${feedback}><${Icon} n="mail"/></button>
      <button class="btn" type="button" disabled=${!text.trim()} onClick=${async () => setKopiert(await copyText(ergebnis))}>${kopiert ? 'Kopiert' : 'Kopieren'}</button></div>
  <//>`;
  return html`<${Shell} title="Generationen (Prototyp)" current="generationen-uebersetzer.html" stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
