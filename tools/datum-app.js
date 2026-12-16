/* Datums- und Altersrechner als App. Rechnet mit reinen Kalendertagen im Browser. */
import {html, render, useState, useEffect, Shell, Icon, Text, Pick, Seg, Toggle, useToast, register} from '../assets/app/app.js';
import {Fragment, rd, wr, copyText} from './common.js';

const MKEY = 'sw-datum-mode', D = window.DATUM;
const pl = (n, e, m) => n + ' ' + (n === 1 ? e : m);
const TITLES = {diff: 'Zeit zwischen zwei Daten', alter: 'Alter berechnen', plus: 'Datum plus oder minus', tag: 'Alles über einen Tag', frei: 'Gesetzliche Feiertage'};

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('diff');
  const t0 = D.iso(D.today());
  const [a, setA] = useState(t0), [b, setB] = useState(D.iso(D.addDays(D.today(), 30)));
  const [birth, setBirth] = useState(''), [stich, setStich] = useState(t0);
  const [start, setStart] = useState(t0), [sign, setSign] = useState('+'), [cnt, setCnt] = useState('30'), [unit, setUnit] = useState('d');
  const [hol, setHol] = useState(true), [land, setLand] = useState('DE'), [dayX, setDayX] = useState(t0), [yr, setYr] = useState(String(D.today().getUTCFullYear()));
  const [msg, say] = useToast(), H = hol ? land : false;
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);

  let r = null;
  if (tab === 'diff') {
    let x = D.parse(a), y = D.parse(b);
    if (x && y) {
      const neg = y < x; if (neg) [x, y] = [y, x];
      const n = D.days(x, y), p = D.ymd(x, y), parts = [];
      if (p.y) parts.push(pl(p.y, 'Jahr', 'Jahre')); if (p.m) parts.push(pl(p.m, 'Monat', 'Monate')); if (p.d || !parts.length) parts.push(pl(p.d, 'Tag', 'Tage'));
      r = {big: pl(n, 'Tag', 'Tage'), cap: parts.join(', ') + (neg ? ' (das zweite Datum liegt vor dem ersten)' : ''), copy: pl(n, 'Tag', 'Tage'),
        rows: [['Wochen', Math.floor(n / 7) + (n % 7 ? ' und ' + pl(n % 7, 'Tag', 'Tage') : '')], ['Monate', String(p.y * 12 + p.m) + (p.d ? ' und ' + pl(p.d, 'Tag', 'Tage') : '')]]};
      if (adv) r.rows.push(['Werktage (Mo bis Fr)', String(Math.abs(D.workdays(x, y, H))) + (hol ? ', ohne Feiertage' + (land === 'DE' ? '' : ' (' + D.LAENDER.find(l => l[0] === land)[1] + ')') : '')], ['Stunden', (n * 24).toLocaleString('de-DE')]);
    }
  } else if (tab === 'alter') {
    const x = D.parse(birth), y = D.parse(stich);
    if (x && y) {
      if (y < x) r = {err: 'Der Stichtag liegt vor dem Geburtsdatum.'};
      else {
        const g = D.age(x, y), parts = [pl(g.y, 'Jahr', 'Jahre'), pl(g.m, 'Monat', 'Monate'), pl(g.d, 'Tag', 'Tage')];
        r = {big: pl(g.y, 'Jahr', 'Jahre'), cap: parts.join(', '), copy: parts.join(', '),
          rows: [['Geboren an einem', D.WT[x.getUTCDay()]], ['Gelebte Tage', g.total.toLocaleString('de-DE')],
            [g.untilNext === 0 ? 'Heute ist Geburtstag' : 'Nächster Geburtstag (' + g.nextAge + ')', g.untilNext === 0 ? 'Alles Gute' : 'in ' + pl(g.untilNext, 'Tag', 'Tagen')]]};
        if (adv) r.rows.push(['Gelebte Wochen', Math.floor(g.total / 7).toLocaleString('de-DE')], ['Gelebte Stunden', (g.total * 24).toLocaleString('de-DE')]);
      }
    }
  } else if (tab === 'tag') {
    const x = D.parse(dayX);
    if (x) {
      const g = D.info(x), nh = D.nextHoliday(x, land), dn = nh ? D.days(x, nh.date) : 0;
      r = {big: g.weekday, cap: D.long(x), copy: D.long(x),
        rows: [['Kalenderwoche', g.week + ' / ' + g.weekYear], ['Tag im Jahr', g.dayOfYear + ' von ' + g.daysInYear + ' (noch ' + g.daysLeft + ')'], ['Quartal', g.quarter + '. Quartal'],
          [g.leap ? 'Schaltjahr' : 'Kein Schaltjahr', String(x.getUTCFullYear())], ['Ostersonntag', D.short(g.easter)],
          ...(nh ? [['Nächster Feiertag', nh.name + (dn === 0 ? ' (heute)' : ', in ' + pl(dn, 'Tag', 'Tagen'))]] : [])]};
    }
  } else if (tab === 'frei') {
    const y = Math.floor(+yr);
    if (/^\d{4}$/.test(yr.trim()) && y >= 1 && y <= 9999) {
      const h = D.holidays(y, land), ks = Object.keys(h).sort();
      r = {big: pl(ks.length, 'Feiertag', 'Feiertage'), cap: (D.LAENDER.find(l => l[0] === land) || [])[1] + ' · ' + y, copy: ks.map(k => D.short(D.parse(k)) + ' ' + h[k]).join('\n'),
        rows: ks.map(k => [h[k], D.WT[D.parse(k).getUTCDay()].slice(0, 2) + ', ' + D.short(D.parse(k)).slice(0, 6)])};
    } else r = {err: 'Trag ein Jahr mit vier Ziffern ein, zum Beispiel 2026.'};
  } else {
    const x = D.parse(start), k = Math.floor(+String(cnt).replace(',', '.'));
    if (x && isFinite(k) && String(cnt).trim() !== '') {
      const s = sign === '-' ? -1 : 1; let res;
      if (unit === 'd') res = D.addDays(x, s * k); else if (unit === 'w') res = D.addDays(x, s * k * 7); else if (unit === 'm') res = D.addMonths(x, s * k);
      else if (unit === 'y') res = D.addMonths(x, s * k * 12); else res = D.addWork(x, s * k, H);
      const wk = D.isoWeek(res);
      if (!isFinite(res.getTime()) || res.getUTCFullYear() < 1 || res.getUTCFullYear() > 9999) r = {err: 'Dieses Datum liegt zu weit weg.'};
      else r = {big: D.short(res), cap: D.long(res), copy: D.short(res), rows: [['Kalenderwoche', wk.week + ' / ' + wk.year], ['Abstand', pl(Math.abs(D.days(x, res)), 'Tag', 'Tage')]]};
    }
  }

  const tabs = [{id: 'diff', label: 'Differenz', icon: 'cal'}, {id: 'alter', label: 'Alter', icon: 'user'}, {id: 'plus', label: '+ / −', icon: 'plus'}, {id: 'tag', label: 'Tag', icon: 'clock'}, {id: 'frei', label: 'Frei', icon: 'sparkle'}];
  const landPick = html`<${Pick} label="Bundesland" v=${land} set=${setLand} opts=${D.LAENDER}/>`;
  const dateField = (label, v, set) => html`<${Text} label=${label} type="date" v=${v} set=${set} min="0001-01-01" max="9999-12-31"/>`;
  const panels = {
    diff: html`<div><div class="g2 dates">${dateField('Von', a, setA)}${dateField('Bis', b, setB)}</div>
      <button class="btn alt sm" type="button" onClick=${() => { setA(b); setB(a); }}><${Icon} n="swap"/>Tauschen</button>
      ${adv && html`<div style="margin-top:14px"><${Toggle} label="Bundesweite Feiertage nicht als Werktage zählen" v=${hol} set=${setHol}/>${landPick}<p class="hint">Ohne Auswahl zählen nur Feiertage, die in ganz Deutschland gelten.</p></div>`}</div>`,
    alter: html`<div><div class="g2 dates">${dateField('Geburtsdatum', birth, setBirth)}${dateField('Stichtag', stich, setStich)}</div>
      <p class="hint">Der Stichtag ist heute, wenn du ihn nicht änderst. Das Geburtsdatum wird nicht gespeichert.</p></div>`,
    plus: html`<div>${dateField('Startdatum', start, setStart)}
      <${Seg} label="Addieren oder abziehen?" v=${sign} set=${setSign} opts=${[['+', 'Plus'], ['-', 'Minus']]}/>
      <div class="g2"><${Text} label="Anzahl" v=${cnt} set=${setCnt} inputmode="numeric" autocomplete="off" placeholder="30"/>
        <${Pick} label="Einheit" v=${unit} set=${setUnit} opts=${[['d', 'Tage'], ['w', 'Wochen'], ['m', 'Monate'], ['y', 'Jahre']].concat(adv ? [['wd', 'Werktage']] : [])}/></div>
      ${adv && unit === 'wd' && html`<${Toggle} label="Feiertage überspringen" v=${hol} set=${setHol}/>${hol && landPick}`}</div>`,
    tag: html`<div>${dateField('Datum', dayX, setDayX)}<p class="hint">Zeigt Wochentag, Kalenderwoche, Tag im Jahr und den nächsten Feiertag. Welche Feiertage gelten, stellst du bei „Frei“ ein.</p></div>`,
    frei: html`<div><${Text} label="Jahr" v=${yr} set=${setYr} inputmode="numeric" autocomplete="off" maxlength="4" placeholder="2026"/>${landPick}
      <p class="hint">Enthalten sind die gesetzlichen Feiertage des Bundeslands. Feiertage, die nur in einzelnen Gemeinden gelten, fehlen. Alle Angaben ohne Gewähr.</p></div>`
  };

  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work calc" key=${tab}>
      <div class="cap">${TITLES[tab]}</div>
      ${r && r.err ? html`<div class="err" role="alert">${r.err}</div>`
        : r ? html`<div class="big" role="status">${r.big}</div><div class="cap">${r.cap}</div><ul class="rows">${r.rows.map(x => html`<li><span>${x[0]}</span><b>${x[1]}</b></li>`)}</ul>`
        : html`<div class="big dim">–</div><div class="cap">${tab === 'alter' ? 'Wähle unten dein Geburtsdatum.' : tab === 'plus' ? 'Trag unten Startdatum und Anzahl ein.' : tab === 'tag' ? 'Wähle unten ein Datum.' : tab === 'frei' ? 'Trag unten ein Jahr ein.' : 'Wähle unten zwei Daten.'}</div>`}
    </div>
    <div><button class="btn full" type="button" disabled=${!(r && r.copy)} onClick=${async () => say(await copyText(r.copy) ? (tab === 'frei' ? 'Liste kopiert.' : 'Ergebnis kopiert.') : 'Kopieren hat nicht geklappt.', true)}><${Icon} n="copy"/>Ergebnis kopieren</button></div>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => { setAdv(!adv); if (unit === 'wd') setUnit('d'); }} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Datum" current="datumsrechner.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${setTab}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
