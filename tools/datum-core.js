/* Datumsrechnung ohne Oberfläche. Alle Daten sind reine Kalendertage (UTC-Mitternacht), damit Sommerzeit nichts verschiebt. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function mk(y, m, d) { var t = new Date(0); t.setUTCFullYear(y, m - 1, d); return t; }
  function parse(s) {                      /* "2026-12-15" */
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = mk(y, mo, d);
    return (t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d) ? t : null;
  }
  function iso(t) { return String(t.getUTCFullYear()).padStart(4, '0') + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0'); }
  function today() { var n = new Date(); return mk(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
  function dim(y, m) { return mk(y, m + 2, 0).getUTCDate(); }                    /* m = 0..11 */
  function days(a, b) { return Math.round((b - a) / DAY); }
  function addDays(t, n) { return new Date(t.getTime() + n * DAY); }
  function addMonths(t, n) {
    var y = t.getUTCFullYear(), m = t.getUTCMonth() + n, d = t.getUTCDate();
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return mk(y, m + 1, Math.min(d, dim(y, m)));
  }
  /* Kalendarische Differenz a <= b in Jahren, Monaten, Tagen */
  function ymd(a, b) {
    var n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
    if (addMonths(a, n) > b) n--;
    return {y: Math.floor(n / 12), m: n % 12, d: days(addMonths(a, n), b)};
  }
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return mk(y, mo, da);
  }
  var cache = {};
  /* Bundesweite gesetzliche Feiertage (ohne Feiertage einzelner Bundesländer) */
  function holidays(y) {
    if (cache[y]) return cache[y];
    var e = easter(y), l = [mk(y, 1, 1), addDays(e, -2), addDays(e, 1), mk(y, 5, 1), addDays(e, 39), addDays(e, 50), mk(y, 10, 3), mk(y, 12, 25), mk(y, 12, 26)], s = {};
    l.forEach(function (t) { s[iso(t)] = 1; });
    return cache[y] = s;
  }
  function isWork(t, withHol) {
    var w = t.getUTCDay(); if (w === 0 || w === 6) return false;
    return !(withHol && holidays(t.getUTCFullYear())[iso(t)]);
  }
  /* Werktage von a (einschließlich) bis b (ausschließlich); b < a ergibt negativ */
  function workdays(a, b, withHol) {
    var sign = 1; if (b < a) { var x = a; a = b; b = x; sign = -1; }
    var n = days(a, b), full = Math.floor(n / 7), cnt = full * 5, cur = addDays(a, full * 7), i;
    for (i = 0; i < n - full * 7; i++) { if (isWork(cur, false)) cnt++; cur = addDays(cur, 1); }
    if (withHol) {
      for (var y = a.getUTCFullYear(); y <= b.getUTCFullYear(); y++) {
        var h = holidays(y); Object.keys(h).forEach(function (k) { var t = parse(k); if (t >= a && t < b && isWork(t, false)) cnt--; });
      }
    }
    return sign * cnt;
  }
  function addWork(t, n, withHol) {
    var step = n < 0 ? -1 : 1, left = Math.abs(n), cur = t;
    while (left > 0) { cur = addDays(cur, step); if (isWork(cur, withHol)) left--; }
    return cur;
  }
  function isoWeek(t) {
    var d = new Date(t.getTime()), wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd + 3);
    var first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7) + 3);
    return {week: 1 + Math.round((d - first) / (7 * DAY)), year: d.getUTCFullYear()};
  }
  var WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function long(t) { return WT[t.getUTCDay()] + ', ' + t.getUTCDate() + '. ' + MON[t.getUTCMonth()] + ' ' + t.getUTCFullYear(); }
  function short(t) { return String(t.getUTCDate()).padStart(2, '0') + '.' + String(t.getUTCMonth() + 1).padStart(2, '0') + '.' + t.getUTCFullYear(); }
  /* Alter: geboren a, Stichtag b */
  function age(a, b) {
    var r = ymd(a, b), next = mk(b.getUTCFullYear(), a.getUTCMonth() + 1, Math.min(a.getUTCDate(), dim(b.getUTCFullYear(), a.getUTCMonth())));
    if (next <= b && !(next.getTime() === b.getTime())) { var y = b.getUTCFullYear() + 1; next = mk(y, a.getUTCMonth() + 1, Math.min(a.getUTCDate(), dim(y, a.getUTCMonth()))); }
    return {y: r.y, m: r.m, d: r.d, total: days(a, b), next: next, untilNext: days(b, next), nextAge: next.getUTCFullYear() - a.getUTCFullYear()};
  }
  var API = {parse: parse, iso: iso, today: today, days: days, addDays: addDays, addMonths: addMonths, ymd: ymd, easter: easter, holidays: holidays,
    workdays: workdays, addWork: addWork, isoWeek: isoWeek, long: long, short: short, age: age, WT: WT, dim: dim};
  root.DATUM = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
