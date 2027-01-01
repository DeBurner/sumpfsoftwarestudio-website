/* Durchstich: Begriffe mit drei Stimmen, dazu Beugung, Artikel und Adjektiv-Endungen (window.SATZ).
   Jeder Begriff: n = Normal, a = Alpha, b = Boomer, x = wird nur erkannt. Fehlt a, spricht Alpha wie Normal. */
(function (root) {
  /* Verben: Grundform ich du er ihr Partizip. Eine Zahl weniger Tipparbeit: "*machen" = regelmäßig. */
  /* Alle Formen eines Verbs. Aus dem Formenlexikon (generationen-formen.js), sonst nach der Regel.
     p... = Vergangenheit: pich, pdu, per, pwir (auch "sie"), pihr. "inf" ist zugleich "wir". */
  const verb = s => {
    let teile = null;
    if (s[0] !== '*') teile = s.split(' ');
    const inf = teile ? teile[0] : s.slice(1), lex = root.FORMEN && root.FORMEN.verben.get(inf);
    const st = inf.replace(/e?n$/, ''), e = /[td]$/.test(st) ? 'e' : '', s2 = /[sßxz]$/.test(st) ? 't' : 'st';
    let f;
    if (lex) {
      const [ich, du, er, , ihr, pich, pdu, per, pwir, pihr, imp, , pp] = lex.formen;
      f = {inf, ich, du, er, ihr, pp, imp, pich, pdu, per, pwir, pihr};
    } else {
      const t = st + e + 't';
      f = {inf, imp: st + e, ich: st + 'e', du: st + e + s2, er: t, ihr: t, pp: /ieren$/.test(inf) ? st + 't' : /^(ver|be|er|zer|ent)/.test(inf) ? t : 'ge' + t,
        pich: t + 'e', pdu: t + 'est', per: t + 'e', pwir: t + 'en', pihr: t + 'et'};
    }
    if (teile) ['inf', 'ich', 'du', 'er', 'ihr', 'pp', 'imp'].forEach((k, i) => { if (teile[i]) f[k] = teile[i]; });
    return f;
  };
  const SLOTS = ['inf', 'ich', 'du', 'er', 'ihr', 'pp', 'pich', 'pdu', 'per', 'pwir', 'pihr'];  /* Befehlsform nur bei trennbaren Verben */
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
    {n: 'm Tag Tage'},
    {n: 'f Zeit Zeiten'},
    {n: 'm Abend Abende'},
    {n: 'm Urlaub Urlaube'},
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
    {n: ['schön+'], a: ['nice', 'stabil+'], b: ['fein+', 'dufte+']},
    {n: ['wunderschön+'], a: ['peak', 'stabil+'], b: ['herrlich+', 'bildschön+']},
    {n: ['gut+', 'toll+'], a: ['fire', 'stabil+', 'peak'], b: ['prima', 'dufte+', 'erste Sahne'], x: ['cool+', 'geil+', 'fett+', 'hammer', 'nice+', 'mega', 'klasse', 'spitze']},
    {n: ['schlecht+'], a: ['mid', 'cringe'], b: ['unter aller Sau', 'lausig+'], x: ['ätzend+', 'öde+', 'lame', 'mies+']},
    {n: ['lecker+'], a: ['bussin'], b: ['köstlich+', 'eine Wucht']},
    {n: ['seltsam+', 'komisch+'], a: ['sus', 'weird+'], b: ['sonderbar+', 'nicht ganz koscher'], x: ['merkwürdig+']},
    {n: ['ahnungslos+'], a: ['lost'], b: ['auf dem Schlauch']},
    {n: ['müde+'], a: ['durch', 'cooked'], b: ['fix und fertig', 'hundemüde+'], x: ['k.o.']},
    {n: ['teuer'], b: ['gepfeffert+', 'happig+']},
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

  /* Trennbare Verben: p = Vorsilbe, n = Formen ohne Vorsilbe (inf ich du er ihr pp Befehl).
     Ziel je Stimme: v = neues Verb, t = was ans Satzende kommt. Ohne Ziel bleibt alles wie es ist. */
  const SEIN = 'sein bin bist ist seid gewesen sei';
  const T = [
    {p: 'an', n: 'geben gebe gibst gibt gebt gegeben gib', a: {v: '*flexen'}, b: {v: 'hauen haue haust haut haut gehauen hau', t: 'auf die Pauke'}},
    {p: 'mit', n: 'kommen komme kommst kommt kommt gekommen komm', a: {v: SEIN, t: 'am Start'}, b: {v: SEIN, t: 'mit von der Partie'}},
    {p: 'auf', n: '*räumen', b: {v: 'bringen bringe bringst bringt bringt gebracht bring', t: 'auf Vordermann'}},
    {p: 'ein', n: '*kaufen', b: {v: '*machen', t: 'Besorgungen'}},
    {p: 'auf', n: 'stehen stehe stehst steht steht gestanden steh', b: {v: 'kommen komme kommst kommt kommt gekommen komm', t: 'aus den Federn'}},
    {p: 'ab', n: '*hauen', a: {v: '*dippen'}, b: {v: '*machen', t: 'die Fliege'}},
    {p: 'zu', n: '*hören', ohneObjekt: true, b: {v: '*spitzen', t: 'die Ohren'}},
    {p: 'aus', n: '*rasten', a: {v: 'haben habe hast hat habt gehabt hab', t: 'einen Crashout'}, b: {v: 'gehen gehe gehst geht geht gegangen geh', t: 'an die Decke'}},
    {p: 'an', n: 'rufen rufe rufst ruft ruft gerufen ruf', b: {v: '*holen', t: 'an die Strippe'}}
  ];
  /* Feste Wendungen: x = erkannte Fassungen ("*" = bis zu drei Wörter), a/b = Auswahl. */
  const R = [
    {x: ['schön dich zu sehen', 'schön dich zu treffen'], a: ['nice dich zu sehen'], b: ['dass man dich auch mal wieder sieht', 'schön, dich mal wieder zu Gesicht zu kriegen']},
    {x: ['ich wünsche dir viel Glück', 'ich wünsch dir viel Glück'], a: ['good luck'], b: ['ich drück dir die Daumen', 'Hals- und Beinbruch']},
    {x: ['viel Glück', 'viel Erfolg'], a: ['good luck'], b: ['toi, toi, toi', 'Hals- und Beinbruch']},
    {x: ['hab eine schöne Zeit', 'habe eine schöne Zeit', "hab 'ne schöne Zeit"], a: ['hab ne stabile Zeit', 'enjoy'], b: ['lass es dir gut gehen', 'mach dir ein paar schöne Stunden']},
    {x: ['schönen Tag noch', 'hab einen schönen Tag', 'einen schönen Tag noch'], a: ['hau rein', 'ciao'], b: ['halt die Ohren steif']},
    {x: ['wie schön dass du mich besuchst', 'wie schon dass du mich besuchst', 'schön dass du mich besuchst'], a: ['nice, dass du vorbeikommst', 'W, dass du da bist'], b: ['was für ein Glanz in meiner Hütte']},
    {x: ['wie schön dass du da bist', 'schön dass du da bist'], a: ['W, dass du da bist'], b: ['was für ein Glanz in meiner Hütte']},
    {x: ['bist du dir sicher', 'bist du sicher'], a: ['bist du safe', 'fr'], b: ['Hand aufs Herz', 'ganz ohne Flachs']},
    {x: ['guten Morgen'], a: ['Morgen, Bro'], b: ['einen wunderschönen guten Morgen']},
    {x: ['guten Tag', 'hallo'], a: ['yo', 'hey'], b: ['Tach auch', 'grüß dich']},
    {x: ['gute Nacht', 'schlaf gut'], a: ['gn8'], b: ['ab in die Falle', 'träum was Schönes']},
    {x: ['auf Wiedersehen', 'tschüss', 'tschüs'], a: ['ciao', 'hau rein'], b: ['tschüssikowski', 'bis denne, Antenne']},
    {x: ['bis bald', 'bis später'], a: ['see ya'], b: ['bis die Tage', 'man sieht sich']},
    {x: ['vielen Dank', 'danke schön', 'dankeschön', 'danke'], a: ['thx', 'korrekt von dir'], b: ['verbindlichsten Dank', 'dankeschön mit Sahnehäubchen']},
    {x: ['tut mir leid', 'Entschuldigung'], a: ['sorry', 'my bad'], b: ['nichts für ungut']},
    {x: ['keine Sorge', 'kein Problem'], a: ['alles gut', 'no stress'], b: ['keine Bange', 'kein Thema']},
    {x: ['auf jeden Fall', 'natürlich'], a: ['safe'], b: ['na logo', 'aber hallo']},
    {x: ['auf keinen Fall'], a: ['safe nicht'], b: ['nicht um die Bohne', 'kommt nicht in die Tüte']},
    {x: ['vielleicht'], a: ['maybe'], b: ['unter Umständen']},
    {x: ['echt jetzt', 'wirklich jetzt'], a: ['fr', 'no cap'], b: ['ist nicht wahr', 'mach keine Sachen']},
    {x: ['das stimmt'], a: ['real', 'fr'], b: ['da ist was dran', 'wo du recht hast, hast du recht']},
    {x: ['ich habe Hunger', 'ich hab Hunger'], a: ['ich hab Hunger, Digga'], b: ['mir knurrt der Magen']},
    {x: ['mir ist langweilig'], a: ['ich bin so bored'], b: ['mir fällt die Decke auf den Kopf']},
    {x: ['ich freue mich', 'ich freu mich'], a: ['ich bin hyped'], b: ['ich freu mich wie Bolle']},
    {x: ['alles Gute zum Geburtstag', 'herzlichen Glückwunsch zum Geburtstag'], a: ['HBD', 'alles Gute, Bro'], b: ['hoch sollst du leben']},
    {x: ['mir ist das egal'], a: ['mich juckt das null'], b: ['mir ist das Jacke wie Hose', 'mir ist das Wurst']},
    {x: ['das ist mir egal'], a: ['das juckt mich null'], b: ['das ist mir Jacke wie Hose', 'das ist mir Wurst']},
    {x: ['ist mir egal'], a: ['juckt mich null'], b: ['ist mir schnurz', 'ist mir Wurst']},
    {x: ['das glaube ich dir nicht', 'das glaub ich dir nicht', 'das glaube ich nicht', 'das glaub ich nicht'], a: ['das ist doch Cap', 'Cap'], b: ['das kannst du deiner Großmutter erzählen', 'wer’s glaubt, wird selig']},
    {x: ['beeil dich', 'beeilt euch'], a: ['yallah'], b: ['nun aber dalli', 'mach mal hinne']},
    {x: ['spät dran'], a: ['late'], b: ['auf den letzten Drücker unterwegs']},
    {x: ['bin in * verliebt'], a: ['hab einen Crush auf *'], b: ['hab mich in * verguckt']},
    {x: ['bist in * verliebt'], a: ['hast einen Crush auf *'], b: ['hast dich in * verguckt']},
    {x: ['ist in * verliebt'], a: ['hat einen Crush auf *'], b: ['hat sich in * verguckt']},
    {x: ['einen Fehler gemacht'], a: ['ein L kassiert'], b: ['einen Bock geschossen']},
    {x: ['gefällt mir nicht'], a: ['feier ich nicht'], b: ['sagt mir nicht zu']},
    {x: ['gefallen mir nicht'], a: ['feier ich nicht'], b: ['sagen mir nicht zu']},
    {x: ['gefällt mir'], a: ['feier ich'], b: ['sagt mir zu', 'hat es mir angetan']},
    {x: ['gefallen mir'], a: ['feier ich'], b: ['sagen mir zu', 'haben es mir angetan']},
    {x: ['Glückwunsch', 'herzlichen Glückwunsch'], a: ['W', 'GG'], b: ['alle Achtung', 'Hut ab']},
    {x: ['was ist los'], a: ['was geht'], b: ['wo drückt der Schuh']},
    {x: ['wie geht es dir', 'wie gehts dir', "wie geht's dir"], a: ['was geht'], b: ['na, wie isses', 'alles senkrecht']},
    {x: ['macht nichts'], a: ['alles gut'], b: ['halb so wild', 'Schwamm drüber']},
    {x: ['ich habe keine Lust', 'ich hab keine Lust'], a: ['kein Bock'], b: ['mir steht nicht der Sinn danach']}
  ];

  /* Zuordnungen aus generationen-wortschatz.js dazunehmen. Was oben von Hand steht, hat Vorrang. */
  const zeilen = art => ((root.WORTSCHATZ || {})[art] || '').trim().split('\n').filter(Boolean).map(z => z.split('|'));
  for (const [w, a, b] of zeilen('nomen')) {
    const lex = root.FORMEN && root.FORMEN.nomen.get(w);
    if (!lex || N.some(c => c.n.split(' ')[1] === w)) continue;
    N.push({n: [lex.kenn, lex.formen[0], lex.formen[4] || lex.formen[0]].join(' '), a: a || undefined, b: b || undefined});
  }
  for (const [w, a, b] of zeilen('verben')) if (!V.some(c => c.n === '*' + w || c.n.startsWith(w + ' '))) V.push({n: '*' + w, a: a ? '*' + a : undefined, b: b ? '*' + b : undefined});
  for (const [w, a, b] of zeilen('adjektive')) if (!A.some(c => c.n.includes(w))) A.push({n: [w], a: a ? a.split(';') : undefined, b: b ? b.split(';') : undefined});

  const ENDEN = ['', 'e', 'er', 'es', 'en', 'em'];
  const beuge = (w, e) => !e ? w : w.endsWith('e') ? w + e.slice(1) : /bel$/.test(w) ? w.slice(0, -2) + 'l' + e : w + e;
  const klein = s => s.toLocaleLowerCase('de-DE').replace(/(\p{L})\1{2,}/gu, '$1$1');
  const toks = s => s.match(/[\p{L}\p{N}']+/gu) || [];
  const STIMMEN = {normal: 'n', alpha: 'a', boomer: 'b'};

  /* Verzeichnis: Wortfolge -> mögliche Bedeutungen */
  const IDX = new Map();
  const merke = (form, e) => { const k = toks(klein(form)).join(' '); if (!k) return; (IDX.get(k) || IDX.set(k, []).get(k)).push(e); };
  const liste = v => v === undefined ? [] : [].concat(v);
  for (const c of V) for (const s of [c.n, c.a, c.b, ...liste(c.x)].filter(Boolean)) {
    const f = verb(s); for (const slot of SLOTS) if (f[slot]) merke(f[slot], {art: 'v', c, slot});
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
  /* "so" wird nur ausgegeben, nie als Verstärker erkannt */
  for (const c of W) for (const s of [...c.n, ...c.a, ...c.b, ...c.x]) if (s !== 'so') merke(s, {art: 'w', c});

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

  const AKK = /^(habe|hab|hast|hat|haben|habt|hatte|hatten|brauche|brauchst|braucht|sehe|siehst|sieht|sah|sahen|esse|isst|essen|aß|aßen|nehme|nimmt|nahm|nahmen|finde|findet|fand|fanden|suche|sucht|suchte|suchten|will|möchte|kaufe|kaufst|kauft)$/i;
  const HABEN = /^(habe|hab|hast|hat|haben|habt|hatte|hattest|hatten|bin|bist|ist|sind|seid|war|warst|waren|wurde|wurden)$/i;

  /* Gibt Textstücke zurück: {t, neu} */
  function sprich(text, stimme, zufall = Math.random) {
    const S = STIMMEN[stimme], t = []; let pos = 0;
    for (const m of text.matchAll(/[\p{L}\p{N}']+/gu)) { t.push({w: m[0], davor: text.slice(pos, m.index), aus: m[0], neu: false}); pos = m.index + m[0].length; }
    const rest = text.slice(pos), benutzt = new Set();
    const wahl = l => { const frei = l.filter(x => !benutzt.has(x)), q = frei.length ? frei : l, w = q[Math.floor(zufall() * q.length)]; benutzt.add(w); return w; };
    const anfang = i => i === 0 || /[.!?…]\s*["„“»]?$/.test(t[i].davor);

    wendungen();
    trennbare();
    for (let i = 0; i < t.length;) {
      if (t[i].fest) { i++; continue; }
      let n = 4, treffer = null;
      for (; n > 0; n--) {
        if (i + n > t.length || t.slice(i, i + n).some((x, k) => x.fest || (k && !/^[\s\-.]*$/.test(x.davor)))) continue;
        treffer = IDX.get(t.slice(i, i + n).map(x => klein(x.w)).join(' '));
        if (treffer) break;
      }
      if (!treffer) { i++; continue; }
      /* Mehrdeutig: großgeschrieben mitten im Satz = Hauptwort */
      const gross = /^\p{Lu}/u.test(t[i].w);
      let e = treffer.find(x => x.art === 'n' && gross) || treffer.find(x => x.art !== 'n') || treffer[0];
      if (e.art === 'n' && !gross && treffer.some(x => x.art !== 'n')) e = treffer.find(x => x.art !== 'n');
      /* Mitten im Satz großgeschrieben ist kein Verb */
      if (e.art === 'v' && gross && !anfang(i)) { i += n; continue; }
      if (e.art === 'a' && gross && !anfang(i) && n === 1 && !(t[i + 1] && /^\p{Lu}/u.test(t[i + 1].w))) { i += n; continue; }
      if (e.art === 'v') {
        if (e.c.n.startsWith('gehen') && /\p{L}{3,}en$/u.test(t[ende(i)].w) && ende(i) > i && /^\p{Ll}/u.test(t[ende(i)].w) && !t[ende(i)].fest) { i += n; continue; }
        if (e.c.n.startsWith('gehen') && ende(i) > i && t.slice(i + 1, ende(i) + 1).some(x => /kaufen|Besorgungen|machen/i.test(x.aus))) { i += n; continue; }
        const slots = treffer.filter(x => x.art === 'v' && x.c === e.c).map(x => x.slot);
        const vorher = t.slice(0, i).map(x => x.w), du = vorher.slice(-2).concat(t[i + 1] ? t[i + 1].w : '').some(w => /^du$/i.test(w));
        const slot = slots.includes('pp') && vorher.some(w => HABEN.test(w)) ? 'pp' : (du && ['du', 'pdu'].find(k => slots.includes(k))) || ['inf', 'er', 'pwir', 'per'].find(k => slots.includes(k)) || slots[0];
        const f = e.c[S] || e.c.n;
        setze(i, n, verb(f)[slot]);
      } else if (e.art === 'n') {
        hauptwort(i, n, e);
      } else if (e.art === 'a') {
        const l = [].concat(e.c[S] || e.c.n);
        const davorWort = i > 0 ? t[i - 1].w : '';
        const folgt = t[i + n] && IDX.get(klein(t[i + n].w)) || [];
        const vorNomen = folgt.some(x => x.art === 'n') && (/^\p{Lu}/u.test(t[i + n].w) || folgt.every(x => x.art === 'n'));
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

    function wendungen() {
      if (S === 'n') return;
      for (const r of R) for (const muster of r.x) {
        const p = muster.split(' ').map(w => w === '*' ? '*' : klein(toks(w).join(' ')));
        for (let i = 0; i < t.length; i++) {
          let j = i, luecke = null, ok = true;
          for (let k = 0; k < p.length && ok; k++) {
            const dicht = () => t[j] && !t[j].fest && (j === i || /^[\s\-',]*$/.test(t[j].davor));
            if (p[k] === '*') {
              const a = j; while (dicht() && j - a < 3 && klein(t[j].w) !== p[k + 1]) j++;
              luecke = [a, j]; ok = j > a; continue;
            }
            const teile = p[k].split(' ');
            for (const w of teile) { if (ok && dicht() && klein(t[j].w) === w) j++; else ok = false; }
          }
          if (!ok) continue;
          const neu = wahl(r[S]);
          if (!luecke) { setze(i, j - i, neu); for (let k = i; k < j; k++) t[k].fest = true; continue; }
          const [vor, nach = ''] = neu.split('*').map(x => x.trim()), [a, b] = luecke;
          setze(i, a - i, vor);
          for (let k = i; k < a; k++) t[k].fest = true;
          if (nach) setze(b, j - b, nach); else for (let k = b; k < j; k++) { t[k].aus = ''; t[k].davor = ''; }
          for (let k = b; k < j; k++) t[k].fest = true;
        }
      }
    }

    /* Ende des Teilsatzes: Satzzeichen oder "und/aber/oder/weil" */
    function ende(i) {
      let j = i;
      while (j + 1 < t.length && /^[\s\-]*$/.test(t[j + 1].davor) && !/^(und|aber|oder|weil|denn)$/i.test(t[j + 1].w)) j++;
      return j;
    }
    function trennbare() {
      if (S === 'n') return;  /* bei "Deutsch" bleibt der Satzbau, wie er ist */
      for (const c of T) {
        const ziel = c[S]; if (!ziel) continue;
        const quelle = verb(c.n), neu = verb(ziel.v), schwanz = ziel.t || '';
        for (let i = 0; i < t.length; i++) {
          if (t[i].fest) continue;
          const w = klein(t[i].w), vorher = t.slice(0, i).map(x => x.w);
          /* zusammengeschrieben: angeben, angegeben, (weil er) angibt */
          const ganz = ['inf', 'pp', 'er', 'du'].find(k => klein(c.p + quelle[k]) === w);
          if (ganz) {
            setze(i, 1, (schwanz ? schwanz + ' ' : '') + neu[ganz]); t[i].fest = true; continue;
          }
          const j = ende(i);
          if (c.ohneObjekt && t.slice(i + 1, j).some(x => /^(mir|dir|ihm|ihr|uns|euch|ihnen|dem|der|einem|einer)$/i.test(x.w))) continue;
          if (j === i || t[j].fest || klein(t[j].w) !== c.p) continue;
          const formen = ['inf', 'ich', 'du', 'er', 'ihr', 'imp'].filter(k => quelle[k] && klein(quelle[k]) === w);
          if (!formen.length) continue;
          const start = i === 0 || /[.!?]/.test(t[i].davor) || /^bitte$/i.test(t[i - 1].w);
          const du = t.slice(Math.max(0, i - 2), i + 2).some(x => /^du$/i.test(x.w));
          const slot = start && formen.includes('imp') && !du ? 'imp' : du && formen.includes('du') ? 'du'
            : ['inf', 'er', 'ich', 'du', 'ihr', 'imp'].find(k => formen.includes(k));
          setze(i, 1, neu[slot]); t[i].fest = true;
          t[j].aus = schwanz; t[j].neu = true; t[j].fest = true;
          if (!schwanz) t[j].davor = '';
        }
      }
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
