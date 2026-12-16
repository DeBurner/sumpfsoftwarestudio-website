/* Wort- und Zeichen-Zähler als App. Dein Text bleibt im Browser und wird nicht gespeichert. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Text, Pick, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, parseNum, fmtNum, copyText} from './common.js';

const MKEY = 'sw-zaehl-mode', C = window.COUNT;
const LIMITS = [['280', 'Kurznachricht (280)'], ['160', 'SMS (160)'], ['155', 'Meta-Beschreibung (155)'], ['60', 'Seitentitel (60)'], ['2200', 'Instagram-Text (2200)'], ['custom', 'Eigene Zahl']];
const n0 = x => x.toLocaleString('de-DE');
const OPS = [['upper', 'ALLES GROSS'], ['lower', 'alles klein'], ['sentence', 'Satzanfänge groß'], ['words', 'Jedes Wort groß'], ['spaces', 'Leerzeichen aufräumen'], ['blanklines', 'Leerzeilen entfernen'],
  ['oneline', 'Zu einer Zeile'], ['sort', 'Zeilen sortieren'], ['unique', 'Doppelte Zeilen weg'], ['number', 'Zeilen nummerieren']];

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [text, setText] = useState('');
  const [tab, setTab] = useState(null);
  const [lim, setLim] = useState('280'), [limN, setLimN] = useState('500'), [spaces, setSpaces] = useState(true);
  const [rwpm, setRwpm] = useState('200'), [swpm, setSwpm] = useState('130');
  const [minLen, setMinLen] = useState('3'), [stop, setStop] = useState(true);
  const [msg, say] = useToast(), [prev, setPrev] = useState(null), [find, setFind] = useState(''), [repl, setRepl] = useState(''), [ci, setCi] = useState(true);
  const ta = useRef();
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const s = C.stats(text);
  const rw = Math.max(50, Math.min(600, parseNum(rwpm) || 200)), sw = Math.max(50, Math.min(400, parseNum(swpm) || 130));
  const limit = lim === 'custom' ? Math.max(1, Math.floor(parseNum(limN) || 0)) : +lim;
  const used = spaces ? s.chars : s.noSpace, left = limit - used;
  const dens = tab === 'dens' ? C.density(text, {min: Math.max(1, +minLen || 3), noStop: stop}).slice(0, 15) : [];

  const copy = async () => { if (text) say(await copyText(text) ? 'Text kopiert.' : 'Kopieren hat nicht geklappt. Markiere den Text von Hand.', true); };
  const change = (t, note) => { if (t === text) return say('Da gab es nichts zu ändern.'); setPrev(text); setText(t); say(note || 'Fertig.', true); };
  const op = k => change(C.transform(text, k));
  const hits = adv ? C.countMatches(text, find, ci) : 0;
  const rd2 = adv ? C.readability(text) : null;
  const clear = () => { setPrev(text); setText(''); say(''); if (ta.current) ta.current.focus(); };

  const tabs = [{id: 'num', label: 'Zahlen', icon: 'list'}, {id: 'time', label: 'Zeit', icon: 'clock'}, {id: 'limit', label: 'Limit', icon: 'check'}, {id: 'fix', label: 'Ändern', icon: 'sliders'}];
  if (adv) tabs.push({id: 'dens', label: 'Wörter', icon: 'type'});
  const panels = {
    num: html`<ul class="rows"><li><span>Wörter</span><b>${n0(s.words)}</b></li><li><span>Zeichen (mit Leerzeichen)</span><b>${n0(s.chars)}</b></li>
      <li><span>Zeichen (ohne Leerzeichen)</span><b>${n0(s.noSpace)}</b></li><li><span>Sätze</span><b>${n0(s.sentences)}</b></li>
      <li><span>Absätze</span><b>${n0(s.paragraphs)}</b></li>
      ${adv && html`<li><span>Zeilen</span><b>${n0(s.lines)}</b></li><li><span>Verschiedene Wörter</span><b>${n0(s.unique)}</b></li><li><span>Ø Wortlänge</span><b>${fmtNum(s.avgWord, 1)}</b></li><li><span>Größe als Text (UTF-8)</span><b>${n0(s.bytes)} B</b></li><li><span>Lesbarkeit (0 schwer, 100 leicht)</span><b>${rd2 ? Math.round(rd2.score) + ' · ' + rd2.label : 'ab 10 Wörtern'}</b></li>`}</ul>`,
    fix: html`<div><p class="hint">Wendet eine Änderung auf den ganzen Text an. Mit dem Pfeil unten links nimmst du sie zurück.</p>
      <div class="g2">${OPS.map(([k, t]) => html`<button class="btn alt sm" type="button" disabled=${!text} onClick=${() => op(k)}>${t}</button>`)}</div>
      ${adv && html`<div style="margin-top:14px"><div class="g2"><${Text} label="Suchen" v=${find} set=${setFind} autocomplete="off" spellcheck="false"/><${Text} label="Ersetzen durch" v=${repl} set=${setRepl} autocomplete="off" spellcheck="false"/></div>
        <${Toggle} label="Groß- und Kleinschreibung egal" v=${ci} set=${setCi}/>
        <button class="btn alt sm" type="button" disabled=${!text || !find} onClick=${() => change(C.transform(text, 'replace', {find, repl, ci}), hits + (hits === 1 ? ' Stelle ersetzt.' : ' Stellen ersetzt.'))}>${find ? hits + (hits === 1 ? ' Treffer ersetzen' : ' Treffer ersetzen') : 'Ersetzen'}</button></div>`}</div>`,
    time: html`<div><ul class="rows"><li><span>Lesezeit</span><b>${C.dur(s.words, rw)}</b></li><li><span>Sprechzeit</span><b>${C.dur(s.words, sw)}</b></li></ul>
      <p class="hint" style="margin-top:12px">Berechnet mit ${rw} Wörtern pro Minute beim Lesen und ${sw} beim Sprechen.</p>
      ${adv && html`<div class="g2"><${Text} label="Lesen (Wörter/Min.)" v=${rwpm} set=${setRwpm} inputmode="numeric" autocomplete="off"/><${Text} label="Sprechen (Wörter/Min.)" v=${swpm} set=${setSwpm} inputmode="numeric" autocomplete="off"/></div>`}</div>`,
    limit: html`<div><${Pick} label="Grenze" v=${lim} set=${setLim} opts=${LIMITS}/>
      ${lim === 'custom' && html`<${Text} label="Höchstens … Zeichen" v=${limN} set=${setLimN} inputmode="numeric" autocomplete="off"/>`}
      ${adv && html`<${Toggle} label="Leerzeichen mitzählen" v=${spaces} set=${setSpaces}/>`}
      <div class="meter ${left < 0 ? 'weak' : left < limit * .1 ? 'mid' : 'top'}" role="img" aria-label="Verbrauchte Zeichen"><i style=${'width:' + Math.min(100, used / limit * 100) + '%'}></i></div>
      <p class="hint" style=${left < 0 ? 'color:var(--warn);font-weight:600' : ''}>${n0(used)} von ${n0(limit)} Zeichen. ${left >= 0 ? 'Noch ' + n0(left) + ' frei.' : n0(-left) + ' zu viel.'}</p></div>`,
    dens: html`<div><div class="g2"><${Pick} label="Mindestlänge" v=${minLen} set=${setMinLen} opts=${['1', '2', '3', '4', '5'].map(x => [x, x + ' Zeichen'])}/>
      <div style="padding-top:22px"><${Toggle} label="Füllwörter weglassen" v=${stop} set=${setStop}/></div></div>
      <ul class="rows">${dens.map(x => html`<li><span>${x.word}</span><b>${x.n}× · ${fmtNum(x.pct, 1)} %</b></li>`)}</ul>
      ${!dens.length && html`<p class="hint">Schreib oder füge einen Text ein, dann erscheinen hier die häufigsten Wörter.</p>`}</div>`
  };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work" style="overflow:hidden"><textarea ref=${ta} class="txt" value=${text} onInput=${e => { setText(e.target.value); setPrev(null); }} spellcheck="false" autocomplete="off" aria-label="Dein Text"
      placeholder="Tippe oder füge hier deinen Text ein. Er bleibt auf deinem Gerät."/></div>
    <div>
      <div class="strip" role="status"><div><b>${n0(s.words)}</b><span>Wörter</span></div><div><b>${n0(s.chars)}</b><span>Zeichen</span></div><div><b>${n0(s.sentences)}</b><span>Sätze</span></div><div><b>${C.dur(s.words, rw).replace(' Min.', ' Min')}</b><span>Lesezeit</span></div></div>
      <div class="row2"><button class="ib" type="button" aria-label="Rückgängig" disabled=${prev === null} onClick=${() => { setText(prev); setPrev(null); say(''); }}><${Icon} n="undo"/></button>
        <button class="ib" type="button" aria-label="Text löschen" disabled=${!text} onClick=${clear}><${Icon} n="trash"/></button>
        <button class="btn" type="button" disabled=${!text} onClick=${copy}><${Icon} n="copy"/>Text kopieren</button></div>
    </div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (tab === 'dens') setTab('num'); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Wort-Zähler" current="wort-zaehler.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
