/* Durchstich: Begriffe mit drei Stimmen, dazu Beugung, Artikel und Adjektiv-Endungen (window.SATZ).
   Jeder Begriff: n = Normal, a = Alpha, b = Boomer, x = wird nur erkannt. Fehlt a, spricht Alpha wie Normal. */
(function (root) {
  /* Verben: Grundform ich du er ihr Partizip. Eine Zahl weniger Tipparbeit: "*machen" = regelmäßig. */
  const verb = s => {
    if (s[0] !== '*') { const [inf, ich, du, er, ihr, pp] = s.split(' '); return {inf, ich, du, er, ihr, pp}; }
    const inf = s.slice(1), st = inf.replace(/e?n$/, ''), e = /[td]$/.test(st) ? 'e' : '', s2 = /[sßxz]$/.test(st) ? 't' : 'st';
    return {inf, ich: st + 'e', du: st + e + s2, er: st + e + 't', ihr: st + e + 't',
      pp: /ieren$/.test(inf) ? st + 't' : 'ge' + st + e + 't'};
  };
  const V = [
    {n: '*arbeiten', a: '*hustlen', b: '*malochen', x: ['*schuften']},
    {n: 'essen esse isst isst esst gegessen', a: '*snacken', b: '*futtern', x: ['*spachteln', '*mampfen']},
    {n: 'verstehen verstehe verstehst versteht versteht verstanden', a: '*checken', b: '*kapieren', x: ['*raffen', '*schnallen']},
    {n: 'schlafen schlafe schläfst schläft schlaft geschlafen', b: '*ratzen', x: ['*pennen']},
    {n: '*angeben', b: '*protzen', a: '*flexen'},
    {n: '*feiern', b: '*schwofen'},
    {n: '*reden', b: '*quasseln', a: '*yappen', x: ['*labern', '*quatschen']},
    {n: '*lernen', b: '*büffeln', a: '*grinden', x: ['*pauken']},
    {n: 'gehen gehe gehst geht geht gegangen', b: '*tigern', x: ['*latschen']},
    {n: '*schauen', b: '*glotzen', x: ['*gucken']}
  ].filter(v => !v.n.startsWith('*angeben'));
  /* Hauptwörter: Geschlecht Einzahl Mehrzahl */
  const N = [
    {n: 'm Freund Freunde', a: 'm Bro Bros', b: 'm Kumpel Kumpels', x: ['m Homie Homies', 'm Spezi Spezis']},
    {n: 'n Haus Häuser', b: 'f Bude Buden'},
    {n: 'n Zimmer Zimmer', b: 'f Bude Buden'},
    {n: 'n Auto Autos', b: 'f Karre Karren', a: 'n Auto Autos'},
    {n: 'm Lehrer Lehrer', b: 'm Pauker Pauker'},
    {n: 'f Schule Schulen', b: 'f Penne Pennen'},
    {n: 'n Handy Handys', b: 'n Taschentelefon Taschentelefone'},
    {n: 'm Schuh Schuhe', b: 'm Treter Treter', a: 'm Sneaker Sneaker'},
    {n: 'm Film Filme', b: 'm Streifen Streifen'},
    {n: 'f Feier Feiern', a: 'f Party Partys', b: 'f Sause Sausen', x: ['f Fete Feten']},
    {n: 'n Essen Essen', a: 'n Food Food', b: 'm Schmaus Schmäuse', x: []},
    {n: 'n Geld Gelder', a: 'f Para Para', b: 'm Zaster Zaster', x: ['f Kohle Kohlen', 'f Knete Kneten', 'pl Moneten Moneten']},
    {n: 'f Kleidung Kleidungen', a: 'n Fit Fits', b: 'f Kluft Klüfte', x: ['n Outfit Outfits', 'pl Klamotten Klamotten']},
    {n: 'm Dummkopf Dummköpfe', a: 'm Bot Bots', b: 'm Dussel Dussel', x: ['m Vollpfosten Vollpfosten', 'm Honk Honks']}
  ];
  /* Eigenschaftswörter: "+" bekommt Endungen. st = Stärke für Abwechslung nicht nötig, der Vorrat steht in Listen. */
  const A = [
    {n: ['gut+', 'toll+'], a: ['fire', 'stabil+', 'peak'], b: ['prima', 'dufte+', 'erste Sahne'], x: ['cool+', 'geil+', 'fett+', 'hammer', 'nice+', 'mega', 'klasse', 'spitze']},
    {n: ['schlecht+'], a: ['mid', 'cringe'], b: ['unter aller Sau', 'lausig+'], x: ['ätzend+', 'öde+', 'lame', 'mies+']},
    {n: ['lecker+'], a: ['bussin'], b: ['köstlich+', 'eine Wucht']},
    {n: ['seltsam+', 'komisch+'], a: ['sus', 'weird+'], b: ['sonderbar+', 'nicht ganz koscher'], x: ['merkwürdig+']},
    {n: ['ahnungslos+'], a: ['lost'], b: ['auf dem Schlauch']},
    {n: ['müde+'], a: ['durch', 'cooked'], b: ['fix und fertig', 'hundemüde+'], x: ['k.o.']},
    {n: ['teuer'], a: ['wild+'], b: ['gepfeffert+', 'happig+']},
    {n: ['langweilig+'], a: ['mid'], b: ['stinklangweilig+', 'zum Einschlafen']},
    {n: ['unglaublich+'], a: ['wild+', 'insane'], b: ['allerhand'], x: ['krass+', 'heftig+']}
  ];
  /* Kleine Wörter und feste Wendungen */
  const W = [
    {n: ['sehr'], a: ['komplett', 'so'], b: ['mordsmäßig', 'unheimlich'], x: ['voll', 'übelst', 'mega', 'lowkey', 'total']},
    {n: ['ja'], a: ['safe'], b: ['jawohl'], x: ['jo']},
    {n: ['los'], a: ['yallah'], b: ['dalli, dalli'], x: ['zack, zack']},
    {n: ['ehrlich'], a: ['no cap'], b: ['ohne Flachs'], x: ['ungelogen']},
    {n: ['mir egal'], a: ['juckt nicht'], b: ['mir Wurst', 'mir Jacke wie Hose'], x: ['mir schnuppe']},
    {n: ['keine Ahnung'], a: ['kein Plan'], b: ['keinen blassen Schimmer'], x: ['keinen Peil', 'null Plan']},
    {n: ['beruhige dich'], a: ['chill mal'], b: ['nun mal halblang'], x: ['komm runter']},
    {n: ['Mensch'], a: ['Digga', 'Bro'], b: ['Mensch Meier', 'alter Schwede'], x: ['Alter', 'Alda']}
  ];

  const ENDEN = ['', 'e', 'er', 'es', 'en', 'em'];
  const beuge = (w, e) => !e ? w : w.endsWith('e') ? w + e.slice(1) : w + e;
  const klein = s => s.toLocaleLowerCase('de-DE').replace(/(\p{L})\1{2,}/gu, '$1$1');
  const toks = s => s.match(/[\p{L}\p{N}']+/gu) || [];
  const STIMMEN = {normal: 'n', alpha: 'a', boomer: 'b'};

  /* Verzeichnis: Wortfolge -> mögliche Bedeutungen */
  const IDX = new Map();
  const merke = (form, e) => { const k = toks(klein(form)).join(' '); if (!k) return; (IDX.get(k) || IDX.set(k, []).get(k)).push(e); };
  const liste = v => v === undefined ? [] : [].concat(v);
  for (const c of V) for (const s of [c.n, c.a, c.b, ...liste(c.x)].filter(Boolean)) {
    const f = verb(s); for (const slot of ['inf', 'ich', 'du', 'er', 'ihr', 'pp']) merke(f[slot], {art: 'v', c, slot});
  }
  const nomen = s => { const [g, sg, pl] = s.split(' '); return {g, sg, pl}; };
  for (const c of N) for (const s of [c.n, c.a, c.b, ...liste(c.x)].filter(Boolean)) {
    const f = nomen(s);
    merke(f.sg, {art: 'n', c, g: f.g, zahl: f.g === 'pl' ? 'pl' : 'sg'});
    if (f.pl !== f.sg) merke(f.pl, {art: 'n', c, g: f.g, zahl: 'pl'});
    if (!/[ns]$/.test(f.pl)) merke(f.pl + 'n', {art: 'n', c, g: f.g, zahl: 'pl'});
  }
  for (const c of A) for (const s of [...c.n, ...liste(c.a), ...liste(c.b), ...liste(c.x)]) {
    const plus = s.endsWith('+'), w = plus ? s.slice(0, -1) : s;
    for (const end of plus ? ENDEN : ['']) merke(beuge(w, end), {art: 'a', c, end});
  }
  for (const c of W) for (const s of [...c.n, ...c.a, ...c.b, ...c.x]) merke(s, {art: 'w', c});

  /* Begleiter: Formen nach Fall (nom, akk, dat) und Geschlecht */
  const DER = {m: ['der', 'den', 'dem'], f: ['die', 'die', 'der'], n: ['das', 'das', 'dem'], pl: ['die', 'die', 'den']};
  const EIN = {m: ['', 'en', 'em'], f: ['e', 'e', 'er'], n: ['', '', 'em'], pl: ['e', 'e', 'en']};
  const STAMM = /^(ein|kein|mein|dein|sein|ihr|unser|euer)(e|en|em|er)?$/i;
  const wieVorher = (alt, neu) => /^\p{Lu}/u.test(alt) ? neu.charAt(0).toLocaleUpperCase('de-DE') + neu.slice(1) : neu;

  /* Fall aus dem alten Begleiter erschließen. Vor dem Wort entscheidet bei "die/das/ein" der Nominativ. */
  function begleiter(w, g) {
    const l = w.toLowerCase();
    let i = DER[g] && DER[g].indexOf(l);
    if (i >= 0) return {art: 'der', fall: i};
    const m = l.match(STAMM);
    if (m) { i = EIN[g].indexOf(m[2] || ''); if (i >= 0) return {art: 'ein', fall: i, stamm: m[1]}; }
    if (l === 'im' || l === 'am' || l === 'zum' || l === 'beim' || l === 'vom') return {art: 'prae', fall: 2, stamm: {im: 'in', am: 'an', zum: 'zu', beim: 'bei', vom: 'von'}[l]};
    if (l === 'zur') return {art: 'prae', fall: 2, stamm: 'zu'};
    return null;
  }
  function neuerBegleiter(alt, b, g) {
    let neu;
    if (b.art === 'der') neu = DER[g][b.fall];
    else if (b.art === 'ein') {
      if (g === 'pl' && b.stamm === 'ein') return '';
      const stamm = b.stamm === 'euer' && EIN[g][b.fall] ? 'eur' : b.stamm;
      neu = stamm + EIN[g][b.fall];
    } else {
      const kurz = {in: {m: 'im', n: 'im'}, an: {m: 'am', n: 'am'}, zu: {m: 'zum', n: 'zum', f: 'zur'}, bei: {m: 'beim', n: 'beim'}, von: {m: 'vom', n: 'vom'}}[b.stamm][g];
      neu = kurz || b.stamm + ' ' + DER[g][2];
    }
    return wieVorher(alt, neu);
  }
  /* Endung eines Eigenschaftsworts vor dem Hauptwort */
  function adjEndung(b, g) {
    if (g === 'pl') return b ? 'en' : 'e';
    if (!b) return {m: 'er', f: 'e', n: 'es'}[g];
    if (b.art === 'prae' || b.fall === 2) return 'en';
    if (b.fall === 1 && g === 'm') return 'en';
    if (b.art === 'der') return 'e';
    return {m: 'er', f: 'e', n: 'es'}[g];
  }

  const AKK = /^(habe|hab|hast|hat|haben|habt|hatte|hatten|brauche|brauchst|braucht|sehe|siehst|sieht|will|möchte|kaufe|kaufst|kauft)$/i;
  const HABEN = /^(habe|hab|hast|hat|haben|habt|hatte|hatten|bin|ist|sind)$/i;

  /* Gibt Textstücke zurück: {t, neu} */
  function sprich(text, stimme, zufall = Math.random) {
    const S = STIMMEN[stimme], t = []; let pos = 0;
    for (const m of text.matchAll(/[\p{L}\p{N}']+/gu)) { t.push({w: m[0], davor: text.slice(pos, m.index), aus: m[0], neu: false}); pos = m.index + m[0].length; }
    const rest = text.slice(pos), benutzt = new Set();
    const wahl = l => { const frei = l.filter(x => !benutzt.has(x)), q = frei.length ? frei : l, w = q[Math.floor(zufall() * q.length)]; benutzt.add(w); return w; };
    const anfang = i => i === 0 || /[.!?…]\s*["„“»]?$/.test(t[i].davor);

    for (let i = 0; i < t.length;) {
      let n = 4, treffer = null;
      for (; n > 0; n--) {
        if (i + n > t.length || t.slice(i + 1, i + n).some(x => !/^[\s\-.]*$/.test(x.davor))) continue;
        treffer = IDX.get(t.slice(i, i + n).map(x => klein(x.w)).join(' '));
        if (treffer) break;
      }
      if (!treffer) { i++; continue; }
      /* Mehrdeutig: großgeschrieben mitten im Satz = Hauptwort */
      const gross = /^\p{Lu}/u.test(t[i].w);
      let e = treffer.find(x => x.art === 'n' && gross) || treffer.find(x => x.art !== 'n') || treffer[0];
      if (e.art === 'n' && !gross && treffer.some(x => x.art !== 'n')) e = treffer.find(x => x.art !== 'n');
      if (e.art === 'v') {
        const slots = treffer.filter(x => x.art === 'v' && x.c === e.c).map(x => x.slot);
        const vorher = t.slice(0, i).map(x => x.w), du = vorher.slice(-2).concat(t[i + 1] ? t[i + 1].w : '').some(w => /^du$/i.test(w));
        const slot = slots.includes('pp') && vorher.some(w => HABEN.test(w)) ? 'pp' : du && slots.includes('du') ? 'du' : slots.includes('inf') ? 'inf' : slots.includes('er') ? 'er' : slots[0];
        const f = e.c[S] || e.c.n;
        setze(i, n, verb(f)[slot]);
      } else if (e.art === 'n') {
        hauptwort(i, n, e);
      } else if (e.art === 'a') {
        const l = [].concat(e.c[S] || e.c.n);
        const davorWort = i > 0 ? t[i - 1].w : '';
        const vorNomen = t[i + n] && (IDX.get(klein(t[i + n].w)) || []).some(x => x.art === 'n') && /^\p{Lu}/u.test(t[i + n].w);
        if (!vorNomen) { /* nicht vor einem Hauptwort: ohne Endung; vor Hauptwörtern regelt das hauptwort() */
          const danach = t[i + n], vorVerb = danach && (IDX.get(klein(danach.w)) || []).some(x => x.art === 'v');
          const passend = vorVerb ? l.filter(x => x.endsWith('+')) : l;
          if (!passend.length) { i += n; continue; }
          let w = wahl(passend).replace('+', '');
          if (w.startsWith('eine ') && /^(ein|eine)$/i.test(davorWort)) w = w.slice(5);
          setze(i, n, w);
        }
      } else {
        const l = t[i + n] && /^viel$/i.test(t[i + n].w) && e.c.a.includes('komplett') ? e.c[S].filter(x => x !== 'komplett') : e.c[S];
        setze(i, n, wahl(l));
      }
      i += n;
    }

    function setze(i, n, neu) {
      const alt = t.slice(i, i + n).map((x, k) => (k ? x.davor : '') + x.w).join('');
      if (klein(alt) === klein(neu)) return;
      t[i].aus = anfang(i) ? neu.charAt(0).toLocaleUpperCase('de-DE') + neu.slice(1) : neu;
      t[i].neu = true;
      for (let k = 1; k < n; k++) { t[i + k].aus = ''; t[i + k].davor = ''; }
    }

    function hauptwort(i, n, e) {
      const ziel = nomen(e.c[S] || e.c.n), g = ziel.g, zahl = g === 'pl' || e.zahl === 'pl' ? 'pl' : 'sg';
      const altG = e.zahl === 'pl' ? 'pl' : e.g;
      /* Begleiter steht direkt davor oder vor ein bis zwei Eigenschaftswörtern */
      let j = i - 1; const adj = [];
      while (j >= 0 && adj.length < 2) { const a = (IDX.get(klein(t[j].w)) || []).find(x => x.art === 'a'); if (!a) break; adj.push({j, a}); j--; }
      const b = j >= 0 && /^ *$/.test(t[j + 1].davor) ? begleiter(t[j].w, altG) : null;
      const neuG = zahl === 'pl' ? 'pl' : g;
      /* "kein/ein Geld": nom und akk klingen gleich. Nach haben & Co. ist es akk. */
      if (b && b.fall === 0 && DER[altG][0] === DER[altG][1] && t.slice(0, j).some((x, k) => AKK.test(x.w) && !t.slice(k + 1, j).some(y => /[.!?,]/.test(y.davor)))) b.fall = 1;
      if (b && (altG !== neuG)) { const w = neuerBegleiter(t[j].w, b, neuG); t[j].neu = w !== t[j].w; t[j].aus = w; if (!w) t[j + 1].davor = ''; }
      for (const {j: k, a} of adj) {
        const passend = [].concat(a.c[S] || a.c.n).filter(x => x.endsWith('+'));
        const quelle = passend.length ? passend : a.c.n.filter(x => x.endsWith('+'));
        if (!quelle.length) continue;
        const neu = beuge(wahl(quelle).slice(0, -1), adjEndung(b, neuG));
        if (klein(neu) !== klein(t[k].w)) { t[k].aus = wieVorher(t[k].w, neu); t[k].neu = true; }
      }
      let wort = zahl === 'pl' ? ziel.pl : ziel.sg;
      if (b && b.fall === 2 && zahl === 'pl' && !/[ns]$/.test(wort)) wort += 'n';
      setze(i, n, wort);
    }

    const teile = [];
    for (const x of t) { if (x.davor) teile.push({t: x.davor, neu: false}); if (x.aus) teile.push({t: x.aus, neu: x.neu}); }
    if (rest) teile.push({t: rest, neu: false});
    return teile;
  }

  root.SATZ = {sprich};
})(typeof window !== 'undefined' ? window : globalThis);
