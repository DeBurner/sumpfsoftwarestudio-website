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
  var API = {stats: stats, dur: dur, density: density, words: words};
  root.COUNT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
