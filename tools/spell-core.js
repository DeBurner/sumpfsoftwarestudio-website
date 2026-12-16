/* Rechtschreib-Hilfe für Text aus Bild: Rechenkern ohne Oberfläche. Findet Wörter, die nicht in der Wortliste stehen,
   und schlägt ähnliche Wörter vor. Typische Lesefehler der Texterkennung (e/o, n/u, rn/m …) zählen dabei weniger.
   Läuft im Browser (window.SPELL) und in Node (module.exports). */
(function (root) {
  'use strict';

  /* Wortliste: ein Wort je Zeile, häufigste zuerst. "!" davor = Wort gilt als richtig, wird aber nie vorgeschlagen. */
  function dict(text) {
    const rank = new Map(), byLen = [];
    String(text || '').split('\n').forEach((l, i) => {
      let w = l.trim(); if (!w) return;
      const hide = w[0] === '!'; if (hide) w = w.slice(1);
      if (!w || rank.has(w)) return;
      rank.set(w, i);
      if (!hide) (byLen[w.length] || (byLen[w.length] = [])).push(w);
    });
    return {rank, byLen};
  }
  function merge(ds) {
    if (ds.length === 1) return ds[0];
    const rank = new Map(), byLen = [];
    ds.forEach(d => d.rank.forEach((r, w) => { if (!rank.has(w) || rank.get(w) > r) rank.set(w, r); }));
    ds.forEach(d => d.byLen.forEach((l, n) => { if (l) { const a = byLen[n] || (byLen[n] = []); l.forEach(w => a.push(w)); } }));
    byLen.forEach((a, n) => { if (a) byLen[n] = Array.from(new Set(a)).sort((x, y) => rank.get(x) - rank.get(y)); });
    return {rank, byLen};
  }

  /* Gebeugte Formen, die in der Liste fehlen (Skripte, aufgerufene, erzeugst): Endung abtrennen und Grundform suchen */
  const SFX = ['test', 'ten', 'ter', 'tes', 'tem', 'est', 'en', 'em', 'er', 'es', 'st', 'te', 'et', 'e', 'n', 's', 't'];
  function base(D, w) {
    if (D.rank.has(w)) return true;
    if (w.length < 5) return false;
    for (const f of SFX) if (w.length - f.length >= 4 && w.endsWith(f)) {
      const st = w.slice(0, -f.length);
      if (D.rank.has(st) || D.rank.has(st + 'en') || D.rank.has(st + 'e') || D.rank.has(st + 'n')) return true;
    }
    return false;
  }
  /* Zusammengesetzte Wörter (Bahnhofstraße = Bahnhof + s + Straße) gelten als richtig, wenn alle Teile bekannt sind */
  function compound(D, w, depth) {
    if (w.length < 7 || depth > 2) return false;
    for (let i = 3; i <= w.length - 3; i++) {
      const a = w.slice(0, i), rest = w.slice(i);
      if (!D.rank.has(a)) continue;
      if (base(D, rest) || compound(D, rest, depth + 1)) return true;
      for (const f of ['s', 'es', 'n', 'en', 'er']) if (rest.startsWith(f) && rest.length - f.length >= 3) {
        const r2 = rest.slice(f.length); if (base(D, r2) || compound(D, r2, depth + 1)) return true;
      }
    }
    return false;
  }
  const low = w => w.toLowerCase();
  function known(D, w) {
    const l = low(w);
    return base(D, l) || compound(D, l, 0);
  }

  /* Kosten für Verwechslungen, die bei der Texterkennung häufig sind */
  const SIM = {}; [['e', 'o'], ['e', 'c'], ['o', 'c'], ['n', 'u'], ['h', 'b'], ['i', 'l'], ['l', 't'], ['i', 'j'], ['a', 'o'], ['a', 'e'], ['g', 'y'], ['g', 'q'], ['u', 'v'],
    ['ü', 'u'], ['ä', 'a'], ['ö', 'o'], ['ß', 'b'], ['ß', 'g'], ['f', 't'], ['r', 'n'], ['s', 'e'], ['c', 'e'], ['k', 'h'], ['d', 'a'], ['m', 'n'], ['t', 'i'], ['i', 'r'], ['r', 'b'], ['a', 'n'], ['j', 'i'], ['y', 'v']]
    .forEach(([a, b]) => { SIM[a + b] = SIM[b + a] = 0.5; });
  const SC = new Float32Array(65536).fill(1); for (let i = 0; i < 256; i++) SC[i * 256 + i] = 0;
  Object.keys(SIM).forEach(k => { const x = k.charCodeAt(0), y = k.charCodeAt(1); if (x < 256 && y < 256) SC[x * 256 + y] = SIM[k]; });
  const cost = (x, y) => x === y ? 0 : (x < 256 && y < 256 ? SC[x * 256 + y] : 1);
  const sub = (a, b) => a === b ? 0 : (SIM[a + b] || 1);
  const MULTI = [['rn', 'm'], ['m', 'rn'], ['cl', 'd'], ['ii', 'ü'], ['li', 'h'], ['in', 'm'], ['ni', 'm'], ['vv', 'w'], ['ri', 'n']];
  const MA = new Uint8Array(65536); MULTI.forEach(([x]) => { MA[x.charCodeAt(x.length - 1)] = 1; });
  /* gewichtete Editierdistanz mit Abbruch, sobald max überschritten ist (Zeilen als flache Tabelle, schnell) */
  let TAB = new Float32Array(64 * 64);
  function dist(a, b, max) {
    const n = a.length, m = b.length, W = m + 1; if (Math.abs(n - m) > max) return max + 1;
    if ((n + 1) * W > TAB.length) TAB = new Float32Array((n + 1) * W * 2);
    const T = TAB;
    for (let j = 0; j <= m; j++) T[j] = j;
    for (let i = 1; i <= n; i++) {
      const r = i * W, q = r - W, ai = a[i - 1], ac = a.charCodeAt(i - 1); let best = 99;
      const B = Math.ceil(max) + 1, j0 = Math.max(1, i - B), j1 = Math.min(m, i + B);
      T.fill(99, r + 1, r + W); T[r] = i; if (i <= B) best = i; /* außerhalb des Bandes: zu teuer */
      for (let j = j0; j <= j1; j++) {
        const bj = b[j - 1];
        let v = T[q + j - 1] + cost(ac, b.charCodeAt(j - 1));
        const x = T[q + j] + 1, y = T[r + j - 1] + 1; if (x < v) v = x; if (y < v) v = y;
        if (i > 1 && j > 1 && ai === b[j - 2] && a[i - 2] === bj) { const t = T[q - W + j - 2] + 1; if (t < v) v = t; }
        if (ai !== bj && MA[ac]) for (let k = 0; k < MULTI.length; k++) {
          const X = MULTI[k][0], Y = MULTI[k][1], xl = X.length, yl = Y.length;
          if (X[xl - 1] !== ai || Y[yl - 1] !== bj || i < xl || j < yl) continue;
          let ok = true; for (let u = 0; u < xl - 1 && ok; u++) if (a[i - xl + u] !== X[u]) ok = false;
          for (let u = 0; u < yl - 1 && ok; u++) if (b[j - yl + u] !== Y[u]) ok = false;
          if (ok) { const t = T[(i - xl) * W + j - yl] + 0.5; if (t < v) v = t; }
        }
        T[r + j] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
    }
    return T[n * W + m];
  }
  const limit = n => n <= 3 ? 0 : n <= 5 ? 1 : n <= 8 ? 1.5 : 2;

  /* Schreibweise des gelesenen Wortes übernehmen: GROSS, Groß am Anfang oder klein */
  function shape(orig, w) {
    const letters = orig.replace(/[^\p{L}]/gu, '');
    if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return w.toUpperCase();
    const f = letters[0] || '', s = letters[1] || '';
    if (f && f === f.toUpperCase() && f !== f.toLowerCase() && !(s && s === s.toUpperCase() && s !== s.toLowerCase())) return w[0].toUpperCase() + w.slice(1);
    return w;
  }

  /* Vorschläge für ein Wort: [{w, cost}], beste zuerst */
  function suggest(D, word, o) {
    o = o || {}; const l = low(word), n = l.length, max = o.max != null ? o.max : limit(n);
    if (!max) return [];
    const out = [];
    for (let len = Math.max(1, n - Math.ceil(max)); len <= n + Math.ceil(max); len++) {
      const list = D.byLen[len]; if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const w = list[k];
        if (Math.abs(w.length - n) > max) continue;
        const d = dist(l, w, max); if (d <= max) out.push({w, cost: d, rank: D.rank.get(w)});
      }
    }
    out.sort((a, b) => a.cost - b.cost || a.rank - b.rank);
    return out.slice(0, o.n || 3).map(x => ({w: shape(word, x.w), cost: x.cost, rank: x.rank}));
  }

  /* Ist der beste Vorschlag eindeutig genug für die automatische Korrektur? */
  function sure(word, sg) {
    const letters = word.replace(/[^\p{L}]/gu, '');
    if (letters.length < 5 || !sg.length || sg[0].cost > 1) return false;
    if (sg.length > 1 && sg[1].cost - sg[0].cost < 0.5 && sg[1].rank < sg[0].rank * 20) return false;
    return true;
  }

  /* Ein Wort in Satzzeichen davor, Kern und Satzzeichen danach zerlegen */
  function split(tok) {
    const m = /^([^\p{L}]*)([\p{L}][\p{L}'’]*[\p{L}]|[\p{L}])([^\p{L}]*)$/u.exec(tok);
    return m ? {pre: m[1], core: m[2], post: m[3]} : null;
  }

  /* Den Text durchgehen: Wörter finden, die vermutlich falsch gelesen sind.
     words: optional [{text, conf}] in Lesereihenfolge (aus Tesseract), sonst wird der Text selbst zerlegt.
     keep: Set mit Wörtern, die der Nutzer behalten will (klein geschrieben).
     Ergebnis: [{start, end, text, sugg, sure, conf, word}] mit Position im Text, word = Nummer in words. */
  function check(D, text, o) {
    o = o || {}; const keep = o.keep || new Set(), out = [], re = /\S+/g; text = String(text || '');
    let m; const toks = [];
    while ((m = re.exec(text))) toks.push({s: m.index, t: m[0]});
    const ws = o.words || []; let wi = 0;
    toks.forEach(tk => { /* gelesenes Wort mit Position und Sicherheit dazu suchen */
      for (let k = wi; k < Math.min(ws.length, wi + 6); k++) if (ws[k].text === tk.t) { tk.w = k; wi = k + 1; break; }
    });
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i], wd = tk.w != null ? ws[tk.w] : null, conf = wd && wd.conf != null ? wd.conf : null;
      if (/\d|@|\/|www\.|https?:/i.test(tk.t)) continue;
      /* Silbentrennung am Zeilenende: Liefe- rungen zusammen prüfen, Teile allein nie */
      if (/[\p{L}]-$/u.test(tk.t) && toks[i + 1] && /\n/.test(text.slice(tk.s + tk.t.length, toks[i + 1].s))) { i++; continue; }
      const parts = tk.t.split(/(-)/); let off = tk.s;
      for (const pt of parts) {
        const sp = pt !== '-' && split(pt);
        /* kurze Abkürzungen in Großbuchstaben (EU, GmbH) nicht anfassen */
        if (sp && sp.core.length >= 2 && !(sp.core.length <= 4 && /\p{Lu}.*\p{Lu}/u.test(sp.core)) && !keep.has(low(sp.core)) && !known(D, sp.core)) {
          const sg = suggest(D, sp.core, o);
          if (sg.length) { const st = off + sp.pre.length; out.push({start: st, end: st + sp.core.length, text: sp.core, sugg: sg.map(x => x.w), sure: sure(sp.core, sg) && !(conf != null && conf >= 90), conf, word: tk.w != null ? tk.w : null}); }
        }
        off += pt.length;
      }
    }
    return out;
  }

  /* Entscheidungen anwenden: fixes = [{start, end, to}] (to = null: unverändert) */
  function apply(text, fixes) {
    let t = String(text || ''); const fs = fixes.filter(f => f.to != null).sort((a, b) => b.start - a.start);
    fs.forEach(f => { t = t.slice(0, f.start) + f.to + t.slice(f.end); });
    return t;
  }

  const api = {dict, merge, known, compound, dist, suggest, sure, shape, check, apply, split};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SPELL = api;
})(typeof self !== 'undefined' ? self : this);
