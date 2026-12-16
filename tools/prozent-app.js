/* Prozent-Rechner als App. Rechnet live im Browser, nichts wird gespeichert außer dem Modus. */
import {html, render, useState, useEffect, Shell, Icon, Text, Pick, Seg, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, parseNum, fmtNum, copyText} from './common.js';

const MKEY = 'sw-prozent-mode';
const TITLES = {
  von: 'Wie viel sind … Prozent von …?', anteil: 'Wie viel Prozent ist … von …?', aend: 'Um wie viel Prozent hat es sich verändert?',
  preis: 'Preis mit Rabatt, Aufschlag oder Steuer', rueck: 'Von wie viel sind … Prozent …?',
  doppelt: 'Zwei Rabatte hintereinander', marge: 'Gewinn, Marge und Aufschlag', zins: 'Zinseszins und Sparplan', teilen: 'Rechnung teilen mit Trinkgeld'
};
const MORE = [['rueck', 'Rückwärts: Ganzes gesucht'], ['doppelt', 'Zwei Rabatte hintereinander'], ['marge', 'Marge und Aufschlag'], ['zins', 'Zinseszins und Sparplan'], ['teilen', 'Rechnung teilen']];

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('von');
  const [f, setF] = useState({p1: '', b1: '', a2: '', b2: '', a3: '', b3: '', pr: '', pp: '19', pm: 'rabatt', a5: '', p5: '',
    d1: '', d2: '', d3: '', e1: '', e2: '', z1: '', z2: '', z3: '', z4: '', t1: '', t2: '10', t3: '2'});
  const [more, setMore] = useState('rueck');
  const [dec, setDec] = useState('2');
  const [msg, say] = useToast();
  const set = k => v => setF(o => ({...o, [k]: v}));
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  const n = k => parseNum(f[k]), d = +dec;
  const P = window.PCT, N = x => fmtNum(x, d);

  /* Ergebnis je Funktion: {big, cap, rows, copy} oder {err} oder null (noch keine Eingabe) */
  let r = null;
  if (tab === 'von') {
    const x = P.von(n('p1'), n('b1'));
    if (x) r = {big: N(x.wert), cap: fmtNum(n('p1'), 6) + ' % von ' + fmtNum(n('b1'), 6), rows: [['Grundwert minus ' + fmtNum(n('p1'), 6) + ' %', N(x.rest)], ['Grundwert plus ' + fmtNum(n('p1'), 6) + ' %', N(x.plus)]], copy: N(x.wert)};
  } else if (tab === 'anteil') {
    const x = P.anteil(n('a2'), n('b2'));
    if (x) r = x.fehler ? {err: x.fehler} : {big: N(x.prozent) + ' %', cap: fmtNum(n('a2'), 6) + ' sind ' + N(x.prozent) + ' % von ' + fmtNum(n('b2'), 6), copy: N(x.prozent)};
  } else if (tab === 'aend') {
    const x = P.aenderung(n('a3'), n('b3'));
    if (x) r = x.fehler ? {err: x.fehler} : {big: (x.prozent > 0 ? '+' : '') + N(x.prozent) + ' %', cap: x.prozent === 0 ? 'Keine Veränderung.' : 'Von ' + fmtNum(n('a3'), 6) + ' auf ' + fmtNum(n('b3'), 6) + ' ' + (x.prozent > 0 ? 'gestiegen' : 'gesunken') + ' um ' + N(Math.abs(x.diff)), copy: N(x.prozent)};
  } else if (tab === 'preis') {
    const m = f.pm, p = n('pr'), s = n('pp');
    if (m === 'rabatt' || m === 'auf') {
      const x = P.preis(p, s, m === 'rabatt' ? -1 : 1);
      if (x) r = {big: N(x.neu), cap: m === 'rabatt' ? 'Neuer Preis nach ' + fmtNum(s, 6) + ' % Rabatt' : 'Neuer Preis nach ' + fmtNum(s, 6) + ' % Aufschlag', rows: [[m === 'rabatt' ? 'Du sparst' : 'Aufschlag', N(x.diff)], ['Alter Preis', N(p)]], copy: N(x.neu)};
    } else if (m === 'plus') {
      const x = P.brutto(p, s);
      if (x) r = {big: N(x.brutto), cap: 'Brutto, also mit ' + fmtNum(s, 6) + ' % Steuer', rows: [['Netto', N(x.netto)], ['Steuer', N(x.steuer)]], copy: N(x.brutto)};
    } else {
      const x = P.netto(p, s);
      if (x) r = {big: N(x.netto), cap: 'Netto, also ohne ' + fmtNum(s, 6) + ' % Steuer', rows: [['Brutto', N(x.brutto)], ['Steuer darin', N(x.steuer)]], copy: N(x.netto)};
    }
  } else if (tab === 'mehr' && more === 'doppelt') {
    const x = P.doppelt(n('d1'), n('d2'), n('d3'));
    if (x) r = {big: N(x.neu), cap: 'Preis nach ' + fmtNum(n('d2'), 6) + ' % und dann ' + fmtNum(n('d3'), 6) + ' % Rabatt', rows: [['Insgesamt gespart', N(x.gespart)], ['Das entspricht einem Rabatt von', N(x.gesamt) + ' %']], copy: N(x.neu)};
  } else if (tab === 'mehr' && more === 'marge') {
    const x = P.marge(n('e1'), n('e2'));
    if (x) r = x.fehler ? {err: x.fehler} : {big: N(x.marge) + ' %', cap: 'Marge: Anteil des Gewinns am Verkaufspreis', rows: [['Gewinn', N(x.gewinn)], ['Aufschlag auf den Einkauf', N(x.aufschlag) + ' %']], copy: N(x.marge)};
  } else if (tab === 'mehr' && more === 'zins') {
    const x = P.zins(n('z1') || 0, n('z2'), n('z3'), isNaN(n('z4')) && !f.z4.trim() ? 0 : n('z4'));
    if (x && !isNaN(n('z2')) && !isNaN(n('z3'))) r = x.fehler ? {err: x.fehler} : {big: N(x.ende), cap: 'Endbetrag nach ' + fmtNum(n('z3'), 2) + ' Jahren', rows: [['Eingezahlt', N(x.eingezahlt)], ['Zinsen', N(x.zinsen)]], copy: N(x.ende)};
  } else if (tab === 'mehr' && more === 'teilen') {
    const x = P.teilen(n('t1'), n('t2'), n('t3'));
    if (x) r = x.fehler ? {err: x.fehler} : {big: N(x.proKopf), cap: 'pro Person bei ' + fmtNum(n('t3'), 0) + ' ' + (n('t3') === 1 ? 'Person' : 'Personen'), rows: [['Trinkgeld', N(x.trinkgeld)], ['Gesamt', N(x.gesamt)]], copy: N(x.proKopf)};
  } else if (tab === 'mehr') {
    const x = P.grundwert(n('a5'), n('p5'));
    if (x) r = x.fehler ? {err: x.fehler} : {big: N(x.basis), cap: fmtNum(n('a5'), 6) + ' sind ' + fmtNum(n('p5'), 6) + ' % von ' + N(x.basis), copy: N(x.basis)};
  }
  const num = (label, k, ph) => html`<${Text} label=${label} v=${f[k]} set=${set(k)} inputmode="decimal" autocomplete="off" placeholder=${ph || '0'} class=${f[k] && isNaN(n(k)) ? 'warn' : ''}/>`;

  const tabs = [{id: 'von', label: '% von', icon: 'percent'}, {id: 'anteil', label: 'Anteil', icon: 'list'}, {id: 'aend', label: 'Änderung', icon: 'refresh'}, {id: 'preis', label: 'Preis', icon: 'euro'}];
  if (adv) tabs.push({id: 'mehr', label: 'Mehr', icon: 'sliders'});
  const panels = {
    von: html`<div><div class="g2">${num('Prozent', 'p1', '19')}${num('Grundwert', 'b1', '250')}</div><p class="hint">Beispiel: 19 % von 250 sind 47,50.</p></div>`,
    anteil: html`<div><div class="g2">${num('Teil', 'a2', '30')}${num('Ganzes', 'b2', '120')}</div><p class="hint">Beispiel: 30 von 120 sind 25 %.</p></div>`,
    aend: html`<div><div class="g2">${num('Vorher', 'a3', '80')}${num('Nachher', 'b3', '100')}</div><p class="hint">Beispiel: von 80 auf 100 sind +25 %.</p></div>`,
    preis: html`<div><${Seg} label="Was möchtest du berechnen?" v=${f.pm} set=${v => { set('pm')(v); if (v === 'plus' || v === 'minus') { if (!(f.pp === '19' || f.pp === '7')) set('pp')('19'); } }} opts=${[['rabatt', 'Rabatt'], ['auf', 'Aufschlag'], ['plus', '+ MwSt.'], ['minus', '− MwSt.']]}/>
      <div class="g2">${num(f.pm === 'minus' ? 'Brutto-Preis' : f.pm === 'plus' ? 'Netto-Preis' : 'Preis', 'pr', '49,90')}${num(f.pm === 'plus' || f.pm === 'minus' ? 'Steuersatz in %' : 'Prozent', 'pp', '19')}</div>
      ${(f.pm === 'plus' || f.pm === 'minus') && html`<${Seg} label="Üblich in Deutschland" v=${f.pp} set=${set('pp')} opts=${[['19', '19 %'], ['7', '7 %'], ['0', '0 %']]}/>`}</div>`,
    mehr: html`<div><${Pick} label="Was?" v=${more} set=${setMore} opts=${MORE}/>
      ${more === 'rueck' ? html`<div class="g2">${num('Wert', 'a5', '38')}${num('Das sind … %', 'p5', '19')}</div><p class="hint">Beispiel: 38 sind 19 % von 200. Gesucht ist das Ganze.</p>`
      : more === 'doppelt' ? html`${num('Preis', 'd1', '100')}<div class="g2">${num('Erster Rabatt in %', 'd2', '20')}${num('Zweiter Rabatt in %', 'd3', '10')}</div><p class="hint">Zwei Rabatte von 20 % und 10 % sind zusammen nur 28 %, nicht 30 %.</p>`
      : more === 'marge' ? html`<div class="g2">${num('Einkaufspreis', 'e1', '60')}${num('Verkaufspreis', 'e2', '100')}</div><p class="hint">Marge ist der Gewinn im Verhältnis zum Verkaufspreis, Aufschlag im Verhältnis zum Einkaufspreis. Beide Preise netto eintragen.</p>`
      : more === 'zins' ? html`<div class="g2">${num('Startkapital', 'z1', '1000')}${num('Zins pro Jahr in %', 'z2', '3')}</div><div class="g2">${num('Jahre', 'z3', '10')}${num('Sparrate pro Monat', 'z4', '0')}</div><p class="hint">Die Zinsen werden jeden Monat gutgeschrieben, die Sparrate kommt am Monatsende dazu. Steuern und Gebühren sind nicht eingerechnet.</p>`
      : html`${num('Rechnungsbetrag', 't1', '84,50')}<div class="g2">${num('Trinkgeld in %', 't2', '10')}${num('Personen', 't3', '2')}</div>`}</div>`
  };
  const body = adv ? html`<div>${panels[tab]}<${Pick} label="Nachkommastellen" v=${dec} set=${setDec} opts=${['0', '1', '2', '3', '4', '6'].map(x => [x, x])}/></div>` : panels[tab];
  const go = async () => { if (r && r.copy) say(await copyText(r.copy) ? 'Ergebnis kopiert.' : 'Kopieren hat nicht geklappt. Markiere die Zahl von Hand.', true); };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work calc" key=${tab + more}>
      <div class="cap">${TITLES[tab === 'mehr' ? more : tab]}</div>
      ${r && r.err ? html`<div class="err" role="alert">${r.err}</div>`
        : r ? html`<div class="big" role="status">${r.big}</div><div class="cap">${r.cap}</div>${r.rows && html`<ul class="rows">${r.rows.map(x => html`<li><span>${x[0]}</span><b>${x[1]}</b></li>`)}</ul>`}`
        : html`<div class="big dim">–</div><div class="cap">Trag unten die Zahlen ein. Das Ergebnis erscheint sofort. Komma oder Punkt sind beide möglich.</div>`}
    </div>
    <div><button class="btn full" type="button" disabled=${!(r && r.copy)} onClick=${go}><${Icon} n="copy"/>Ergebnis kopieren</button></div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (tab === 'mehr') setTab('von'); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Prozent-Rechner" current="prozent-rechner.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${{...panels, [tab]: body}} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
