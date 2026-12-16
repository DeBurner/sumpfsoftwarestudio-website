/* Textstatistik ohne Oberfläche. */
(function (root) {
  'use strict';
  var WORD = /\p{N}+(?:[.,]\p{N}+)+(?!\p{L})|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
  function words(t) { return t.match(WORD) || []; }
  function sentences(t) {
    var s = t.replace(/\s+/g, ' ').trim(); if (!s) return 0;
    var parts = s.split(/(?<=[.!?…]+["'”“)»]*)\s+(?=\S)/u).filter(function (x) { return /[\p{L}\p{N}]/u.test(x); });
    return parts.length;
  }
  function paragraphs(t) { return t.split(/\n\s*\n|\n/).filter(function (x) { return /\S/.test(x); }).length; }
  function lines(t) { return t === '' ? 0 : t.split(/\r\n|\r|\n/).length; }
  function stats(t) {
    t = String(t || '').replace(/\r\n?/g, '\n');
    var w = words(t), chars = Array.from(t).length;
    return {
      words: w.length, chars: chars, noSpace: Array.from(t.replace(/\s/g, '')).length, noBreak: Array.from(t.replace(/\n/g, '')).length,
      sentences: sentences(t), paragraphs: paragraphs(t), lines: lines(t), bytes: (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(t).length : chars),
      unique: new Set(w.map(function (x) { return x.toLowerCase(); })).size,
      avgWord: w.length ? w.reduce(function (a, x) { return a + Array.from(x).length; }, 0) / w.length : 0
    };
  }
  /* Dauer in Minuten -> "3 Min. 20 Sek." */
  function dur(words, wpm) {
    var sec = Math.round(words / wpm * 60);
    if (!words) return '0 Sek.';
    if (sec < 60) return Math.max(1, sec) + ' Sek.';
    var m = Math.floor(sec / 60), r = sec % 60;
    if (m >= 60) return Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.';
    return m + ' Min.' + (r ? ' ' + r + ' Sek.' : '');
  }
  var STOP = ('der die das den dem des ein eine einen einem einer eines und oder aber auch als an auf aus bei bis durch für gegen in im ins mit nach ohne um von vom vor zu zum zur ist sind war waren wird werden wurde hat haben hatte ich du er sie es wir ihr nicht kein keine so wie wenn dass daß da dort hier nur noch schon sehr mehr man sich sein seine ihre the and of to a is it for on with as be are'
    ).split(/\s+/);
  function density(t, opts) {
    var w = words(String(t || '').toLowerCase()), n = w.length, m = {}; opts = opts || {};
    w.forEach(function (x) { if (Array.from(x).length < (opts.min || 3)) return; if (opts.noStop !== false && STOP.indexOf(x) >= 0) return; if (/^\d+$/.test(x)) return; m[x] = (m[x] || 0) + 1; });
    return Object.keys(m).map(function (k) { return {word: k, n: m[k], pct: n ? m[k] / n * 100 : 0}; }).sort(function (a, b) { return b.n - a.n || a.word.localeCompare(b.word, 'de'); });
  }
  /* Silben grob nach Vokalgruppen (deutsch). Reicht für eine Lesbarkeits-Schätzung. */
  function syl(w) { var m = w.toLowerCase().match(/[aeiouyäöü]+/g); return Math.max(1, m ? m.length : 1); }
  /* Lesbarkeit nach Flesch (Amstad, deutsch): 180 - Wörter pro Satz - 58,5 * Silben pro Wort */
  function readability(t) {
    var w = words(String(t || '')), sn = sentences(String(t || ''));
    if (w.length < 10 || !sn) return null;
    var sy = w.reduce(function (a, x) { return a + syl(x); }, 0), asl = w.length / sn, asw = sy / w.length;
    var score = Math.max(0, Math.min(100, 180 - asl - 58.5 * asw));
    var label = score >= 80 ? 'sehr leicht' : score >= 70 ? 'leicht' : score >= 60 ? 'ziemlich leicht' : score >= 50 ? 'mittel' : score >= 30 ? 'schwer' : 'sehr schwer';
    return {score: score, label: label, asl: asl, asw: asw};
  }
  function upFirst(s) { return s.replace(/(^|[.!?…]["'”“)»]*\s+|\n\s*)(\p{Ll})/gu, function (m, a, b) { return a + b.toUpperCase(); }); }
  /* Text umformen. kind: upper lower sentence words spaces blanklines oneline sort unique number reverse */
  function transform(t, kind, opts) {
    t = String(t || '').replace(/\r\n?/g, '\n'); opts = opts || {};
    var ls;
    switch (kind) {
      case 'upper': return t.toLocaleUpperCase('de');
      case 'lower': return t.toLocaleLowerCase('de');
      case 'sentence': return upFirst(t);
      case 'words': return t.replace(/(^|[\s(„"'-])(\p{L})/gu, function (m, a, b) { return a + b.toLocaleUpperCase('de'); });
      case 'spaces': return t.split('\n').map(function (l) { return l.replace(/[ \t\u00a0]+/g, ' ').trim(); }).join('\n');
      case 'blanklines': return t.split('\n').filter(function (l) { return /\S/.test(l); }).join('\n');
      case 'oneline': return t.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join(' ');
      case 'sort': ls = t.split('\n'); return ls.sort(function (a, b) { return a.localeCompare(b, 'de', {sensitivity: 'base', numeric: true}); }).join('\n');
      case 'unique': ls = t.split('\n'); var seen = {}; return ls.filter(function (l) { var k = l.trim().toLowerCase(); if (!k) return true; if (seen[k]) return false; return seen[k] = true; }).join('\n');
      case 'number': ls = t.split('\n'); var n = 0; return ls.map(function (l) { return /\S/.test(l) ? ++n + '. ' + l : l; }).join('\n');
      case 'reverse': return Array.from(t).reverse().join('');
      case 'replace':
        if (!opts.find) return t;
        var f = opts.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return t.replace(new RegExp(f, opts.ci ? 'giu' : 'gu'), function () { return opts.repl || ''; });
    }
    return t;
  }
  function countMatches(t, find, ci) {
    if (!find) return 0; var f = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); var m = String(t).match(new RegExp(f, ci ? 'giu' : 'gu')); return m ? m.length : 0;
  }
  var API = {transform: transform, readability: readability, countMatches: countMatches, stats: stats, dur: dur, density: density, words: words};
  root.COUNT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
