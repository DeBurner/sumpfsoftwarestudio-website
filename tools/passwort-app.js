/* Passwort-Generator als App. Zufall aus dem Browser (crypto.getRandomValues). Passwörter werden nie gespeichert. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Text, Seg, Range, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, copyText} from './common.js';

const OKEY = 'sw-pw-opts', MKEY = 'sw-pw-mode', PW = window.PW;
const DEF = {mode: 'pw', length: 16, lower: true, upper: true, digits: true, symbols: true, noLook: false, custom: '', each: true, words: 6, sep: '-', caps: true, number: true, count: 1, pin: 6};

function load() {
  try {
    const o = JSON.parse(rd(OKEY) || '{}'), r = {...DEF};
    for (const k in DEF) if (typeof o[k] === typeof DEF[k]) r[k] = o[k];
    r.length = Math.min(64, Math.max(6, r.length | 0)); r.words = Math.min(10, Math.max(3, r.words | 0)); r.count = Math.min(20, Math.max(1, r.count | 0)); r.pin = Math.min(12, Math.max(4, r.pin | 0));
    r.custom = r.custom.slice(0, 40); r.sep = r.sep.slice(0, 3); if (!['pw', 'ph', 'pin'].includes(r.mode)) r.mode = 'pw';
    return r;
  } catch (e) { return {...DEF}; }
}
const Colored = ({s}) => Array.from(s).map(ch => /\d/.test(ch) ? html`<span class="d">${ch}</span>` : /[^\p{L}]/u.test(ch) ? html`<span class="s">${ch}</span>` : ch);

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [o, setO] = useState(load);
  const [tab, setTab] = useState(() => o.mode);
  const [chk, setChk] = useState(''), [show, setShow] = useState(false);
  const [list, setList] = useState([]);
  const [msg, say] = useToast();
  const [copied, setCopied] = useState(-1);
  const set = k => v => setO(p => ({...p, [k]: v}));
  const eff = adv ? o : {...o, noLook: false, custom: '', each: true, count: 1};
  const key = JSON.stringify(eff);
  const bad = eff.mode === 'pw' && !(eff.lower || eff.upper || eff.digits || eff.symbols);

  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  useEffect(() => { wr(OKEY, JSON.stringify(o)); }, [o]);
  const gen = () => {
    if (bad) { setList([]); return; }
    const a = []; for (let i = 0; i < eff.count; i++) a.push(eff.mode === 'pw' ? PW.password(eff) : eff.mode === 'pin' ? PW.pin(eff.pin) : PW.passphrase(eff));
    setList(a); setCopied(-1);
  };
  useEffect(gen, [key]);

  const bits = eff.mode === 'pw' ? PW.bits(eff) : eff.mode === 'pin' ? PW.pinBits(eff.pin) : PW.phraseBits(eff), rt = PW.rate(bits);
  const cr = tab === 'check' ? PW.check(chk) : null;
  const one = async (i) => { const ok = await copyText(list[i]); setCopied(ok ? i : -1); say(ok ? 'Kopiert.' : 'Kopieren hat nicht geklappt. Markiere das Passwort von Hand.', ok); };
  const all = async () => { if (!list.length) return; const ok = await copyText(list.join('\n')); setCopied(ok ? -2 : -1); say(ok ? (list.length > 1 ? list.length + ' Passwörter kopiert.' : 'Kopiert.') : 'Kopieren hat nicht geklappt.', ok); };
  const pickTab = t => { if (t === 'pw' || t === 'ph' || t === 'pin') setO(p => ({...p, mode: t})); setTab(t); };
  const mode = eff.mode;

  const tabs = [{id: 'pw', label: 'Zeichen', icon: 'key'}, {id: 'ph', label: 'Wörter', icon: 'type'}, {id: 'pin', label: 'PIN', icon: 'card'}, {id: 'check', label: 'Prüfen', icon: 'shield'}];
  if (adv) tabs.push({id: 'more', label: 'Mehr', icon: 'sliders'});
  const panels = {
    pw: html`<div><${Range} label="Länge" v=${o.length} set=${set('length')} min=${6} max=${64} unit=" Zeichen"/>
      <${Toggle} label="Große Buchstaben (A–Z)" v=${o.upper} set=${set('upper')}/><${Toggle} label="Kleine Buchstaben (a–z)" v=${o.lower} set=${set('lower')}/>
      <${Toggle} label="Zahlen (0–9)" v=${o.digits} set=${set('digits')}/><${Toggle} label="Sonderzeichen (!@#$ …)" v=${o.symbols} set=${set('symbols')}/>
      ${bad && html`<p class="hint" style="color:var(--warn);font-weight:600">Wähle mindestens eine Zeichenart.</p>`}
      <p class="safe"><${Icon} n="shield"/><span>Das Passwort entsteht nur auf deinem Gerät. Es wird nicht gespeichert und nicht gesendet.</span></p></div>`,
    ph: html`<div><${Range} label="Anzahl Wörter" v=${o.words} set=${set('words')} min=${3} max=${10}/>
      <${Seg} label="Trenner" v=${o.sep} set=${set('sep')} opts=${[['-', 'Strich'], ['.', 'Punkt'], [' ', 'Leer'], ['', 'Keiner']]}/>
      <${Toggle} label="Wörter großschreiben" v=${o.caps} set=${set('caps')}/><${Toggle} label="Zahl am Ende anhängen" v=${o.number} set=${set('number')}/>
      <p class="hint">Aus ${PW.WORDS.length} einfachen Wörtern. Für wichtige Konten nimm 6 Wörter oder mehr.</p></div>`,
    pin: html`<div><${Range} label="Länge" v=${o.pin} set=${set('pin')} min=${4} max=${12} unit=" Ziffern"/>
      <p class="hint">Zufällige Ziffern, ohne Reihen wie 1234 oder 1111. Eine PIN ist nur sicher, wenn nach wenigen Fehlversuchen gesperrt wird, wie bei Bankkarte oder Handy. Für Konten im Netz nimm ein Passwort.</p></div>`,
    check: html`<div><${Text} label="Dein Passwort" v=${chk} set=${setChk} type=${show ? 'text' : 'password'} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Zum Prüfen eintippen oder einfügen"/>
      <${Toggle} label="Anzeigen" v=${show} set=${setShow}/>
      <p class="safe"><${Icon} n="shield"/><span>Die Prüfung läuft nur auf deinem Gerät. Das Passwort wird nicht gespeichert und nicht gesendet, auch nicht, um es mit Listen gestohlener Passwörter abzugleichen.</span></p></div>`,
    more: html`<div><${Range} label="Wie viele auf einmal" v=${o.count} set=${set('count')} min=${1} max=${20}/>
      ${mode === 'pw' ? html`<${Toggle} label="Verwechselbare Zeichen weglassen (0 O l 1 I)" v=${o.noLook} set=${set('noLook')}/>
        <${Toggle} label="Von jeder gewählten Art mindestens ein Zeichen" v=${o.each} set=${set('each')}/>
        <${Text} label="Eigene Sonderzeichen" v=${o.custom} set=${set('custom')} maxlength="40" autocomplete="off" spellcheck="false" placeholder="leer = !@#$%&*+-=?_.,:;"/>`
        : html`<p class="hint">Weitere Einstellungen gibt es bei „Zeichen“.</p>`}</div>`
  };

  const stageCheck = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work calc" style="align-content:start">
      ${cr ? html`<div class="big" role="status">${cr.label}</div>
          <div class="meter ${cr.key}" role="img" aria-label=${'Stärke: ' + cr.label}><i style=${'width:' + cr.pct + '%'}></i></div>
          <div class="cap">${cr.length} Zeichen · grob ${Math.round(cr.bits)} Bit</div>
          <ul class="rows"><li><span>Online-Angriff (100 Versuche pro Sekunde)</span><b>${cr.online}</b></li><li><span>Gestohlene Datei (10 Mrd. pro Sekunde)</span><b>${cr.offline}</b></li></ul>
          ${cr.tips.length ? html`<ul class="rows">${cr.tips.map(t => html`<li><span>${t}</span></li>`)}</ul>` : html`<p class="hint">Keine Schwächen gefunden, die die App erkennt. Nimm trotzdem für jedes Konto ein eigenes Passwort.</p>`}`
        : html`<div class="big dim">–</div><div class="cap">Tipp unten dein Passwort ein. Es wird nur auf diesem Gerät geprüft.</div>`}
    </div>
    <div><p class="hint">Eine Schätzung, kein Beweis. Sie kennt nur einfache Muster und kurze Wortlisten.</p></div>
  <//>`;
  const stage = tab === 'check' ? stageCheck : html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work calc" style="align-content:start">
      ${bad ? html`<div class="err" role="alert">Wähle mindestens eine Zeichenart.</div>`
        : html`<ul class="pwl" aria-label="Erzeugte Passwörter">${list.map((p, i) => html`<li><button type="button" aria-label=${'Kopieren: ' + p} onClick=${() => one(i)} class=${copied === i || copied === -2 ? 'done' : ''}><span class="pw"><${Colored} s=${p}/></span><${Icon} n=${copied === i || copied === -2 ? 'check' : 'copy'}/></button></li>`)}</ul>
          <div class="meter ${rt.key}" role="img" aria-label=${'Stärke: ' + rt.label}><i style=${'width:' + rt.pct + '%'}></i></div>
          <div class="cap"><b>${rt.label}</b> · ${Math.round(bits)} Bit${mode === 'ph' ? ' bei ' + eff.words + ' Wörtern' : ''}${mode === 'pin' ? ' · nur mit Sperre nach Fehlversuchen sicher' : ''}</div>`}
    </div>
    <div class="row2">
      <button class="ib" type="button" aria-label="Neu erzeugen" onClick=${() => { gen(); say(''); }}><${Icon} n="refresh"/></button>
      <button class="btn" type="button" disabled=${!list.length} onClick=${all}><${Icon} n="copy"/>${list.length > 1 ? 'Alle kopieren' : 'Kopieren'}</button>
    </div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (tab === 'more') setTab(mode); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Passwort" current="passwort-generator.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${pickTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
