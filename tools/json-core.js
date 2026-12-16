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
  /* Pfad wie  nutzer.adressen[0].ort  oder  ["a b"].c  lesen. Gibt {ok, found, value} oder {ok:false, message}. */
  function getPath(value, path) {
    path = String(path || '').trim().replace(/^\$\.?/, '');
    if (!path) return {ok: true, found: true, value: value};
    var toks = [], re = /\.?([^.\[\]"]+)|\[(\d+)\]|\["((?:[^"\\]|\\.)*)"\]/y, m, last = 0;
    while (last < path.length) {
      re.lastIndex = last; m = re.exec(path);
      if (!m || m.index !== last) return {ok: false, message: 'Der Pfad ist nicht lesbar. Beispiel: nutzer.adressen[0].ort'};
      toks.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? +m[2] : m[3].replace(/\\(.)/g, '$1')); last = re.lastIndex;
    }
    var cur = value, i;
    for (i = 0; i < toks.length; i++) {
      var k = toks[i];
      if (Array.isArray(cur) && /^\d+$/.test(String(k))) cur = cur[+k];
      else if (cur && typeof cur === 'object' && !Array.isArray(cur) && Object.prototype.hasOwnProperty.call(cur, k)) cur = cur[k];
      else return {ok: true, found: false, at: toks.slice(0, i + 1).join('.')};
    }
    return {ok: true, found: true, value: cur};
  }
  /* Verschachtelte Objekte zu Punkt-Schlüsseln: {a:{b:1}} -> {"a.b":1}. Listen bleiben als JSON-Text in einer Zelle. */
  function flat(v, pre, out) {
    out = out || {};
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) Object.keys(v).forEach(function (k) { flat(v[k], pre ? pre + '.' + k : k, out); });
    else out[pre || 'wert'] = v;
    return out;
  }
  function cell(v, sep) {
    var t = v === null || v === undefined ? '' : typeof v === 'number' && sep === ';' ? String(v).replace('.', ',') : (typeof v === 'object') ? JSON.stringify(v) : String(v);
    return (t.indexOf(sep) >= 0 || /["\r\n]/.test(t) || /^\s|\s$/.test(t)) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }
  /* JSON-Text -> CSV-Text. Erwartet eine Liste (von Objekten oder Listen) oder ein einzelnes Objekt. */
  function toCsv(text, opts) {
    opts = opts || {}; var sep = opts.sep || ';', r = check(text); if (!r.ok) return r;
    var v = r.value, rows = Array.isArray(v) ? v : [v];
    if (!rows.length) return {ok: false, message: 'Die Liste ist leer. Daraus lässt sich keine Tabelle machen.'};
    var out = [], head = [];
    if (rows.every(function (x) { return Array.isArray(x); })) {
      rows.forEach(function (x) { out.push(x.map(function (c) { return cell(c, sep); }).join(sep)); });
    } else {
      var objs = rows.map(function (x) { return (x && typeof x === 'object' && !Array.isArray(x)) ? flat(x) : {wert: x}; });
      objs.forEach(function (o) { Object.keys(o).forEach(function (k) { if (head.indexOf(k) < 0) head.push(k); }); });
      out.push(head.map(function (h) { return cell(h, sep); }).join(sep));
      objs.forEach(function (o) { out.push(head.map(function (h) { return cell(o[h], sep); }).join(sep)); });
    }
    return {ok: true, text: out.join('\r\n'), rows: rows.length, cols: head.length || (rows[0] || []).length};
  }
  /* CSV-Text -> Tabelle aus Zeilen. Trenner wird erkannt (; , Tab). */
  function parseCsv(text, sep) {
    text = String(text).replace(/^\uFEFF/, '');
    if (!sep) { var first = text.split(/\r?\n/)[0] || '', best = ';', n = -1; [';', ',', '\t'].forEach(function (c) { var k = first.split(c).length; if (k > n) { n = k; best = c; } }); sep = best; }
    var rows = [], row = [], cur = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && cur === '') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; rows.push(row); row = []; }
      else cur += c;
    }
    if (q) return {ok: false, message: 'In der Tabelle fehlt ein schließendes Anführungszeichen (").'};
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    rows = rows.filter(function (r) { return !(r.length === 1 && r[0] === ''); });
    return {ok: true, rows: rows, sep: sep};
  }
  function typed(s) {
    if (/^-?(0|[1-9]\d*)([.,]\d+)?$/.test(s) && !/^-?0\d/.test(s)) return Number(s.replace(',', '.'));
    if (s === 'true' || s === 'wahr') return true; if (s === 'false' || s === 'falsch') return false; if (s === '') return null; return s;
  }
  function fromCsv(text, opts) {
    opts = opts || {}; var p = parseCsv(text, opts.sep); if (!p.ok) return p;
    if (!p.rows.length) return {ok: false, message: 'Es ist noch keine Tabelle eingegeben.'};
    var head = p.rows[0].map(function (h, i) { return h.trim() || 'Spalte ' + (i + 1); }), data = p.rows.slice(1), v;
    v = data.map(function (r) { var o = {}; head.forEach(function (h, i) { var c = r[i] === undefined ? '' : r[i]; o[h] = opts.types === false ? c : typed(c.trim()); }); return o; });
    return {ok: true, text: JSON.stringify(v, null, 2), rows: v.length, cols: head.length, sep: p.sep};
  }
  var API = {getPath: getPath, toCsv: toCsv, fromCsv: fromCsv, parseCsv: parseCsv, check: check, format: format, minify: minify, stats: stats};
  root.JSONT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
