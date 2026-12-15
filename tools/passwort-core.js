/* Passwort- und Passphrasen-Erzeugung ohne Oberfläche. Zufall kommt aus crypto.getRandomValues (nie Math.random). */
(function (root) {
  'use strict';
  var WORDS = ('abend acker adler affe alarm alpen ampel angel apfel arzt asche ast auto axt bach baer ball band bank bart baum becher beere beet berg besen bett biene birne blatt blau blech blitz blume boden bohne boot brand brief brot bruch brunnen buch burg bus busch dach dackel damm daumen decke dorf draht drache dusche ebene ecke efeu eiche eimer eis elch engel ente erbse erde esel essig eule fabrik faden fahne falke farbe feder fee feld fenster ferien fest feuer fisch flagge fleck flug fluss forst fracht frosch frucht fuchs gabel gans garten gast gelb gerste geist glas glocke gold gras grau gruen gurke haar hafen hahn hai hammer hand hase haus heide helm herbst hering hirsch hitze hobel holz honig hose hubschrauber huhn hund hut igel insel jacke jagd jahr kabel kaefer kaffee kahn kaktus kamm kanal karte kasten katze kegel kern kerze kette kiefer kind kirche kirsche kiste klee kleid klippe knopf koch kohl kolben kompass konzert korb kork kraut kreis krone kuchen kugel kuh kunst kuss labor lachs lade lampe land laub lauch leiter lerche licht lilie linde linse loewe loch lupe lust maler mantel markt maske maus meer mehl melone messer milch minze mohn mond moos motor mund muschel musik mutter nacht nadel nebel nest netz nuss ofen ohr olive orange otter palme panda papier pfad pfau pfeil pferd pilz pinsel plan platz pudding pumpe quelle rabe rad rakete rasen rathaus regen reh reis ring rose rost rot rucksack ruder sack saege salat salz sand schaf schal schiff schlange schnee schuh see segel seife seil sessel sieb silber sinn socke sofa sonne spatz speer spiegel spinne sport stab stadt stahl stein stern stiefel stirn stock storch strand strauch strom stuhl sturm suppe tafel tal tanne tasche tasse taube teich tee teller tiger tinte tisch tonne topf torte traum treppe tulpe turm uhr urlaub vase vater vogel wagen wald wal wand wasser watte weg weide wein weiss welle werkstatt wiese wind winter wolf wolke wolle wurm wurzel zahn zange zaun zebra zelt ziege zimmer zitrone zucker zug zwerg zwiebel '
  + 'arm bunt dick dunkel duenn eng fein fern fest flach flink frei froh frisch ganz glatt gross gut heiss hell hoch jung kalt klar klein krumm kurz laut leer leicht leise lang lieb mild mutig nah neu nett offen rund ruhig sanft satt scharf schnell schwer sehr sauber spaet stark stolz stumm suess tief trocken warm weich weit wild zahm zart').split(/\s+/).filter(Boolean);
  WORDS = WORDS.filter(function (w, i) { return WORDS.indexOf(w) === i; });

  var SETS = {lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%&*+-=?_.,:;'};
  var LOOK = /[0OoIl1|]/g;

  /* Gleichverteilte Zufallszahl 0..n-1 ohne Modulo-Verzerrung */
  function rnd(n) {
    if (!(n > 0) || n > 4294967296) throw new Error('Ungültiger Bereich');
    var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : require('crypto').webcrypto;
    var max = Math.floor(4294967296 / n) * n, buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= max);
    return buf[0] % n;
  }
  function pick(s) { return s[rnd(s.length)]; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* o: {length, lower, upper, digits, symbols, noLook, custom, each} */
  function pool(o) {
    var groups = [];
    ['lower', 'upper', 'digits'].forEach(function (k) { if (o[k]) groups.push(SETS[k]); });
    if (o.symbols) groups.push(o.custom ? o.custom : SETS.symbols);
    if (o.noLook) groups = groups.map(function (g) { return g.replace(LOOK, ''); });
    groups = groups.map(function (g) { return g.split('').filter(function (c, i, a) { return a.indexOf(c) === i; }).join(''); }).filter(Boolean);
    return groups;
  }
  function password(o) {
    var groups = pool(o), len = Math.max(1, Math.min(128, o.length | 0));
    if (!groups.length) throw new Error('Wähle mindestens eine Zeichenart.');
    var all = groups.join(''); all = all.split('').filter(function (c, i, a) { return a.indexOf(c) === i; }).join('');
    var out = [], i;
    if (o.each !== false && len >= groups.length) groups.forEach(function (g) { out.push(pick(g)); });
    while (out.length < len) out.push(pick(all));
    return shuffle(out).join('');
  }
  function bits(o) {
    var groups = pool(o); if (!groups.length) return 0;
    var all = groups.join('').split('').filter(function (c, i, a) { return a.indexOf(c) === i; }).length;
    return Math.max(1, Math.min(128, o.length | 0)) * Math.log2(all);
  }
  /* p: {words, sep, caps, number} */
  function passphrase(p) {
    var n = Math.max(2, Math.min(12, p.words | 0)), out = [];
    for (var i = 0; i < n; i++) { var w = WORDS[rnd(WORDS.length)]; if (p.caps) w = w.charAt(0).toUpperCase() + w.slice(1); out.push(w); }
    var s = out.join(p.sep == null ? '-' : p.sep);
    if (p.number) s += (p.sep == null ? '-' : p.sep) + rnd(100);
    return s;
  }
  function phraseBits(p) { return Math.max(2, Math.min(12, p.words | 0)) * Math.log2(WORDS.length) + (p.number ? Math.log2(100) : 0); }
  function rate(b) {
    return b < 40 ? {key: 'weak', label: 'Schwach', pct: 20} : b < 60 ? {key: 'mid', label: 'Mittel', pct: 45} : b < 80 ? {key: 'strong', label: 'Stark', pct: 70} : {key: 'top', label: 'Sehr stark', pct: 100};
  }
  var API = {WORDS: WORDS, SETS: SETS, password: password, bits: bits, passphrase: passphrase, phraseBits: phraseBits, rate: rate, rnd: rnd};
  root.PW = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
