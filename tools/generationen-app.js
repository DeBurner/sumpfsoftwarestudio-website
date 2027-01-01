/* Generationen-Übersetzer, Prototyp. Nur Text, nichts wird gespeichert oder gesendet. */
import {html, render, useState, useMemo, Shell, Seg, Toggle, Icon} from '../assets/app/app.js';
import {Fragment, copyText} from './common.js';

const G = window.GEN;
const MAIL = 'info@sumpfsoftware.de';
const BEISPIELE = {
  jb: ['Digga, die Pizza ist bussin, no cap.', 'Ich bin in Mathe komplett lost.', 'Mein Crush hat mich geghostet.', 'Bro, du hast null Rizz.', 'Sheesh, Oma hat Aura.', 'Das wird safe slay.'],
  bj: ['Das ist ja ein dicker Hund!', 'Leg mal die Beine hoch, Kumpel.', 'Ich verstehe nur Bahnhof.', 'Ich hatte Schlag bei den Damen, ohne Flachs.', 'Deine Frikadellen sind eine Wucht.', 'Du halbe Portion!']
};

function App() {
  const [dir, setDir] = useState('jb');
  const [text, setText] = useState('');
  const [tab, setTab] = useState(null);
  const [mitWuerze, setMitWuerze] = useState(true);
  const [wurf, setWurf] = useState(() => Math.floor(Math.random() * 100000));
  const [kopiert, setKopiert] = useState(false);
  const rs = useMemo(() => G.regeln(window.GENWOERTER, dir), [dir]);
  const teile = useMemo(() => {
    const zufall = G.wuerfel(wurf), t = G.uebersetze(text.trim(), rs, zufall);
    return mitWuerze ? G.verkleide(t, dir, zufall) : t;
  }, [text, rs, wurf, mitWuerze]);
  const n = teile.filter(x => x.neu).length;
  const ergebnis = teile.map(x => x.t).join('');
  const neu = f => v => { f(v); setKopiert(false); };
  const feedback = () => {
    const body = ['Mein Satz:', text.trim(), '', 'Übersetzung (' + (dir === 'jb' ? 'Jung nach Boomer' : 'Boomer nach Jung') + '):', ergebnis, '',
      'Was fehlt oder ist falsch?', ''].join('\r\n');
    location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Feedback Generationen-Übersetzer') + '&body=' + encodeURIComponent(body);
  };

  const tabs = [{id: 'ex', label: 'Beispiele', icon: 'list'}, {id: 'opt', label: 'Optionen', icon: 'sparkle'}];
  const panels = {
    ex: html`<div>${BEISPIELE[dir].map(b => html`<button class="btn alt sm full" type="button" style="margin-bottom:8px" onClick=${() => { neu(setText)(b); setTab(null); }}>${b}</button>`)}</div>`,
    opt: html`<div><${Toggle} label="Sprüche dazudichten" v=${mitWuerze} set=${neu(setMitWuerze)}/>
      <p class="hint" style="margin-top:12px">Prototyp. Übersetzt wird nur, was im Wörterbuch steht.</p>
      <p class="hint">Feedback geht als E-Mail an ${MAIL}. Du siehst den Text vorher und schickst ihn selbst ab.</p></div>`
  };

  const stage = html`<${Fragment}>
    <div style="display:grid;grid-template-rows:auto minmax(0,1fr) minmax(0,1fr) auto;gap:8px;min-height:0">
      <${Seg} v=${dir} set=${neu(setDir)} opts=${[['jb', 'Jung → Boomer'], ['bj', 'Boomer → Jung']]}/>
      <div class="work" style="overflow:hidden"><textarea class="txt" value=${text} onInput=${e => neu(setText)(e.target.value)} spellcheck="false" autocomplete="off" aria-label="Dein Satz" placeholder=${dir === 'jb' ? 'Zum Beispiel: Digga, das ist wild.' : 'Zum Beispiel: Das ist ja ein dicker Hund!'}/></div>
      <div class="work" style="overflow:auto;padding:12px 14px;font-size:1.15rem" role="status" aria-label="Übersetzung">
        ${text.trim() ? html`<div key=${dir + ergebnis}>${teile.map(x => x.neu ? html`<mark style="background:var(--mint);border-radius:4px">${x.t}</mark>` : html`<span>${x.t}</span>`)}</div>` : html`<span style="color:var(--muted)">Hier erscheint die Übersetzung.</span>`}</div>
      <p class="meta">${text.trim() ? (n ? n + (n === 1 ? ' Stelle übersetzt' : ' Stellen übersetzt') : 'Kein Wort aus dem Wörterbuch erkannt') : ''}</p>
    </div>
    <div class="row2"><button class="ib" type="button" aria-label="Neu würfeln" disabled=${!text.trim()} onClick=${() => { setWurf(wurf + 1); setKopiert(false); }}><${Icon} n="refresh"/></button>
      <button class="ib" type="button" aria-label="Feedback per E-Mail" disabled=${!text.trim()} onClick=${feedback}><${Icon} n="mail"/></button>
      <button class="btn" type="button" disabled=${!text.trim()} onClick=${async () => setKopiert(await copyText(ergebnis))}>${kopiert ? 'Kopiert' : 'Kopieren'}</button></div>
  <//>`;
  return html`<${Shell} title="Generationen (Prototyp)" current="generationen-uebersetzer.html" stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
