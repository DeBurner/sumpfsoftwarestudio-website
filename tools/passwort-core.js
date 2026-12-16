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
  /* PIN aus Ziffern, ohne Zahlenfolgen wie 1234 oder 1111 */
  function trivial(d) {
    if (/^(\d)\1+$/.test(d)) return true;
    var up = true, dn = true, i; for (i = 1; i < d.length; i++) { if ((+d[i] - +d[i - 1] + 10) % 10 !== 1) up = false; if ((+d[i - 1] - +d[i] + 10) % 10 !== 1) dn = false; }
    return up || dn;
  }
  function pin(len) {
    len = Math.max(4, Math.min(12, len | 0)); var d;
    do { d = ''; for (var i = 0; i < len; i++) d += rnd(10); } while (trivial(d));
    return d;
  }
  function pinBits(len) { return Math.max(4, Math.min(12, len | 0)) * Math.log2(10); }

  /* ---- Eigenes Passwort prüfen (grobe Schätzung, alles lokal) ---- */
  var COMMON = ('passwort password hallo hallo123 schatz iloveyou ichliebedich admin administrator welcome willkommen letmein monkey dragon master sonne fussball bayern sommer winter frühling herbst '
    + 'test testen abc geheim liebe qwertz qwerty asdf asdfgh yxcv zuhause computer internet google facebook login secret princess sunshine football baseball superman batman starwars '
    + 'hamburg berlin münchen deutschland schalke dortmund borussia mannschaft familie freund freundin mama papa mutter vater kind baby spatz engel teufel sonnenschein blume hund katze pferd '
    + 'zugang konto bank geld mein ich du wir sie nummer name user root pass').split(/\s+/).filter(Boolean);
  var DICT = {}; COMMON.concat(WORDS).forEach(function (w) { DICT[w.replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae')] = 1; DICT[w] = 1; });
  var DSIZE = Object.keys(DICT).length;
  var ROWS = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm', 'qwertyuiop', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];
  var LEET = {'@': 'a', '4': 'a', '0': 'o', '1': 'i', '!': 'i', '3': 'e', '$': 's', '5': 's', '7': 't', '+': 't'};
  function poolSize(pw) {
    var n = 0; if (/[a-zäöüß]/.test(pw)) n += 26; if (/[A-ZÄÖÜ]/.test(pw)) n += 26; if (/\d/.test(pw)) n += 10; if (/[ -\/:-@\[-`{-~]/.test(pw)) n += 33; if (/[^\x00-\x7fäöüßÄÖÜ]/.test(pw)) n += 60; return n || 26;
  }
  /* Kleinster Aufwand in Bit, den ein Angreifer mit Wörterbuch, Folgen und Wiederholungen braucht */
  function estimate(pw) {
    pw = String(pw || ''); var chars = Array.from(pw), n = chars.length;
    if (!n) return {bits: 0, parts: []};
    var pb = Math.log2(poolSize(pw)), low = chars.map(function (c) { return c.toLowerCase(); }), best = [0], from = [null], i, j;
    for (i = 1; i <= n; i++) { best[i] = Infinity; }
    for (i = 0; i < n; i++) {
      if (best[i] === Infinity) continue;
      function tryPart(len, cost, kind, text) { var e = i + len; if (best[i] + cost < best[e]) { best[e] = best[i] + cost; from[e] = {s: i, kind: kind, text: text}; } }
      tryPart(1, pb, 'char', chars[i]);
      for (j = 3; j <= Math.min(n - i, 16); j++) {
        var sub = low.slice(i, i + j).join(''), subs = chars.slice(i, i + j).join(''), mixed = subs !== sub && subs !== subs.toUpperCase() ? 1.5 : 0;
        var norm = sub.split('').map(function (c) { return LEET[c] || c; }).join(''), leet = norm !== sub ? 1.5 : 0;
        if (DICT[sub]) tryPart(j, Math.log2(DSIZE) + mixed, 'word', subs);
        else if (leet && DICT[norm]) tryPart(j, Math.log2(DSIZE) + mixed + leet, 'word', subs);
        if (/^(.)\1+$/.test(sub)) tryPart(j, pb + Math.log2(j), 'repeat', subs);
        var up = true, dn = true, k; for (k = 1; k < j; k++) { var dd = sub.charCodeAt(k) - sub.charCodeAt(k - 1); if (dd !== 1) up = false; if (dd !== -1) dn = false; }
        if (up || dn) tryPart(j, Math.log2(26) + Math.log2(j) + 1, 'seq', subs);
        ROWS.forEach(function (row) { if (j >= 4 && (row.indexOf(sub) >= 0 || row.split('').reverse().join('').indexOf(sub) >= 0)) tryPart(j, Math.log2(40) + Math.log2(j), 'seq', subs); });
      }
      if (i + 4 <= n && /^(19|20)\d\d$/.test(subsOf(chars, i, 4))) tryPart(4, Math.log2(140), 'year', subsOf(chars, i, 4));
      for (j = 2; j <= Math.floor((n - i) / 2) && j <= 8; j++) {          /* Block, der sich direkt wiederholt */
        var b1 = subsOf(chars, i, j), b2 = subsOf(chars, i + j, j);
        if (b1 === b2) tryPart(2 * j, best[i] - best[i] + Math.max(1, (best[i + j] === Infinity ? j * pb : j * pb)) + 2, 'repeat', b1 + b2);
      }
    }
    var parts = [], e = n; while (e > 0) { var f = from[e]; parts.unshift({kind: f.kind, text: f.text}); e = f.s; }
    return {bits: Math.max(1, best[n]), parts: parts};
  }
  function subsOf(chars, i, len) { return chars.slice(i, i + len).join(''); }
  /* Zeitangabe für die Anzahl Versuche: 2^bits / 2 durch Tempo */
  function crackTime(bits, perSec) {
    var sec = Math.pow(2, Math.min(bits, 400) - 1) / perSec;
    if (sec < 1) return 'unter einer Sekunde'; if (sec < 60) return Math.round(sec) + ' Sekunden'; if (sec < 3600) return Math.round(sec / 60) + ' Minuten';
    if (sec < 86400) return Math.round(sec / 3600) + ' Stunden'; if (sec < 86400 * 60) return Math.round(sec / 86400) + ' Tage';
    var y = sec / 31557600; if (y < 1000) return Math.round(y) + ' Jahre'; if (y < 1e6) return Math.round(y / 1000) + ' Tausend Jahre'; if (y < 1e9) return Math.round(y / 1e6) + ' Millionen Jahre';
    return 'mehr als eine Milliarde Jahre';
  }
  /* Ergebnis fürs Anzeigen: Bit, Stufe, Hinweise */
  function check(pw) {
    pw = String(pw || ''); if (!pw) return null;
    var e = estimate(pw), tips = [], kinds = {}; e.parts.forEach(function (p) { kinds[p.kind] = (kinds[p.kind] || []).concat(p.text); });
    var n = Array.from(pw).length;
    var weak = e.bits < 60;
    if (kinds.word && weak) tips.push('Enthält ein häufiges Wort („' + kinds.word[0] + '“). Solche Wörter probieren Angreifer zuerst.');
    if (kinds.seq && weak) tips.push('Enthält eine Folge wie „' + kinds.seq[0] + '“ (Zahlen-, Buchstaben- oder Tastaturreihe).');
    if (kinds.repeat && weak) tips.push('Enthält Wiederholungen („' + kinds.repeat[0] + '“).');
    if (kinds.year && weak) tips.push('Enthält eine Jahreszahl („' + kinds.year[0] + '“), die leicht zu erraten ist.');
    if (n < 12) tips.push('Mit ' + n + ' Zeichen ist es kurz. Ab 12 Zeichen wird es deutlich besser.');
    if (/^\d+$/.test(pw)) tips.push('Nur Ziffern. Mische Buchstaben dazu oder nimm mehrere zufällige Wörter.');
    var r = rate(e.bits);
    return {bits: e.bits, key: r.key, label: r.label, pct: r.pct, tips: tips, online: crackTime(e.bits, 100), offline: crackTime(e.bits, 1e10), length: n};
  }
  var API = {check: check, estimate: estimate, pin: pin, pinBits: pinBits, WORDS: WORDS, SETS: SETS, password: password, bits: bits, passphrase: passphrase, phraseBits: phraseBits, rate: rate, rnd: rnd};
  root.PW = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
