/* Generationen-Übersetzer, Prototyp. Nur Text, nichts wird gespeichert oder gesendet. */
import {html, render, useState, useMemo, Shell, Seg, Toggle} from '../assets/app/app.js';
import {Fragment, copyText} from './common.js';

const G = window.GEN;
const BEISPIELE = {
  jb: ['Digga, die Pizza ist bussin, no cap.', 'Ich bin in Mathe komplett lost.', 'Mein Crush hat mich geghostet.', 'Bro, du hast null Rizz.', 'Sheesh, Oma hat Aura.', 'Das wird safe slay.'],
  bj: ['Das ist ja ein dicker Hund!', 'Leg mal die Beine hoch, Kumpel.', 'Ich verstehe nur Bahnhof.', 'Ich hatte Schlag bei den Damen, ohne Flachs.', 'Deine Frikadellen sind eine Wucht.', 'Du halbe Portion!']
};

function App() {
  const [dir, setDir] = useState('jb');
  const [text, setText] = useState('');
  const [tab, setTab] = useState(null);
  const [mitWuerze, setMitWuerze] = useState(true);
  const [wurf, setWurf] = useState(0);
  const [kopiert, setKopiert] = useState(false);
  const rs = useMemo(() => G.regeln(window.GENWOERTER, dir), [dir]);
  const teile = useMemo(() => G.uebersetze(text.trim(), rs), [text, rs]);
  const n = teile.filter(x => x.neu).length;
  const basis = teile.map(x => x.t).join('');
  const extra = useMemo(() => mitWuerze ? G.wuerze(basis, dir) : '', [basis, dir, mitWuerze, wurf]);
  /* Vor dem Anhängsel fällt der Schlusspunkt weg */
  const kurz = extra && teile.length ? teile.map((x, i) => i === teile.length - 1 ? {...x, t: x.t.replace(/[.!]+$/, '')} : x) : teile;
  const ergebnis = kurz.map(x => x.t).join('') + extra;
  const neu = f => v => { f(v); setKopiert(false); };

  const tabs = [{id: 'ex', label: 'Beispiele', icon: 'list'}, {id: 'opt', label: 'Würze', icon: 'sparkle'}];
  const panels = {
    ex: html`<div>${BEISPIELE[dir].map(b => html`<button class="btn alt sm full" type="button" style="margin-bottom:8px" onClick=${() => { neu(setText)(b); setTab(null); }}>${b}</button>`)}</div>`,
    opt: html`<div><${Toggle} label="Spruch anhängen" v=${mitWuerze} set=${neu(setMitWuerze)}/>
      <button class="btn alt sm" type="button" disabled=${!mitWuerze || !text.trim()} onClick=${() => { setWurf(wurf + 1); setKopiert(false); }}>Anderer Spruch</button>
      <p class="hint" style="margin-top:12px">Prototyp. Übersetzt wird nur, was im Wörterbuch steht.</p></div>`
  };

  const stage = html`<${Fragment}>
    <div style="display:grid;grid-template-rows:auto minmax(0,1fr) minmax(0,1fr) auto;gap:8px;min-height:0">
      <${Seg} v=${dir} set=${neu(setDir)} opts=${[['jb', 'Jung → Boomer'], ['bj', 'Boomer → Jung']]}/>
      <div class="work" style="overflow:hidden"><textarea class="txt" value=${text} onInput=${e => neu(setText)(e.target.value)} spellcheck="false" autocomplete="off" aria-label="Dein Satz" placeholder=${dir === 'jb' ? 'Zum Beispiel: Digga, das ist wild.' : 'Zum Beispiel: Das ist ja ein dicker Hund!'}/></div>
      <div class="work" style="overflow:auto;padding:12px 14px;font-size:1.15rem" role="status" aria-label="Übersetzung">
        ${text.trim() ? html`<div key=${dir + ergebnis}>${kurz.map(x => x.neu ? html`<mark style="background:var(--mint);border-radius:4px">${x.t}</mark>` : html`<span>${x.t}</span>`)}<span>${extra}</span></div>` : html`<span style="color:var(--muted)">Hier erscheint die Übersetzung.</span>`}</div>
      <p class="meta">${text.trim() ? (n ? n + (n === 1 ? ' Stelle übersetzt' : ' Stellen übersetzt') : 'Kein Wort aus dem Wörterbuch erkannt') : ''}</p>
    </div>
    <div><button class="btn full" type="button" disabled=${!text.trim()} onClick=${async () => setKopiert(await copyText(ergebnis))}>${kopiert ? 'Kopiert' : 'Übersetzung kopieren'}</button></div>
  <//>`;
  return html`<${Shell} title="Generationen (Prototyp)" current="generationen-uebersetzer.html" stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
