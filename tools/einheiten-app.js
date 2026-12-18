/* Einheiten-Umrechner als App. Feste Umrechnungsfaktoren, alles im Browser. */
import {dv, html, render, useState, useEffect, Shell, Icon, Text, Pick, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, parseNum, fmtNum, copyText} from './common.js';

const MKEY = 'sw-einh-mode', U = window.UNITS;
const SHORT = {m3: 'm³', m2: 'm²', km2: 'km²', cm2: 'cm²', ms: 'm/s', kmh: 'km/h', ms2: 'ms', sqft: 'ft²', sqin: 'in²', sqmi: 'mi²', galuk: 'gal UK', C: '°C', F: '°F', K: 'K', pfd: 'Pfd.', floz: 'fl oz', in: 'in', fts: 'ft/s', sm: 'sm', bar: 'bar', mbar: 'mbar', hpa: 'hPa', kpa: 'kPa', mpa: 'MPa', pa: 'Pa', psi: 'psi', atm: 'atm', mmhg: 'mmHg', inhg: 'inHg',
  kwh: 'kWh', wh: 'Wh', mj: 'MJ', kj: 'kJ', j: 'J', kcal: 'kcal', cal: 'cal', btu: 'BTU', mw: 'MW', kw: 'kW', w: 'W', ps: 'PS', hp: 'hp', btuh: 'BTU/h',
  l100: 'l/100 km', kml: 'km/l', mpgus: 'mpg US', mpguk: 'mpg UK'};
const sh = id => SHORT[id] || id;
const nameOf = (c, id) => (c.units.find(u => u[0] === id) || [])[1] || id;

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('wert');
  const [cid, setCid] = useState('laenge');
  const [val, setVal] = useState('1');
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('ft');
  const [dec, setDec] = useState('4'), [withUnit, setWithUnit] = useState(false);
  const [msg, say] = useToast();
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const c = U.cat(cid), v = parseNum(val), d = +dec;

  const pickCat = id => {
    const k = U.cat(id); setCid(id); setFrom(k.quick[0][0]); setTo(k.quick[0][1]); say("");
  };
  const swap = () => { setFrom(to); setTo(from); };
  const out = U.convert(cid, v, from, to);
  const bad = c.special && !isNaN(v) && isNaN(out), tooCold = bad && c.special === true;
  const text = isNaN(out) ? null : fmtNum(out, d);
  const copy = async () => { if (text) say(await copyText(withUnit && adv ? text + ' ' + sh(to) : text) ? 'Ergebnis kopiert.' : 'Kopieren hat nicht geklappt. Markiere die Zahl von Hand.', true); };

  const list = !isNaN(v) ? U.all(cid, v, from).filter(x => !isNaN(x.value)) : [];
  const tabs = [{id: 'wert', label: 'Umrechnen', icon: 'ruler'}, {id: 'alle', label: 'Alle', icon: 'list'}, {id: 'schnell', label: 'Häufig', icon: 'sparkle'}];

  const unitOpts = c.units.map(u => [u[0], u[1]]);
  const panels = {
    wert: html`<div>
      <${Pick} label="Was?" v=${cid} set=${pickCat} opts=${U.CATS.map(k => [k.id, k.name])}/>
      <${Text} label="Wert" v=${val} set=${setVal} inputmode="decimal" autocomplete="off" placeholder="1" class=${val && isNaN(v) ? 'warn' : ''}/>
      <div class="with-btn" style="align-items:end"><div class="g2"><${Pick} label="Von" v=${from} set=${setFrom} opts=${unitOpts}/><${Pick} label="In" v=${to} set=${setTo} opts=${unitOpts}/></div>
        <button class="ib" type="button" aria-label="Einheiten tauschen" onClick=${swap}><${Icon} n="swap"/></button></div>
      ${adv && html`<${Pick} label="Nachkommastellen" v=${dec} set=${setDec} opts=${['0', '1', '2', '3', '4', '6', '8', '10'].map(x => [x, x])}/><${Toggle} label="Einheit beim Kopieren mitnehmen" v=${withUnit} set=${setWithUnit}/>`}</div>`,
    alle: html`<div><p class="hint">So viel ist ${isNaN(v) ? 'dein Wert' : fmtNum(v, d) + ' ' + sh(from)} in allen Einheiten. ${dv('Tippe', 'Klicke')} eine Zeile an, dann wird sie zum Ziel.</p>
      <ul class="rows">${list.map(x => html`<li><button type="button" aria-pressed=${x.id === to} onClick=${() => { setTo(x.id); setTab('wert'); }}><span>${x.name}</span><b>${fmtNum(x.value, d)}</b></button></li>`)}</ul>
      ${!list.length && html`<p class="hint">Trag zuerst bei „Umrechnen“ einen Wert ein.</p>`}</div>`,
    schnell: html`<div><p class="hint">Häufige Paare in ${c.name.toLowerCase() === 'geschwindigkeit' ? 'Geschwindigkeit' : c.name}. ${dv('Tippen', 'Klicken')} übernimmt sie.</p>
      <ul class="rows">${c.quick.map(([a, b]) => html`<li><button type="button" aria-pressed=${a === from && b === to} onClick=${() => { setFrom(a); setTo(b); setTab('wert'); }}><span>${nameOf(c, a)} → ${nameOf(c, b)}</span><b>${sh(a)} → ${sh(b)}</b></button></li>`)}</ul>
      <p class="hint">Eine andere Art wählst du bei „Umrechnen“ unter „Was?“.</p></div>`
  };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work calc">
      <div class="cap">${isNaN(v) ? 'Trag einen Wert ein' : fmtNum(v, 10) + ' ' + sh(from) + ' sind'}</div>
      ${bad ? html`<div class="err" role="alert">${tooCold ? 'Kälter als der absolute Nullpunkt (−273,15 °C) geht nicht.' : 'Der Verbrauch muss größer als 0 sein.'}</div>`
        : text ? html`<div class="big" role="status">${text} <span style="font-size:.5em">${sh(to)}</span></div><div class="cap">${nameOf(c, from)} → ${nameOf(c, to)}</div>`
        : html`<div class="big dim">–</div><div class="cap">Komma oder Punkt sind beide möglich.</div>`}
    </div>
    <div><button class="btn full" type="button" disabled=${!text} onClick=${copy}><${Icon} n="copy"/>Ergebnis kopieren</button></div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Einheiten" current="einheiten-umrechner.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
