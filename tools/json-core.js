/* JSON prüfen, formatieren und verkleinern ohne Oberfläche. */
(function (root) {
  'use strict';
  function sortDeep(v) {
    if (Array.isArray(v)) return v.map(sortDeep);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'de'); }).forEach(function (k) { o[k] = sortDeep(v[k]); }); return o; }
    return v;
  }
  function lineCol(text, pos) {
    var before = text.slice(0, pos), lines = before.split('\n');
    return {line: lines.length, col: lines[lines.length - 1].length + 1};
  }
  function hint(text, pos) {
    var around = text.slice(Math.max(0, pos - 40), pos + 2);
    if (/,\s*$/.test(text.slice(Math.max(0, pos - 20), pos)) && /^\s*[}\]]/.test(text.slice(pos))) return 'Vor der schließenden Klammer steht ein überflüssiges Komma.';
    if (/'/.test(around)) return 'Texte und Namen brauchen doppelte Anführungszeichen ("…"), keine einfachen (\'…\').';
    if (/[{,]\s*[A-Za-z_][\w$]*\s*:/.test(around)) return 'Namen vor dem Doppelpunkt müssen in doppelten Anführungszeichen stehen.';
    if (/\/\/|\/\*/.test(around)) return 'JSON erlaubt keine Kommentare.';
    if (/\b(undefined|NaN)\b/.test(around)) return 'Die Werte undefined und NaN gibt es in JSON nicht.';
    return '';
  }
  function hint2(text, pos, raw) {
    var h = hint(text, pos); if (h) return h;
    if (/Expected ','/.test(raw) && /[^\s,]\s*$/.test(text.slice(0, pos))) return 'Davor fehlt vermutlich ein Komma zwischen zwei Einträgen.';
    return '';
  }
  /* Ergebnis: {ok:true, value} oder {ok:false, message, line, col, pos, hint} */
  function check(text) {
    text = String(text);
    if (!text.trim()) return {ok: false, empty: true, message: 'Es ist noch nichts eingegeben.'};
    try { return {ok: true, value: JSON.parse(text)}; }
    catch (e) {
      var msg = String(e && e.message || ''), pos = -1, m;
      if ((m = /position (\d+)/.exec(msg))) pos = +m[1];
      else if ((m = /line (\d+) column (\d+)/.exec(msg))) { var ls = text.split('\n'), p = 0, i; for (i = 0; i < +m[1] - 1 && i < ls.length; i++) p += ls[i].length + 1; pos = Math.min(text.length, p + (+m[2] - 1)); }
      if (pos < 0 && /end of (JSON|data)|Unexpected end/i.test(msg)) pos = text.length;
      var out = {ok: false, raw: msg, pos: pos};
      if (pos >= 0) {
        var lc = lineCol(text, pos), ch = text.charAt(pos);
        out.line = lc.line; out.col = lc.col;
        out.message = pos >= text.trim().length ? 'Das JSON ist unvollständig. Am Ende fehlt etwas, zum Beispiel eine schließende Klammer oder ein Anführungszeichen.'
          : 'Unerwartetes Zeichen ' + (ch === '\n' ? '(Zeilenumbruch)' : '»' + ch + '«') + ' in Zeile ' + lc.line + ', Spalte ' + lc.col + '.';
        out.hint = hint2(text, pos, msg);
      } else out.message = 'Das ist kein gültiges JSON. Prüfe Klammern, Kommas und Anführungszeichen.';
      return out;
    }
  }
  function indentOf(i) { return i === 'tab' ? '\t' : +i || 2; }
  function format(text, opts) {
    opts = opts || {}; var r = check(text); if (!r.ok) return r;
    var v = opts.sort ? sortDeep(r.value) : r.value;
    return {ok: true, text: JSON.stringify(v, null, indentOf(opts.indent || 2))};
  }
  function minify(text, opts) {
    opts = opts || {}; var r = check(text); if (!r.ok) return r;
    return {ok: true, text: JSON.stringify(opts.sort ? sortDeep(r.value) : r.value)};
  }
  function stats(v) {
    var keys = 0, depth = 0, nodes = 0;
    (function walk(x, d) {
      nodes++; if (d > depth) depth = d;
      if (Array.isArray(x)) x.forEach(function (y) { walk(y, d + 1); });
      else if (x && typeof x === 'object') Object.keys(x).forEach(function (k) { keys++; walk(x[k], d + 1); });
    })(v, 1);
    var type = Array.isArray(v) ? 'Liste (' + v.length + (v.length === 1 ? ' Eintrag)' : ' Einträge)') : v === null ? 'null' : typeof v === 'object' ? 'Objekt (' + Object.keys(v).length + (Object.keys(v).length === 1 ? ' Feld)' : ' Felder)') : typeof v === 'string' ? 'Text' : typeof v === 'number' ? 'Zahl' : 'Ja/Nein';
    return {type: type, keys: keys, depth: depth, nodes: nodes};
  }
  var API = {check: check, format: format, minify: minify, stats: stats};
  root.JSONT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
